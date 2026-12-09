using System.Diagnostics;
using System.Globalization;
using System.Text;
using Jellyfin.Data.Enums;
using Jellyfin.Plugin.JellyReel.Configuration;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Entities.Movies;
using MediaBrowser.Controller.Entities.TV;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.MediaEncoding;
using MediaBrowser.Model.Entities;
using MediaBrowser.Model.Tasks;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.JellyReel.Clips;

/// <summary>
/// Makes the 25-30 second preview clips: picks titles, cuts one clip at a time with Jellyfin's own
/// ffmpeg at low priority, keeps the index up to date and keeps storage within the limits.
/// </summary>
public sealed class ClipMaker : IDisposable
{
    /// <summary>The tag that keeps a movie or series out of clip making.</summary>
    public const string NoPreviewTag = "jellyreel-nopreview";

    private static readonly TimeSpan ClipTimeout = TimeSpan.FromMinutes(3);
    private const int MaxAttempts = 2; // first try + one retry

    private readonly ILibraryManager _libraryManager;
    private readonly IMediaEncoder _mediaEncoder;
    private readonly ITaskManager _taskManager;
    private readonly ILogger<ClipMaker> _logger;
    private readonly SemaphoreSlim _running = new(1, 1);
    private readonly object _gate = new();

    private ClipIndex? _index;
    private string _indexFolder = string.Empty;
    private string _current = string.Empty;
    private DateTime? _runningSince;

    /// <summary>
    /// Initializes a new instance of the <see cref="ClipMaker"/> class.
    /// </summary>
    /// <param name="libraryManager">Jellyfin's library.</param>
    /// <param name="mediaEncoder">Jellyfin's ffmpeg.</param>
    /// <param name="taskManager">Jellyfin's scheduled tasks (to wait for Intro Skipper).</param>
    /// <param name="logger">The log.</param>
    public ClipMaker(ILibraryManager libraryManager, IMediaEncoder mediaEncoder, ITaskManager taskManager, ILogger<ClipMaker> logger)
    {
        _libraryManager = libraryManager;
        _mediaEncoder = mediaEncoder;
        _taskManager = taskManager;
        _logger = logger;
    }

    private static PluginConfiguration Config => Plugin.Instance?.Configuration ?? new PluginConfiguration();

    /// <summary>Gets a value indicating whether a run is going on now.</summary>
    public bool IsRunning => _runningSince.HasValue;

    // ------------------------------------------------------------------ the night run

    /// <summary>
    /// Makes clips for titles that do not have one yet, one at a time, until everything is done,
    /// the night window ends, a storage limit is reached, or <paramref name="maxClips"/> is reached.
    /// </summary>
    /// <param name="respectWindow">Only work inside the night window (true for the scheduled task).</param>
    /// <param name="maxClips">The most clips to make in this run (0 = no limit).</param>
    /// <param name="progress">Progress for Jellyfin's task list.</param>
    /// <param name="cancellationToken">Stops the run.</param>
    /// <returns>Why the run stopped, in plain words.</returns>
    public async Task<string> RunAsync(bool respectWindow, int maxClips, IProgress<double>? progress, CancellationToken cancellationToken)
    {
        var c = Config;
        if (!c.Enabled || !c.ClipsEnabled)
        {
            return "Preview clips are switched off in JellyReel's settings.";
        }

        if (respectWindow && !InWindow(c))
        {
            return "Outside the night window (" + c.ClipWindowStartHour.ToString("00", CultureInfo.InvariantCulture) + ":00-" + c.ClipWindowEndHour.ToString("00", CultureInfo.InvariantCulture) + ":00).";
        }

        var folderProblem = CheckFolder(c.ClipFolder);
        if (folderProblem != null)
        {
            return folderProblem;
        }

        if (!await _running.WaitAsync(0, cancellationToken).ConfigureAwait(false))
        {
            return "Clip making is already running.";
        }

        var run = new ClipRunInfo { Started = DateTime.UtcNow };
        _runningSince = DateTime.UtcNow;
        try
        {
            var folder = c.ClipFolder.Trim();
            var index = GetIndex(folder);
            var work = FindWork(c, index, run);
            var todo = work.Count;
            var done = 0;
            run.StopReason = todo == 0 ? "Nothing to do: every title already has a clip." : "Finished: all titles done.";

            foreach (var job in work)
            {
                cancellationToken.ThrowIfCancellationRequested();
                c = Config;

                if (respectWindow && !InWindow(c))
                {
                    run.StopReason = "Stopped: the night window ended. The rest continue next night.";
                    break;
                }

                var limit = StorageLimitReached(c, folder, index);
                if (limit != null)
                {
                    run.StopReason = limit;
                    break;
                }

                // Never run at the same time as Intro Skipper (or another media segment scan).
                if (!await WaitForSegmentScansAsync(respectWindow, cancellationToken).ConfigureAwait(false))
                {
                    run.StopReason = "Stopped: Intro Skipper was still scanning when the night window ended.";
                    break;
                }

                var ok = await MakeClipAsync(job, folder, index, c, cancellationToken).ConfigureAwait(false);
                if (ok)
                {
                    run.Made++;
                }
                else
                {
                    run.Failed++;
                }

                done++;
                progress?.Report(todo == 0 ? 100 : done * 100.0 / todo);
                if (maxClips > 0 && run.Made + run.Failed >= maxClips)
                {
                    run.StopReason = maxClips == 1 ? "Test clip finished." : "Stopped after " + maxClips + " clips.";
                    break;
                }
            }

            run.Ended = DateTime.UtcNow;
            lock (_gate)
            {
                index.LastRun = run;
                SaveIndex(folder, index);
            }

            _logger.LogInformation("JellyReel clips: {Reason} Made {Made}, failed {Failed}.", run.StopReason, run.Made, run.Failed);
            return run.StopReason;
        }
        catch (OperationCanceledException)
        {
            return "Stopped by Jellyfin.";
        }
        finally
        {
            _current = string.Empty;
            _runningSince = null;
            _running.Release();
            progress?.Report(100);
        }
    }

    private sealed class ClipJob
    {
        public BaseItem Title { get; set; } = null!; // movie or series

        public BaseItem Source { get; set; } = null!; // movie or first episode

        public string LibraryId { get; set; } = string.Empty;

        public string Key => Title.Id.ToString("N", CultureInfo.InvariantCulture);
    }

    private List<ClipJob> FindWork(PluginConfiguration c, ClipIndex index, ClipRunInfo run)
    {
        var jobs = new List<ClipJob>();
        var libraries = SplitIds(c.ClipLibraryIds);
        if (libraries.Count == 0)
        {
            return jobs; // none ticked = no clips (remote libraries stay off unless chosen)
        }

        var excludedPaths = SplitLines(c.ClipExcludedPaths);
        foreach (var libraryId in libraries)
        {
            if (!Guid.TryParse(libraryId, out var libraryGuid))
            {
                continue;
            }

            var titles = _libraryManager.GetItemList(new InternalItemsQuery
            {
                IncludeItemTypes = new[] { BaseItemKind.Movie, BaseItemKind.Series },
                Recursive = true,
                AncestorIds = new[] { libraryGuid },
                IsVirtualItem = false
            });

            // Newest first, so new titles get their clip on the first night after they arrive.
            foreach (var title in titles.OrderByDescending(t => t.DateCreated))
            {
                run.Eligible++;
                if (HasTag(title, NoPreviewTag))
                {
                    run.Excluded++;
                    continue;
                }

                var source = title is Series ? FirstEpisode(title) : title;
                if (source == null || string.IsNullOrEmpty(source.Path) || !System.IO.File.Exists(source.Path))
                {
                    continue;
                }

                if (IsExcludedPath(source.Path, excludedPaths) || IsExcludedPath(title.Path, excludedPaths))
                {
                    run.Excluded++;
                    continue;
                }

                var key = title.Id.ToString("N", CultureInfo.InvariantCulture);
                ClipEntry? entry;
                lock (_gate)
                {
                    index.Clips.TryGetValue(key, out entry);
                }

                if (entry != null)
                {
                    var changed = SourceChanged(entry, source.Path);
                    if (entry.Status == "ok" && !changed)
                    {
                        continue; // already has a clip
                    }

                    if (entry.Status == "failed" && entry.Attempts >= MaxAttempts && !changed)
                    {
                        continue; // tried twice; only a replaced file gets another go
                    }
                }

                jobs.Add(new ClipJob { Title = title, Source = source, LibraryId = libraryId });
            }
        }

        return jobs;
    }

    private BaseItem? FirstEpisode(BaseItem series)
    {
        var episodes = _libraryManager.GetItemList(new InternalItemsQuery
        {
            IncludeItemTypes = new[] { BaseItemKind.Episode },
            Recursive = true,
            AncestorIds = new[] { series.Id },
            IsVirtualItem = false
        });

        // Season 1 episode 1 if there is one; specials (season 0) only when nothing else exists.
        return episodes
            .Where(e => !string.IsNullOrEmpty(e.Path))
            .OrderBy(e => (e.ParentIndexNumber ?? 999) == 0 ? 1 : 0)
            .ThenBy(e => e.ParentIndexNumber ?? 999)
            .ThenBy(e => e.IndexNumber ?? 999)
            .FirstOrDefault();
    }

    // ------------------------------------------------------------------ one clip

    private async Task<bool> MakeClipAsync(ClipJob job, string folder, ClipIndex index, PluginConfiguration c, CancellationToken cancellationToken)
    {
        var key = job.Key;
        ClipEntry? old;
        lock (_gate)
        {
            index.Clips.TryGetValue(key, out old);
        }

        var attempt = old != null && old.Status == "failed" && !SourceChanged(old, job.Source.Path) ? old.Attempts + 1 : 1;
        var fileName = key + ".mp4";
        var finalPath = Path.Combine(folder, fileName);
        var tempPath = Path.Combine(folder, key + ".part.mp4");
        _current = job.Title.Name;

        var source = new FileInfo(job.Source.Path);
        var seconds = Math.Clamp(c.ClipSeconds, 25, 30);
        var start = StartSeconds(job.Source, job.Title is Series, seconds);
        var streams = job.Source.GetMediaStreams();
        var hdr = streams.Any(s => s.Type == MediaStreamType.Video && s.VideoRange.ToString() == "HDR");
        var audioIndex = DefaultAudioOrdinal(streams);

        // First try: tone-mapped for HDR titles. The retry uses a plain scale, which always works.
        var toneMap = hdr && attempt == 1;
        var args = BuildArgs(job.Source.Path, tempPath, start, seconds, audioIndex, toneMap);

        string error;
        try
        {
            error = await RunFfmpegAsync(args, cancellationToken).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            TryDelete(tempPath);
            throw;
        }

        var entry = new ClipEntry
        {
            ItemId = key,
            Name = job.Title.Name,
            LibraryId = job.LibraryId,
            SourcePath = job.Source.Path,
            SourceBytes = source.Exists ? source.Length : 0,
            SourceTicks = source.Exists ? source.LastWriteTimeUtc.Ticks : 0,
            Updated = DateTime.UtcNow
        };

        if (error.Length == 0 && System.IO.File.Exists(tempPath) && new FileInfo(tempPath).Length > 50_000)
        {
            System.IO.File.Move(tempPath, finalPath, true);
            entry.Status = "ok";
            entry.File = fileName;
            entry.Bytes = new FileInfo(finalPath).Length;
            entry.Attempts = 0;
        }
        else
        {
            TryDelete(tempPath);
            entry.Status = "failed";
            entry.Attempts = attempt;
            entry.Error = error.Length > 0 ? error : "ffmpeg made no usable file.";
            if (old != null && old.Status == "ok" && System.IO.File.Exists(Path.Combine(folder, old.File)))
            {
                // Keep the old clip of a replaced file rather than leaving the title without one.
                entry.Status = "ok";
                entry.File = old.File;
                entry.Bytes = old.Bytes;
                entry.SourceBytes = old.SourceBytes;
                entry.SourceTicks = old.SourceTicks;
            }

            _logger.LogWarning("JellyReel clips: could not make a clip for {Name} (try {Attempt}): {Error}", job.Title.Name, attempt, entry.Error);
        }

        lock (_gate)
        {
            index.Clips[key] = entry;
            SaveIndex(folder, index);
        }

        return error.Length == 0 && entry.Status == "ok" && entry.Attempts == 0;
    }

    private static double StartSeconds(BaseItem source, bool isEpisode, int seconds)
    {
        var runtime = source.RunTimeTicks.HasValue ? source.RunTimeTicks.Value / (double)TimeSpan.TicksPerSecond : 0;
        if (runtime <= 0)
        {
            return isEpisode ? 120 : 300;
        }

        // Early in the story, after the opening titles: movies about 12% in (3-15 minutes),
        // episodes about 20% in (1.5-5 minutes). Never so late that the clip runs past the end.
        var start = isEpisode ? Math.Clamp(runtime * 0.20, 90, 300) : Math.Clamp(runtime * 0.12, 180, 900);
        var latest = Math.Max(0, runtime - seconds - 30);
        return Math.Min(start, latest);
    }

    private static int DefaultAudioOrdinal(IReadOnlyList<MediaStream> streams)
    {
        var audio = streams.Where(s => s.Type == MediaStreamType.Audio).ToList();
        var i = audio.FindIndex(s => s.IsDefault);
        return i < 0 ? 0 : i;
    }

    private static List<string> BuildArgs(string input, string output, double start, int seconds, int audioOrdinal, bool toneMap)
    {
        // 720p H.264 SDR + AAC stereo, "faststart" so the TV can play it before it is fully loaded.
        var video = toneMap
            ? "scale=-2:720:flags=bilinear,zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p"
            : "scale=-2:720:flags=bilinear,format=yuv420p";
        return new List<string>
        {
            "-hide_banner", "-nostdin", "-loglevel", "error", "-y",
            "-ss", start.ToString("0.###", CultureInfo.InvariantCulture),
            "-i", input,
            "-t", seconds.ToString(CultureInfo.InvariantCulture),
            "-map", "0:v:0",
            "-map", "0:a:" + audioOrdinal.ToString(CultureInfo.InvariantCulture) + "?",
            "-sn", "-dn",
            "-vf", video,
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
            "-profile:v", "high", "-level:v", "4.0",
            "-c:a", "aac", "-ac", "2", "-b:a", "128k",
            "-af", "afade=t=in:d=0.6,afade=t=out:st=" + (seconds - 1).ToString(CultureInfo.InvariantCulture) + ":d=1",
            "-movflags", "+faststart",
            "-threads", "2",
            "-f", "mp4",
            output
        };
    }

    /// <returns>An empty string on success, otherwise the error.</returns>
    private async Task<string> RunFfmpegAsync(List<string> args, CancellationToken cancellationToken)
    {
        var ffmpeg = _mediaEncoder.EncoderPath;
        if (string.IsNullOrEmpty(ffmpeg) || !System.IO.File.Exists(ffmpeg))
        {
            return "Jellyfin's ffmpeg was not found.";
        }

        var info = new ProcessStartInfo(ffmpeg)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardError = true,
            RedirectStandardOutput = true
        };
        foreach (var a in args)
        {
            info.ArgumentList.Add(a);
        }

        using var process = new Process { StartInfo = info };
        var errors = new StringBuilder();
        process.ErrorDataReceived += (_, e) =>
        {
            if (e.Data != null && errors.Length < 4000)
            {
                errors.AppendLine(e.Data);
            }
        };
        process.OutputDataReceived += (_, _) => { };

        process.Start();
        try
        {
            // Lowest priority: playback and everything else on the server always comes first.
            process.PriorityClass = ProcessPriorityClass.Idle;
        }
        catch (Exception)
        {
            // Not allowed on this system; the clip is still made.
        }

        process.BeginErrorReadLine();
        process.BeginOutputReadLine();

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(ClipTimeout);
        try
        {
            await process.WaitForExitAsync(timeout.Token).ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            try
            {
                process.Kill(true);
            }
            catch (Exception)
            {
                // Already gone.
            }

            cancellationToken.ThrowIfCancellationRequested();
            return "Took longer than 3 minutes, stopped.";
        }

        if (process.ExitCode != 0)
        {
            var text = errors.ToString().Trim();
            return "ffmpeg error " + process.ExitCode + (text.Length > 0 ? ": " + LastLine(text) : string.Empty);
        }

        return string.Empty;
    }

    // ------------------------------------------------------------------ limits and waiting

    private static bool InWindow(PluginConfiguration c)
    {
        var start = Math.Clamp(c.ClipWindowStartHour, 0, 23);
        var end = Math.Clamp(c.ClipWindowEndHour, 0, 23);
        var hour = DateTime.Now.Hour;
        if (start == end)
        {
            return true; // same hour = any time
        }

        return start < end ? hour >= start && hour < end : hour >= start || hour < end;
    }

    private string? StorageLimitReached(PluginConfiguration c, string folder, ClipIndex index)
    {
        long used;
        lock (_gate)
        {
            used = index.Clips.Values.Where(e => e.Status == "ok").Sum(e => e.Bytes);
        }

        var max = Math.Max(1, c.ClipMaxStorageGb) * 1024L * 1024L * 1024L;
        if (used >= max)
        {
            return "Stopped: the clips reached the size limit (" + c.ClipMaxStorageGb + " GB).";
        }

        var free = FreeBytes(folder);
        var minFree = Math.Max(0, c.ClipMinFreeGb) * 1024L * 1024L * 1024L;
        if (free >= 0 && free < minFree)
        {
            return "Stopped: less than " + c.ClipMinFreeGb + " GB free on the clip disk.";
        }

        return null;
    }

    private async Task<bool> WaitForSegmentScansAsync(bool respectWindow, CancellationToken cancellationToken)
    {
        while (SegmentScanRunning())
        {
            if (respectWindow && !InWindow(Config))
            {
                return false;
            }

            _current = "Waiting for Intro Skipper to finish";
            await Task.Delay(TimeSpan.FromMinutes(1), cancellationToken).ConfigureAwait(false);
        }

        return true;
    }

    private bool SegmentScanRunning()
    {
        try
        {
            return _taskManager.ScheduledTasks.Any(t =>
                t.State == TaskState.Running
                && t.ScheduledTask is not ClipTask
                && (Contains(t.Name, "intro") || Contains(t.Name, "credit") || Contains(t.Name, "segment")));
        }
        catch (Exception)
        {
            return false;
        }
    }

    // ------------------------------------------------------------------ settings page actions

    /// <summary>Gets the storage summary for the settings page.</summary>
    /// <returns>The summary.</returns>
    public object GetStatus()
    {
        var c = Config;
        var folder = (c.ClipFolder ?? string.Empty).Trim();
        var problem = CheckFolder(folder);
        var names = LibraryNames();
        if (problem != null)
        {
            return new { ok = false, problem, running = IsRunning, current = _current, libraries = names.Select(kv => new { id = kv.Key, name = kv.Value }) };
        }

        var index = GetIndex(folder);
        List<ClipEntry> entries;
        ClipRunInfo last;
        lock (_gate)
        {
            entries = index.Clips.Values.ToList();
            last = index.LastRun;
        }

        var made = entries.Where(e => e.Status == "ok").ToList();
        var failed = entries.Where(e => e.Status == "failed").ToList();
        var perLibrary = made
            .GroupBy(e => e.LibraryId)
            .Select(g => new
            {
                id = g.Key,
                name = names.TryGetValue(g.Key, out var n) ? n : "Removed library",
                clips = g.Count(),
                bytes = g.Sum(e => e.Bytes)
            })
            .OrderByDescending(x => x.bytes)
            .ToList();
        var missing = Math.Max(0, last.Eligible - last.Excluded - made.Count - failed.Count);

        return new
        {
            ok = true,
            problem = string.Empty,
            folder,
            running = IsRunning,
            runningSince = _runningSince,
            current = _current,
            totalBytes = made.Sum(e => e.Bytes),
            limitBytes = Math.Max(1, c.ClipMaxStorageGb) * 1024L * 1024L * 1024L,
            freeBytes = FreeBytes(folder),
            minFreeBytes = Math.Max(0, c.ClipMinFreeGb) * 1024L * 1024L * 1024L,
            made = made.Count,
            failed = failed.Count,
            excluded = last.Excluded,
            missing,
            perLibrary,
            recentFailures = failed.OrderByDescending(e => e.Updated).Take(5).Select(e => new { name = e.Name, error = e.Error, attempts = e.Attempts }),
            lastRun = last,
            libraries = names.Select(kv => new { id = kv.Key, name = kv.Value })
        };
    }

    /// <summary>Deletes every clip, or only those of one library.</summary>
    /// <param name="libraryId">A library id, or null for all.</param>
    /// <returns>How many clips were deleted.</returns>
    public int Delete(string? libraryId)
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (CheckFolder(folder) != null || IsRunning)
        {
            return 0;
        }

        var index = GetIndex(folder);
        var count = 0;
        lock (_gate)
        {
            foreach (var entry in index.Clips.Values.ToList())
            {
                if (libraryId != null && !string.Equals(entry.LibraryId, libraryId, StringComparison.OrdinalIgnoreCase))
                {
                    continue;
                }

                if (!string.IsNullOrEmpty(entry.File))
                {
                    TryDelete(Path.Combine(folder, entry.File));
                }

                index.Clips.Remove(entry.ItemId);
                count++;
            }

            SaveIndex(folder, index);
        }

        return count;
    }

    /// <summary>
    /// Checks the index against the folder and the library: forgets clips whose file is gone or
    /// whose title was removed, deletes clip files the index does not know, and clears failures so
    /// they are tried again.
    /// </summary>
    /// <returns>A short report.</returns>
    public string RebuildIndex()
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        var problem = CheckFolder(folder);
        if (problem != null)
        {
            return problem;
        }

        if (IsRunning)
        {
            return "Clip making is running; try again when it has finished.";
        }

        var index = GetIndex(folder);
        int forgotten = 0, orphans = 0, retried = 0;
        lock (_gate)
        {
            foreach (var entry in index.Clips.Values.ToList())
            {
                var gone = !Guid.TryParse(entry.ItemId, out var id) || _libraryManager.GetItemById(id) == null;
                var fileMissing = entry.Status == "ok" && !System.IO.File.Exists(Path.Combine(folder, entry.File));
                if (gone || fileMissing)
                {
                    if (!string.IsNullOrEmpty(entry.File))
                    {
                        TryDelete(Path.Combine(folder, entry.File));
                    }

                    index.Clips.Remove(entry.ItemId);
                    forgotten++;
                }
                else if (entry.Status == "failed")
                {
                    entry.Attempts = 0;
                    retried++;
                }
                else
                {
                    entry.Bytes = new FileInfo(Path.Combine(folder, entry.File)).Length;
                }
            }

            var known = new HashSet<string>(index.Clips.Values.Select(e => e.File), StringComparer.OrdinalIgnoreCase);
            foreach (var file in Directory.EnumerateFiles(folder, "*.mp4"))
            {
                if (!known.Contains(Path.GetFileName(file)))
                {
                    TryDelete(file);
                    orphans++;
                }
            }

            SaveIndex(folder, index);
        }

        return "Index rebuilt: " + forgotten + " stale entries removed, " + orphans + " stray files deleted, " + retried + " failed titles will be tried again.";
    }

    /// <summary>Removes the clip of a title that was deleted from the library.</summary>
    /// <param name="item">The removed item.</param>
    public void OnItemRemoved(BaseItem item)
    {
        if (item is not Series && item is not Movie)
        {
            return;
        }

        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (folder.Length == 0 || !Directory.Exists(folder) || !System.IO.File.Exists(Path.Combine(folder, ClipIndex.FileName)))
        {
            return;
        }

        var key = item.Id.ToString("N", CultureInfo.InvariantCulture);
        var index = GetIndex(folder);
        lock (_gate)
        {
            if (index.Clips.TryGetValue(key, out var entry))
            {
                if (!string.IsNullOrEmpty(entry.File))
                {
                    TryDelete(Path.Combine(folder, entry.File));
                }

                index.Clips.Remove(key);
                SaveIndex(folder, index);
            }
        }
    }

    /// <summary>Finds the clip file for a movie, series, season or episode.</summary>
    /// <param name="itemId">The item id.</param>
    /// <returns>The clip's full path, or null if there is no clip.</returns>
    public string? GetClipPath(Guid itemId)
    {
        // Called for every clip request: no write test here, only a cheap existence check.
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (!Config.Enabled || !Config.ClipsEnabled || folder.Length == 0 || !Directory.Exists(folder))
        {
            return null;
        }

        var key = itemId.ToString("N", CultureInfo.InvariantCulture);
        var index = GetIndex(folder);
        ClipEntry? entry;
        lock (_gate)
        {
            index.Clips.TryGetValue(key, out entry);
        }

        if (entry == null)
        {
            // An episode or season plays its series' clip.
            var item = _libraryManager.GetItemById(itemId);
            var seriesId = item is Episode e ? e.SeriesId : item is Season s ? s.SeriesId : Guid.Empty;
            if (seriesId != Guid.Empty)
            {
                lock (_gate)
                {
                    index.Clips.TryGetValue(seriesId.ToString("N", CultureInfo.InvariantCulture), out entry);
                }
            }
        }

        if (entry == null || entry.Status != "ok" || string.IsNullOrEmpty(entry.File))
        {
            return null;
        }

        var path = Path.Combine(folder, entry.File);
        return System.IO.File.Exists(path) ? path : null;
    }

    /// <summary>Lists which of the given items have a clip.</summary>
    /// <param name="ids">Item ids.</param>
    /// <returns>The ids that have a clip.</returns>
    public List<string> WhichHaveClips(IEnumerable<Guid> ids)
    {
        return ids.Where(id => GetClipPath(id) != null).Select(id => id.ToString("N", CultureInfo.InvariantCulture)).ToList();
    }

    // ------------------------------------------------------------------ helpers

    private ClipIndex GetIndex(string folder)
    {
        lock (_gate)
        {
            if (_index == null || !string.Equals(_indexFolder, folder, StringComparison.Ordinal))
            {
                _index = ClipIndex.Load(folder);
                _indexFolder = folder;
            }

            return _index;
        }
    }

    private void SaveIndex(string folder, ClipIndex index)
    {
        try
        {
            index.Save(folder);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "JellyReel clips: could not save the index in {Folder}", folder);
        }
    }

    private string? CheckFolder(string? folder)
    {
        if (string.IsNullOrWhiteSpace(folder))
        {
            return "No clip folder is set. Choose one on the big hard disk in JellyReel's settings.";
        }

        folder = folder.Trim();
        if (!Path.IsPathRooted(folder))
        {
            return "The clip folder must be a full path, for example /mnt/hdd/jellyreel-clips.";
        }

        // Inside a library folder Jellyfin would scan the clips as new movies.
        var full = Path.GetFullPath(folder).TrimEnd('/', '\\') + "/";
        try
        {
            foreach (var library in _libraryManager.GetVirtualFolders())
            {
                foreach (var location in library.Locations ?? Array.Empty<string>())
                {
                    var root = Path.GetFullPath(location).TrimEnd('/', '\\') + "/";
                    if (full.StartsWith(root, StringComparison.OrdinalIgnoreCase))
                    {
                        return "The clip folder is inside the library \"" + library.Name + "\" (" + location + "). Jellyfin would add the clips as movies. Choose a folder outside every library folder.";
                    }
                }
            }
        }
        catch (Exception)
        {
            // Library list not ready; the folder is checked again next time.
        }

        try
        {
            Directory.CreateDirectory(folder);
            var probe = Path.Combine(folder, ".jellyreel-write-test");
            System.IO.File.WriteAllText(probe, "ok");
            System.IO.File.Delete(probe);
            return null;
        }
        catch (Exception)
        {
            return "Jellyfin cannot write to the clip folder " + folder + ". Check that it exists inside the Jellyfin container and that Jellyfin may write there.";
        }
    }

    private Dictionary<string, string> LibraryNames()
    {
        var names = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        try
        {
            foreach (var f in _libraryManager.GetVirtualFolders())
            {
                if (!string.IsNullOrEmpty(f.ItemId) && Guid.TryParse(f.ItemId, out var g))
                {
                    names[g.ToString("N", CultureInfo.InvariantCulture)] = f.Name;
                }
            }
        }
        catch (Exception)
        {
            // Library list not ready yet.
        }

        return names;
    }

    private static long FreeBytes(string folder)
    {
        try
        {
            return new DriveInfo(Path.GetFullPath(folder)).AvailableFreeSpace;
        }
        catch (Exception)
        {
            return -1;
        }
    }

    private static bool SourceChanged(ClipEntry entry, string path)
    {
        try
        {
            var f = new FileInfo(path);
            return !string.Equals(entry.SourcePath, path, StringComparison.Ordinal)
                || !f.Exists
                || f.Length != entry.SourceBytes
                || f.LastWriteTimeUtc.Ticks != entry.SourceTicks;
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static bool HasTag(BaseItem item, string tag)
        => item.Tags != null && item.Tags.Any(t => string.Equals(t, tag, StringComparison.OrdinalIgnoreCase));

    private static bool IsExcludedPath(string? path, List<string> excluded)
    {
        if (string.IsNullOrEmpty(path))
        {
            return false;
        }

        return excluded.Any(e => path.StartsWith(e, StringComparison.OrdinalIgnoreCase));
    }

    private static List<string> SplitIds(string? csv)
    {
        return (csv ?? string.Empty)
            .Split(new[] { ',', ';', ' ' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(s => Guid.TryParse(s, out var g) ? g.ToString("N", CultureInfo.InvariantCulture) : string.Empty)
            .Where(s => s.Length > 0)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
    }

    private static List<string> SplitLines(string? text)
    {
        return (text ?? string.Empty)
            .Split(new[] { '\n', '\r', ';' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(s => s.Trim())
            .Where(s => s.Length > 1)
            .ToList();
    }

    private static bool Contains(string? text, string part)
        => text != null && text.Contains(part, StringComparison.OrdinalIgnoreCase);

    private static string LastLine(string text)
    {
        var lines = text.Split('\n', StringSplitOptions.RemoveEmptyEntries);
        var last = lines.Length > 0 ? lines[^1].Trim() : text;
        return last.Length > 300 ? last[..300] : last;
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (System.IO.File.Exists(path))
            {
                System.IO.File.Delete(path);
            }
        }
        catch (Exception)
        {
            // Left for the next index rebuild.
        }
    }

    /// <inheritdoc />
    public void Dispose()
    {
        _running.Dispose();
    }
}
