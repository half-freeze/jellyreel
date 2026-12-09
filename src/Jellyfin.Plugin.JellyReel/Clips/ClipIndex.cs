using System.Text.Json;
using System.Text.Json.Serialization;

namespace Jellyfin.Plugin.JellyReel.Clips;

/// <summary>
/// One title's clip, as recorded in the index file.
/// </summary>
public class ClipEntry
{
    /// <summary>Gets or sets the movie or series id (no dashes).</summary>
    public string ItemId { get; set; } = string.Empty;

    /// <summary>Gets or sets the title's name, for the settings page.</summary>
    public string Name { get; set; } = string.Empty;

    /// <summary>Gets or sets the library (virtual folder) id the title is in.</summary>
    public string LibraryId { get; set; } = string.Empty;

    /// <summary>Gets or sets "ok" (clip made) or "failed".</summary>
    public string Status { get; set; } = "ok";

    /// <summary>Gets or sets the clip's file name inside the clip folder.</summary>
    public string File { get; set; } = string.Empty;

    /// <summary>Gets or sets the clip size in bytes.</summary>
    public long Bytes { get; set; }

    /// <summary>Gets or sets the video file the clip was cut from.</summary>
    public string SourcePath { get; set; } = string.Empty;

    /// <summary>Gets or sets the source file's size when the clip was made (a change means the file was replaced).</summary>
    public long SourceBytes { get; set; }

    /// <summary>Gets or sets the source file's last-changed time (UTC ticks) when the clip was made.</summary>
    public long SourceTicks { get; set; }

    /// <summary>Gets or sets how many times making this clip has been tried and failed.</summary>
    public int Attempts { get; set; }

    /// <summary>Gets or sets the last error, for the settings page.</summary>
    public string Error { get; set; } = string.Empty;

    /// <summary>Gets or sets when the clip was made or last tried (UTC).</summary>
    public DateTime Updated { get; set; }

    /// <summary>Gets or sets a value indicating whether the user chose to keep this clip: "Delete all" and "Delete these clips" leave it alone, and it is not remade when the video file changes.</summary>
    public bool Keep { get; set; }
}

/// <summary>
/// What the last night's run did, shown on the settings page.
/// </summary>
public class ClipRunInfo
{
    /// <summary>Gets or sets when the run started (UTC).</summary>
    public DateTime? Started { get; set; }

    /// <summary>Gets or sets when the run ended (UTC).</summary>
    public DateTime? Ended { get; set; }

    /// <summary>Gets or sets how many clips were made in the run.</summary>
    public int Made { get; set; }

    /// <summary>Gets or sets how many clips failed in the run.</summary>
    public int Failed { get; set; }

    /// <summary>Gets or sets how many titles could have a clip (in the ticked libraries).</summary>
    public int Eligible { get; set; }

    /// <summary>Gets or sets how many titles were skipped by a folder or tag exclusion.</summary>
    public int Excluded { get; set; }

    /// <summary>Gets or sets why the run stopped, in plain words.</summary>
    public string StopReason { get; set; } = string.Empty;
}

/// <summary>
/// The clip index: a small JSON file in the clip folder listing every clip and where it came from.
/// It lets each night skip titles that already have a clip, so after the first batch only new
/// titles are processed.
/// </summary>
public class ClipIndex
{
    /// <summary>The index file name inside the clip folder.</summary>
    public const string FileName = "jellyreel-clips.json";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = false,
        DefaultIgnoreCondition = JsonIgnoreCondition.Never
    };

    /// <summary>Gets or sets the clips, by item id.</summary>
    public Dictionary<string, ClipEntry> Clips { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Gets or sets the last run's summary.</summary>
    public ClipRunInfo LastRun { get; set; } = new();

    /// <summary>Gets or sets the window (its start date, yyyy-MM-dd) that <see cref="WorkSeconds"/> counts.</summary>
    public string WorkDay { get; set; } = string.Empty;

    /// <summary>Gets or sets how long clip making has worked in that window, in seconds (capped at 4 hours).</summary>
    public double WorkSeconds { get; set; }

    /// <summary>Gets or sets titles the user chose never to make a clip for (item id → name).</summary>
    public Dictionary<string, string> Skip { get; set; } = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>Reads the index from the clip folder; an empty index if there is none or it is damaged.</summary>
    /// <param name="folder">The clip folder.</param>
    /// <returns>The index.</returns>
    public static ClipIndex Load(string folder)
    {
        try
        {
            var path = Path.Combine(folder, FileName);
            if (!System.IO.File.Exists(path))
            {
                return new ClipIndex();
            }

            var index = JsonSerializer.Deserialize<ClipIndex>(System.IO.File.ReadAllText(path), JsonOptions) ?? new ClipIndex();
            index.Clips = new Dictionary<string, ClipEntry>(index.Clips ?? new Dictionary<string, ClipEntry>(), StringComparer.OrdinalIgnoreCase);
            index.LastRun ??= new ClipRunInfo();
            index.Skip = new Dictionary<string, string>(index.Skip ?? new Dictionary<string, string>(), StringComparer.OrdinalIgnoreCase);
            return index;
        }
        catch (Exception)
        {
            return new ClipIndex();
        }
    }

    /// <summary>Writes the index to the clip folder (to a temporary file first, so a crash never leaves half a file).</summary>
    /// <param name="folder">The clip folder.</param>
    public void Save(string folder)
    {
        var path = Path.Combine(folder, FileName);
        var temp = path + ".tmp";
        System.IO.File.WriteAllText(temp, JsonSerializer.Serialize(this, JsonOptions));
        System.IO.File.Move(temp, path, true);
    }
}
