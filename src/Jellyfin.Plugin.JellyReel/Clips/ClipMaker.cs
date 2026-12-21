using System.Diagnostics;
using System.Globalization;
using System.Text;
using Jellyfin.Data.Enums;
using Jellyfin.Plugin.JellyReel.Configuration;
using Jellyfin.Plugin.JellyReel.Festive;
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

    /// <summary>The most clip making may work per window, however long the window is, so Jellyfin is never busy with it for long.</summary>
    private static readonly TimeSpan MaxWorkPerWindow = TimeSpan.FromHours(4);
    private const int MaxAttempts = 2; // first try + one retry

    // A 4-hour clip-making time makes at most a few hundred clips, so one run never prepares
    // more jobs than this. Big libraries are still all counted, but only the newest titles
    // without a clip get their (more expensive) episode lookup and file check.
    private const int MaxJobsPerRun = 500;

    // Episode/season -> series lookups for "does this title have a clip?", kept in memory so the
    // home screen never asks Jellyfin's database twice for the same card. Cleared when it grows.
    private const int MaxSeriesCache = 20000;

    private readonly ILibraryManager _libraryManager;
    private readonly IMediaEncoder _mediaEncoder;
    private readonly ITaskManager _taskManager;
    private readonly ILogger<ClipMaker> _logger;
    private readonly FestiveService _festive;
    private readonly SemaphoreSlim _running = new(1, 1);
    private readonly object _gate = new();

    private ClipIndex? _index;
    private string _indexFolder = string.Empty;
    private string _current = string.Empty;
    private DateTime? _runningSince;
    private string _lastBusy = string.Empty;
    private readonly System.Collections.Concurrent.ConcurrentDictionary<Guid, Guid> _seriesOf = new();
    private System.Threading.Timer? _saveTimer;
    private string _saveFolder = string.Empty;

    /// <summary>
    /// Initializes a new instance of the <see cref="ClipMaker"/> class.
    /// </summary>
    /// <param name="libraryManager">Jellyfin's library.</param>
    /// <param name="mediaEncoder">Jellyfin's ffmpeg.</param>
    /// <param name="taskManager">Jellyfin's scheduled tasks (to wait for Intro Skipper).</param>
    /// <param name="logger">The log.</param>
    /// <param name="festive">The festive row (its titles get their clips first).</param>
    public ClipMaker(ILibraryManager libraryManager, IMediaEncoder mediaEncoder, ITaskManager taskManager, ILogger<ClipMaker> logger, FestiveService festive)
    {
        _festive = festive;
        _libraryManager = libraryManager;
        _mediaEncoder = mediaEncoder;
        _taskManager = taskManager;
        _logger = logger;
    }

    private static PluginConfiguration Config => Plugin.Instance?.Configuration ?? new PluginConfiguration();

    /// <summary>Gets a value indicating whether a run is going on now.</summary>
    public bool IsRunning => _runningSince.HasValue;

    // ------------------------------------------------------------------ the clip-making run

    /// <summary>
    /// Makes clips for titles that do not have one yet, one at a time, until everything is done,
    /// the clip-making time or its 4 hours run out, a storage limit is reached, or <paramref name="maxClips"/> is reached.
    /// </summary>
    /// <param name="respectWindow">Only work inside the clip-making time and its 4-hour limit (true for the scheduled task).</param>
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
            return "Outside the clip-making time (" + WindowText(c) + ").";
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
            if (respectWindow && WorkUsed(index, c) >= MaxWorkPerWindow)
            {
                return "The 4-hour limit for this clip-making time is used up; clip making continues next time.";
            }

            var work = FindWork(c, index, run, maxClips > 0 ? maxClips : MaxJobsPerRun);
            var todo = work.Count;
            var done = 0;
            run.StopReason = todo == 0 ? "Nothing to do: every title already has a clip." : "Finished: all titles done.";

            foreach (var job in work)
            {
                cancellationToken.ThrowIfCancellationRequested();
                c = Config;

                if (respectWindow && !InWindow(c))
                {
                    run.StopReason = "Stopped: the clip-making time (" + WindowText(c) + ") ended. The rest continue next time.";
                    break;
                }

                if (respectWindow && WorkUsed(index, c) >= MaxWorkPerWindow)
                {
                    run.StopReason = "Stopped: 4 hours of clip making reached for today. The rest continue next time.";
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
                    run.StopReason = "Stopped: \"" + _lastBusy + "\" was still running when the clip-making time ended.";
                    break;
                }

                var clock = Stopwatch.StartNew();
                var ok = await MakeClipAsync(job, folder, index, c, cancellationToken).ConfigureAwait(false);
                if (respectWindow)
                {
                    AddWork(index, c, clock.Elapsed);
                }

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

    private List<ClipJob> FindWork(PluginConfiguration c, ClipIndex index, ClipRunInfo run, int maxJobs)
    {
        var jobs = new List<ClipJob>();
        var libraries = SplitIds(c.ClipLibraryIds);
        if (libraries.Count == 0)
        {
            return jobs; // none ticked = no clips (remote libraries stay off unless chosen)
        }

        var excludedPaths = SplitLines(c.ClipExcludedPaths);
        var priorityPaths = SplitLines(c.ClipPriorityPaths);

        // All titles of all ticked libraries together, so "newest first" is across libraries.
        var candidates = new List<(BaseItem Title, string LibraryId)>();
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
            foreach (var t in titles)
            {
                candidates.Add((t, libraryId));
            }
        }

        // Titles of the festival that is on (festive row) first, then the priority folders; within
        // each group the most recently added first, so new downloads get their clip at the first
        // clip-making time after they arrive.
        HashSet<Guid> festiveIds;
        try
        {
            festiveIds = _festive.CurrentIds();
        }
        catch (Exception e)
        {
            _logger.LogDebug(e, "JellyReel: festive titles not available");
            festiveIds = new HashSet<Guid>();
        }

        var ordered = candidates
            .GroupBy(x => x.Title.Id)
            .Select(g => g.First())
            .OrderBy(x => festiveIds.Contains(x.Title.Id) ? 0 : 1)
            .ThenBy(x => priorityPaths.Count > 0 && IsExcludedPath(x.Title.Path, priorityPaths) ? 0 : 1)
            .ThenByDescending(x => x.Title.DateCreated);

        foreach (var (title, libraryId) in ordered)
        {
            run.Eligible++;
            var key = title.Id.ToString("N", CultureInfo.InvariantCulture);
            ClipEntry? entry;
            bool skipped;
            lock (_gate)
            {
                index.Clips.TryGetValue(key, out entry);
                skipped = index.Skip.ContainsKey(key);
            }

            if (skipped || HasTag(title, NoPreviewTag))
            {
                run.Excluded++;
                continue;
            }

            if (IsExcludedPath(title.Path, excludedPaths))
            {
                run.Excluded++;
                continue;
            }

            // Already has a clip from an unchanged file (or one the user keeps): nothing to do,
            // and no need to look up a series' episodes again.
            if (entry != null && entry.Status == "ok" && (entry.Keep || !SourceChanged(entry, entry.SourcePath)))
            {
                continue;
            }

            if (entry != null && entry.Status == "failed" && entry.Attempts >= MaxAttempts && !SourceChanged(entry, entry.SourcePath))
            {
                continue; // tried twice; only a replaced file gets another go
            }

            if (jobs.Count >= maxJobs)
            {
                continue; // still counted above; made in a later run
            }

            var source = title is Series ? FirstEpisode(title) : title;
            if (source == null || string.IsNullOrEmpty(source.Path) || !System.IO.File.Exists(source.Path))
            {
                continue;
            }

            if (IsExcludedPath(source.Path, excludedPaths))
            {
                run.Excluded++;
                continue;
            }

            jobs.Add(new ClipJob { Title = title, Source = source, LibraryId = libraryId });
        }

        return jobs;
    }

    private BaseItem? FirstEpisode(BaseItem series)
    {
        // Ask only for season 1 first (a long series can have hundreds of episodes); the whole
        // series is read only when it has no season 1.
        var seasonOne = _libraryManager.GetItemList(new InternalItemsQuery
        {
            IncludeItemTypes = new[] { BaseItemKind.Episode },
            Recursive = true,
            AncestorIds = new[] { series.Id },
            ParentIndexNumber = 1,
            IsVirtualItem = false
        })
            .Where(e => !string.IsNullOrEmpty(e.Path))
            .OrderBy(e => e.IndexNumber ?? 999)
            .FirstOrDefault();
        if (seasonOne != null)
        {
            return seasonOne;
        }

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
        var audioIndex = AudioOrdinal(streams, c.ClipAudioLanguage);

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
            Updated = DateTime.UtcNow,
            Keep = old?.Keep ?? false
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

    // Which sound track the clip uses (its place among the audio tracks, as ffmpeg's 0:a:N).
    // The first wanted language the file has wins; within one language a commentary track is
    // avoided and the file's default track is preferred. Nothing wanted found: the file's default.
    internal static int AudioOrdinal(IReadOnlyList<MediaStream> streams, string? wanted)
    {
        var audio = streams.Where(s => s.Type == MediaStreamType.Audio).ToList();
        var fallback = audio.FindIndex(s => s.IsDefault);
        if (fallback < 0)
        {
            fallback = 0;
        }

        foreach (var code in (wanted ?? string.Empty).Split(new[] { ',', ';', ' ', '\n' }, StringSplitOptions.RemoveEmptyEntries))
        {
            var want = LanguageKey(code);
            if (want.Length == 0)
            {
                continue;
            }

            var matches = Enumerable.Range(0, audio.Count)
                .Where(i => LanguageKey(audio[i].Language) == want)
                .ToList();
            if (matches.Count == 0)
            {
                continue;
            }

            var best = matches
                .OrderBy(i => IsCommentary(audio[i]) ? 1 : 0)
                .ThenBy(i => audio[i].IsDefault ? 0 : 1)
                .ThenBy(i => i)
                .First();
            return best;
        }

        return fallback;
    }

    private static bool IsCommentary(MediaStream s)
    {
        var t = (s.Title ?? string.Empty) + " " + (s.DisplayTitle ?? string.Empty);
        return t.Contains("commentary", StringComparison.OrdinalIgnoreCase);
    }

    // Files label languages in different ways ("en", "eng", "English"; "ms", "may", "msa").
    // All are turned into one key so they compare equal.
    private static readonly Dictionary<string, string> LanguageAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        ["en"] = "eng", ["english"] = "eng",
        ["ms"] = "may", ["msa"] = "may", ["malay"] = "may", ["melayu"] = "may", ["bahasa melayu"] = "may",
        ["id"] = "ind", ["indonesian"] = "ind", ["bahasa indonesia"] = "ind",
        ["it"] = "ita", ["italian"] = "ita",
        ["ja"] = "jpn", ["japanese"] = "jpn",
        ["ko"] = "kor", ["korean"] = "kor",
        ["zh"] = "chi", ["zho"] = "chi", ["chinese"] = "chi", ["mandarin"] = "chi",
        ["ta"] = "tam", ["tamil"] = "tam",
        ["hi"] = "hin", ["hindi"] = "hin",
        ["ar"] = "ara", ["arabic"] = "ara",
        ["es"] = "spa", ["spanish"] = "spa",
        ["fr"] = "fre", ["fra"] = "fre", ["french"] = "fre",
        ["de"] = "ger", ["deu"] = "ger", ["german"] = "ger",
        ["th"] = "tha", ["thai"] = "tha"
    };

    private static string LanguageKey(string? code)
    {
        var c = (code ?? string.Empty).Trim().ToLowerInvariant();
        if (c.Length == 0 || c == "und" || c == "unknown")
        {
            return string.Empty;
        }

        return LanguageAliases.TryGetValue(c, out var k) ? k : c;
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

    private static TimeSpan ParseTime(string? text, int fallbackHour)
    {
        if (!string.IsNullOrWhiteSpace(text)
            && TimeSpan.TryParseExact(text.Trim(), new[] { @"hh\:mm", @"h\:mm" }, CultureInfo.InvariantCulture, out var t)
            && t >= TimeSpan.Zero && t < TimeSpan.FromDays(1))
        {
            return t;
        }

        return TimeSpan.FromHours(Math.Clamp(fallbackHour, 0, 23));
    }

    private static TimeSpan WindowStart(PluginConfiguration c) => ParseTime(c.ClipWindowStart, c.ClipWindowStartHour);

    private static TimeSpan WindowEnd(PluginConfiguration c) => ParseTime(c.ClipWindowEnd, c.ClipWindowEndHour);

    /// <summary>Gets the clip-making time as text, for example "02:00-06:00".</summary>
    /// <param name="c">The settings.</param>
    /// <returns>The text.</returns>
    public static string WindowText(PluginConfiguration c)
        => WindowStart(c).ToString(@"hh\:mm", CultureInfo.InvariantCulture) + "-" + WindowEnd(c).ToString(@"hh\:mm", CultureInfo.InvariantCulture);

    private static bool InWindow(PluginConfiguration c)
    {
        var start = WindowStart(c);
        var end = WindowEnd(c);
        var now = DateTime.Now.TimeOfDay;
        if (start == end)
        {
            return true; // same time = any time (the 4-hour limit still applies)
        }

        return start < end ? now >= start && now < end : now >= start || now < end;
    }

    // Each clip-making time counts from its own start, so a time that crosses midnight
    // (for example 22:00-02:00) is one window with one 4-hour allowance.
    private static string WindowKey(PluginConfiguration c)
        => (DateTime.Now - WindowStart(c)).Date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    private TimeSpan WorkUsed(ClipIndex index, PluginConfiguration c)
    {
        lock (_gate)
        {
            return index.WorkDay == WindowKey(c) ? TimeSpan.FromSeconds(index.WorkSeconds) : TimeSpan.Zero;
        }
    }

    private void AddWork(ClipIndex index, PluginConfiguration c, TimeSpan spent)
    {
        lock (_gate)
        {
            var key = WindowKey(c);
            if (index.WorkDay != key)
            {
                index.WorkDay = key;
                index.WorkSeconds = 0;
            }

            index.WorkSeconds += spent.TotalSeconds;
        }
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
        string? busy;
        while ((busy = BusyTask()) != null)
        {
            if (respectWindow && (!InWindow(Config) || WorkUsed(GetIndex(Config.ClipFolder.Trim()), Config) >= MaxWorkPerWindow))
            {
                _lastBusy = busy;
                return false;
            }

            _current = "Waiting for \"" + busy + "\" to finish";
            await Task.Delay(TimeSpan.FromMinutes(1), cancellationToken).ConfigureAwait(false);
        }

        return true;
    }

    /// <summary>
    /// Returns the name of a running Jellyfin task that clip making must not overlap (a backup,
    /// Intro Skipper, trickplay, chapter images, a library scan…), or null when none is running.
    /// The words come from the "Pause while these tasks run" setting.
    /// </summary>
    private string? BusyTask()
    {
        try
        {
            var words = SplitLines(Config.ClipWaitForTasks);
            if (words.Count == 0)
            {
                return null;
            }

            var busy = _taskManager.ScheduledTasks.FirstOrDefault(t =>
                t.State == TaskState.Running
                && t.ScheduledTask is not ClipScheduleTask
                && words.Any(w => Contains(t.Name, w)));
            return busy?.Name;
        }
        catch (Exception)
        {
            return null;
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
            window = WindowText(c),
            workMinutes = (int)Math.Round(WorkUsed(index, c).TotalMinutes),
            workLimitMinutes = (int)MaxWorkPerWindow.TotalMinutes,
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

                if (entry.Keep)
                {
                    continue; // the user chose to keep this one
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
                SaveSoon(folder);
            }
        }
    }

    // Removing a whole library (or a big clean-up) can remove thousands of titles in a row.
    // Instead of writing the index file after every one, it is written once, 5 seconds after
    // the last removal.
    private void SaveSoon(string folder)
    {
        lock (_gate)
        {
            _saveFolder = folder;
            if (_saveTimer == null)
            {
                _saveTimer = new System.Threading.Timer(_ => SaveNow(), null, TimeSpan.FromSeconds(5), Timeout.InfiniteTimeSpan);
            }
            else
            {
                _saveTimer.Change(TimeSpan.FromSeconds(5), Timeout.InfiniteTimeSpan);
            }
        }
    }

    private void SaveNow()
    {
        lock (_gate)
        {
            if (_index != null && string.Equals(_indexFolder, _saveFolder, StringComparison.Ordinal))
            {
                SaveIndex(_saveFolder, _index);
            }
        }
    }

    /// <summary>Lists clips for the settings page's clip list, with search and paging.</summary>
    /// <param name="search">Part of a title's name, or empty.</param>
    /// <param name="status">all, ok, failed, kept or skipped.</param>
    /// <param name="start">First row.</param>
    /// <param name="limit">Rows per page.</param>
    /// <returns>The page and the total.</returns>
    public object List(string? search, string? status, int start, int limit, string? sort = null)
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        var problem = CheckFolder(folder);
        if (problem != null)
        {
            return new { ok = false, problem, total = 0, items = Array.Empty<object>() };
        }

        var names = LibraryNames();
        var index = GetIndex(folder);
        List<object> rows;
        lock (_gate)
        {
            var text = (search ?? string.Empty).Trim();
            IEnumerable<(string Id, string Name, string LibraryId, string Status, long Bytes, DateTime Updated, bool Keep, string Error, int Attempts)> all =
                index.Clips.Values.Select(e => (e.ItemId, e.Name, e.LibraryId, e.Status, e.Bytes, e.Updated, e.Keep, e.Error, e.Attempts));
            if (status == "skipped")
            {
                all = index.Skip.Select(kv => (kv.Key, kv.Value, string.Empty, "skipped", 0L, DateTime.MinValue, false, string.Empty, 0));
            }
            else if (status == "ok" || status == "failed")
            {
                all = all.Where(e => e.Status == status);
            }
            else if (status == "kept")
            {
                all = all.Where(e => e.Keep);
            }

            if (text.Length > 0)
            {
                all = all.Where(e => e.Name.Contains(text, StringComparison.OrdinalIgnoreCase));
            }

            // Sorted here, over the whole list, so every page follows the same order.
            var byName = StringComparer.OrdinalIgnoreCase;
            string Lib(string id) => names.TryGetValue(id, out var ln) ? ln : string.Empty;
            IOrderedEnumerable<(string Id, string Name, string LibraryId, string Status, long Bytes, DateTime Updated, bool Keep, string Error, int Attempts)> ordered = (sort ?? "new") switch
            {
                "old" => all.OrderBy(e => e.Updated).ThenBy(e => e.Name, byName),
                "az" => all.OrderBy(e => e.Name, byName),
                "za" => all.OrderByDescending(e => e.Name, byName),
                "big" => all.OrderByDescending(e => e.Bytes).ThenBy(e => e.Name, byName),
                "small" => all.OrderBy(e => e.Bytes).ThenBy(e => e.Name, byName),
                "library" => all.OrderBy(e => Lib(e.LibraryId), byName).ThenBy(e => e.Name, byName),
                _ => all.OrderByDescending(e => e.Updated).ThenBy(e => e.Name, byName)
            };

            rows = ordered
                .Select(e => (object)new
                {
                    id = e.Id,
                    name = e.Name,
                    library = names.TryGetValue(e.LibraryId, out var n) ? n : string.Empty,
                    status = e.Status,
                    bytes = e.Bytes,
                    updated = e.Updated == DateTime.MinValue ? (DateTime?)null : e.Updated,
                    keep = e.Keep,
                    error = e.Error,
                    attempts = e.Attempts
                })
                .ToList();
        }

        start = Math.Max(0, start);
        limit = Math.Clamp(limit, 1, 200);
        return new { ok = true, problem = string.Empty, total = rows.Count, items = rows.Skip(start).Take(limit) };
    }

    /// <summary>Deletes one title's clip; optionally never makes one for it again.</summary>
    /// <param name="itemId">The title's id.</param>
    /// <param name="neverAgain">Also add the title to the skip list.</param>
    /// <returns>A short message.</returns>
    public string DeleteOne(string itemId, bool neverAgain)
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (CheckFolder(folder) != null)
        {
            return "The clip folder is not ready.";
        }

        var key = NormaliseId(itemId);
        var index = GetIndex(folder);
        lock (_gate)
        {
            var name = key;
            if (index.Clips.TryGetValue(key, out var entry))
            {
                name = entry.Name;
                if (!string.IsNullOrEmpty(entry.File))
                {
                    TryDelete(Path.Combine(folder, entry.File));
                }

                index.Clips.Remove(key);
            }

            if (neverAgain)
            {
                index.Skip[key] = name;
            }

            SaveIndex(folder, index);
            return neverAgain
                ? "Deleted. No clip will be made for " + name + " again (undo under Show: Skipped)."
                : "Deleted. A new clip for " + name + " is made at the next clip-making time.";
        }
    }

    /// <summary>Marks a clip as kept (or not).</summary>
    /// <param name="itemId">The title's id.</param>
    /// <param name="keep">Keep it.</param>
    /// <returns>A short message.</returns>
    public string SetKeep(string itemId, bool keep)
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (CheckFolder(folder) != null)
        {
            return "The clip folder is not ready.";
        }

        var key = NormaliseId(itemId);
        var index = GetIndex(folder);
        lock (_gate)
        {
            if (!index.Clips.TryGetValue(key, out var entry))
            {
                return "That clip no longer exists.";
            }

            entry.Keep = keep;
            SaveIndex(folder, index);
            return keep ? entry.Name + " is kept." : entry.Name + " is no longer kept.";
        }
    }

    /// <summary>Takes a title off the skip list, so it gets a clip again.</summary>
    /// <param name="itemId">The title's id.</param>
    /// <returns>A short message.</returns>
    public string Unskip(string itemId)
    {
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (CheckFolder(folder) != null)
        {
            return "The clip folder is not ready.";
        }

        var key = NormaliseId(itemId);
        var index = GetIndex(folder);
        lock (_gate)
        {
            index.Skip.Remove(key);
            SaveIndex(folder, index);
        }

        return "Allowed again. Its clip is made at the next clip-making time.";
    }

    private static string NormaliseId(string id)
        => Guid.TryParse(id, out var g) ? g.ToString("N", CultureInfo.InvariantCulture) : (id ?? string.Empty);

    /// <summary>Finds the clip file for a movie, series, season or episode.</summary>
    /// <param name="itemId">The item id.</param>
    /// <returns>The clip's full path, or null if there is no clip.</returns>
    public string? GetClipPath(Guid itemId)
    {
        // Called for every clip request: no write test here, only a cheap existence check.
        // Not tied to "Make preview clips": clips already made keep playing when making is off.
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (!Config.Enabled || folder.Length == 0 || !Directory.Exists(folder))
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
            var seriesId = SeriesOf(itemId);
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
        // Answered from the in-memory index only: no file check on the hard disk (which may be
        // asleep) for every card on the home screen. The file itself is checked when a clip is
        // actually played (GetClipPath).
        var folder = (Config.ClipFolder ?? string.Empty).Trim();
        if (!Config.Enabled || folder.Length == 0)
        {
            return new List<string>();
        }

        var index = GetIndex(folder);
        var result = new List<string>();
        foreach (var id in ids)
        {
            var key = id.ToString("N", CultureInfo.InvariantCulture);
            ClipEntry? entry;
            lock (_gate)
            {
                index.Clips.TryGetValue(key, out entry);
            }

            if (entry == null)
            {
                var seriesId = SeriesOf(id);
                if (seriesId != Guid.Empty)
                {
                    lock (_gate)
                    {
                        index.Clips.TryGetValue(seriesId.ToString("N", CultureInfo.InvariantCulture), out entry);
                    }
                }
            }

            if (entry != null && entry.Status == "ok" && !string.IsNullOrEmpty(entry.File))
            {
                result.Add(key);
            }
        }

        return result;
    }

    // The series an episode or season belongs to (Guid.Empty for movies and series), remembered.
    private Guid SeriesOf(Guid id)
    {
        if (_seriesOf.TryGetValue(id, out var known))
        {
            return known;
        }

        var item = _libraryManager.GetItemById(id);
        var seriesId = item is Episode e ? e.SeriesId : item is Season s ? s.SeriesId : Guid.Empty;
        if (_seriesOf.Count >= MaxSeriesCache)
        {
            _seriesOf.Clear();
        }

        _seriesOf[id] = seriesId;
        return seriesId;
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
        // Write a pending index change before Jellyfin shuts down.
        System.Threading.Timer? pending;
        lock (_gate)
        {
            pending = _saveTimer;
            _saveTimer = null;
        }

        if (pending != null)
        {
            pending.Dispose();
            SaveNow();
        }

        _running.Dispose();
    }
}
