using Jellyfin.Plugin.JellyReel.Clips;
using Jellyfin.Plugin.JellyReel.Festive;
using Jellyfin.Plugin.JellyReel.Services;
using MediaBrowser.Controller;
using MediaBrowser.Controller.Plugins;
using Microsoft.Extensions.DependencyInjection;

namespace Jellyfin.Plugin.JellyReel;

/// <summary>
/// Adds JellyReel's background services to Jellyfin when the server starts.
/// </summary>
public class PluginServiceRegistrator : IPluginServiceRegistrator
{
    /// <inheritdoc />
    public void RegisterServices(IServiceCollection serviceCollection, IServerApplicationHost applicationHost)
    {
        serviceCollection.AddHostedService<FileTransformationRegistrar>();
        serviceCollection.AddSingleton<FestiveService>();
        serviceCollection.AddSingleton<ClipMaker>();
        serviceCollection.AddHostedService<ClipCleanup>();
    }
}
