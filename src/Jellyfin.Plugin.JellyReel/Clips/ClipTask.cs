using MediaBrowser.Model.Tasks;

namespace Jellyfin.Plugin.JellyReel.Clips;

/// <summary>
/// The scheduled task shown in Dashboard → Scheduled Tasks as "Make preview clips".
/// It runs every hour, but only works inside the night window set in JellyReel's settings,
/// so changing the window in the settings is enough; the task's own schedule never needs editing.
/// </summary>
public class ClipTask : IScheduledTask
{
    private readonly ClipMaker _maker;

    /// <summary>
    /// Initializes a new instance of the <see cref="ClipTask"/> class.
    /// </summary>
    /// <param name="maker">The clip maker.</param>
    public ClipTask(ClipMaker maker)
    {
        _maker = maker;
    }

    /// <inheritdoc />
    public string Name => "Make preview clips";

    /// <inheritdoc />
    public string Key => "JellyReelMakeClips";

    /// <inheritdoc />
    public string Description => "JellyReel: cuts a 25-30 second preview clip for each new movie and series, one at a time at low priority, only inside the night window set in JellyReel's settings.";

    /// <inheritdoc />
    public string Category => "JellyReel";

    /// <inheritdoc />
    public Task ExecuteAsync(IProgress<double> progress, CancellationToken cancellationToken)
        => _maker.RunAsync(true, 0, progress, cancellationToken);

    /// <inheritdoc />
    public IEnumerable<TaskTriggerInfo> GetDefaultTriggers()
    {
        yield return new TaskTriggerInfo
        {
            Type = TaskTriggerInfoType.IntervalTrigger,
            IntervalTicks = TimeSpan.FromHours(1).Ticks
        };
    }
}
