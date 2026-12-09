using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.JellyReel.Clips;

/// <summary>
/// Deletes a title's clip as soon as the title is removed from the library.
/// </summary>
public sealed class ClipCleanup : IHostedService
{
    private readonly ILibraryManager _libraryManager;
    private readonly ClipMaker _maker;
    private readonly ILogger<ClipCleanup> _logger;

    /// <summary>
    /// Initializes a new instance of the <see cref="ClipCleanup"/> class.
    /// </summary>
    /// <param name="libraryManager">Jellyfin's library.</param>
    /// <param name="maker">The clip maker.</param>
    /// <param name="logger">The log.</param>
    public ClipCleanup(ILibraryManager libraryManager, ClipMaker maker, ILogger<ClipCleanup> logger)
    {
        _libraryManager = libraryManager;
        _maker = maker;
        _logger = logger;
    }

    /// <inheritdoc />
    public Task StartAsync(CancellationToken cancellationToken)
    {
        _libraryManager.ItemRemoved += OnItemRemoved;
        return Task.CompletedTask;
    }

    /// <inheritdoc />
    public Task StopAsync(CancellationToken cancellationToken)
    {
        _libraryManager.ItemRemoved -= OnItemRemoved;
        return Task.CompletedTask;
    }

    private void OnItemRemoved(object? sender, ItemChangeEventArgs e)
    {
        try
        {
            if (e.Item != null)
            {
                _maker.OnItemRemoved(e.Item);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "JellyReel clips: could not remove the clip of a deleted title");
        }
    }
}
