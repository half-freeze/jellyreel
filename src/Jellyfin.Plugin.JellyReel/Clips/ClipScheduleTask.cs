using MediaBrowser.Model.Tasks;

namespace Jellyfin.Plugin.JellyReel.Clips;

/// <summary>
/// The scheduled task shown in Dashboard → Scheduled Tasks as "Make preview clips".
/// It checks every 15 minutes but only works inside the clip-making time set in JellyReel's
/// settings (and at most 4 hours per time), so changing the time in the settings is enough; the
/// task's own schedule never needs editing. Outside that time a check ends at once.
/// </summary>
// Renamed from ClipTask in 0.7.0: Jellyfin stores a task's schedule under its class name, so the
// new name makes the 15-minute check replace 0.6.0's saved hourly one.
public class ClipScheduleTask : IScheduledTask
{
    private readonly ClipMaker _maker;

    /// <summary>
    /// Initializes a new instance of the <see cref="ClipScheduleTask"/> class.
    /// </summary>
    /// <param name="maker">The clip maker.</param>
    public ClipScheduleTask(ClipMaker maker)
    {
        _maker = maker;
    }

    /// <inheritdoc />
    public string Name => "Make preview clips";

    /// <inheritdoc />
    public string Key => "JellyReelMakeClips";

    /// <inheritdoc />
    public string Description => "JellyReel: cuts a 25-30 second preview clip for each new movie and series, one at a time at low priority, only inside the clip-making time set in JellyReel's settings and at most 4 hours per time.";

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
            IntervalTicks = TimeSpan.FromMinutes(15).Ticks
        };
    }
}
