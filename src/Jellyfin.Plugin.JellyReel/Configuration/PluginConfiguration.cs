using MediaBrowser.Model.Plugins;

namespace Jellyfin.Plugin.JellyReel.Configuration;

/// <summary>
/// Settings shown on Dashboard → Plugins → JellyReel.
/// Phase 1 holds the general switches and the theme; later phases add their own groups.
/// </summary>
public class PluginConfiguration : BasePluginConfiguration
{
    /// <summary>Gets or sets a value indicating whether JellyReel runs at all.</summary>
    public bool Enabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether safe mode is on: installed, but does nothing in any app.</summary>
    public bool SafeMode { get; set; }

    /// <summary>Gets or sets a value indicating whether the JellyReel theme is applied.</summary>
    public bool ThemeEnabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether JellyReel runs on TV apps (LG webOS, Samsung Tizen).</summary>
    public bool TvEnabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether JellyReel runs in web browsers and Jellyfin Media Player.</summary>
    public bool WebEnabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether JellyReel runs in the phone apps.</summary>
    public bool PhoneEnabled { get; set; } = true;

    /// <summary>Gets or sets the main accent colour (Jellyfin blue by default).</summary>
    public string AccentColor { get; set; } = "#00A4DC";

    /// <summary>Gets or sets the second accent colour (Jellyfin purple by default).</summary>
    public string AccentColor2 { get; set; } = "#AA5CC3";

    /// <summary>Gets or sets the gap between cards in pixels on the TV.</summary>
    public int CardGapPx { get; set; } = 8;

    /// <summary>Gets or sets a value indicating whether the browser console shows JellyReel messages.</summary>
    public bool DebugLogging { get; set; }
}
