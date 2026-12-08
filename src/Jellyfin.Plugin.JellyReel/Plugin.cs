using Jellyfin.Plugin.JellyReel.Configuration;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.JellyReel;

/// <summary>
/// JellyReel: a Netflix-style experience for the official Jellyfin apps.
/// </summary>
public class Plugin : BasePlugin<PluginConfiguration>, IHasWebPages
{
    /// <summary>The plugin's fixed ID. Never change it after the first release.</summary>
    public static readonly Guid PluginId = Guid.Parse("2ecff2c1-7195-4cf3-a1f9-234f2e5bc81b");

    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
    }

    /// <summary>Gets the running plugin instance.</summary>
    public static Plugin? Instance { get; private set; }

    /// <inheritdoc />
    public override string Name => "JellyReel";

    /// <inheritdoc />
    public override Guid Id => PluginId;

    /// <inheritdoc />
    public override string Description =>
        "Netflix-style home banner, wide focus panel, episode lists and TV previews, in Jellyfin colours.";

    /// <summary>Gets the plugin version as text, used to bust browser caches.</summary>
    public static string VersionText =>
        typeof(Plugin).Assembly.GetName().Version?.ToString() ?? "0.0.0.0";

    /// <inheritdoc />
    public IEnumerable<PluginPageInfo> GetPages()
    {
        return new[]
        {
            new PluginPageInfo
            {
                Name = "JellyReel",
                DisplayName = "JellyReel",
                EmbeddedResourcePath = GetType().Namespace + ".Configuration.configPage.html",
                // Shows JellyReel in the Dashboard's left menu under Plugins, like other plugins.
                EnableInMainMenu = true,
                MenuIcon = "movie"
            }
        };
    }
}
