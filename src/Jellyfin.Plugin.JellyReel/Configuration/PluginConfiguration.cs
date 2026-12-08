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

    // ---- Home banner (phase 2) ----

    /// <summary>Gets or sets a value indicating whether Home shows the banner with a random title.</summary>
    public bool BannerEnabled { get; set; } = true;

    /// <summary>Gets or sets the library IDs the banner picks from, comma separated. Empty = all movie and show libraries.</summary>
    public string BannerLibraryIds { get; set; } = string.Empty;

    /// <summary>Gets or sets a value indicating whether the banner only picks titles the user has not watched.</summary>
    public bool BannerUnwatchedOnly { get; set; }

    /// <summary>Gets or sets how often the banner changes title, in seconds. 0 = one title per visit.</summary>
    public int BannerRotateSeconds { get; set; }

    // ---- Title pages (phase 3) ----

    /// <summary>Gets or sets a value indicating whether series pages show the episode list with a season picker.</summary>
    public bool EpisodesEnabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the separate poster box is hidden on title pages (TV and web).</summary>
    public bool HidePosterOnDetails { get; set; } = true;

    // ---- Wide panel (phase 4) ----

    /// <summary>Gets or sets a value indicating whether focused (TV) or hovered (web) cards open the wide panel.</summary>
    public bool PanelEnabled { get; set; } = true;

    /// <summary>Gets or sets the panel's width-to-height ratio as text: "1.8" (Netflix size), "2.33" (21:9) or "1.78" (16:9).</summary>
    public string PanelRatio { get; set; } = "1.8";

    /// <summary>Gets or sets how long focus must stay on a TV card before the panel opens, in milliseconds.</summary>
    public int PanelFocusDelayMs { get; set; } = 300;

    /// <summary>Gets or sets how long the mouse must rest on a card before the web panel opens, in milliseconds.</summary>
    public int PanelHoverDelayMs { get; set; } = 500;

    /// <summary>Gets or sets a value indicating whether the panel shows the synopsis.</summary>
    public bool PanelShowSynopsis { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether titles under cards are hidden on TV rows (the panel shows them).</summary>
    public bool HideCardTitlesTv { get; set; } = true;
}
