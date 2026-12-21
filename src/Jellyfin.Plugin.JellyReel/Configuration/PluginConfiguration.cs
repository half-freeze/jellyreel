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

    /// <summary>Gets or sets how many titles the home banner slides through (5 to 10).</summary>
    public int BannerSlides { get; set; } = 5;

    // ---- Home genre boxes ----

    /// <summary>Gets or sets a value indicating whether Home shows a row of random genre boxes.</summary>
    public bool GenresEnabled { get; set; } = true;

    /// <summary>Gets or sets how many genre boxes are shown (1 to 10).</summary>
    public int GenreCount { get; set; } = 6;

    /// <summary>Gets or sets a value indicating whether each genre box shows a picture from a random title in that genre.</summary>
    public bool GenreImages { get; set; } = true;

    // ---- Home collection boxes ----

    /// <summary>Gets or sets a value indicating whether Home shows a row of random collection boxes (only when the server has collections).</summary>
    public bool CollectionsEnabled { get; set; } = true;

    /// <summary>Gets or sets how many collection boxes are shown (1 to 10).</summary>
    public int CollectionCount { get; set; } = 6;

    /// <summary>Gets or sets a value indicating whether each collection box shows a picture.</summary>
    public bool CollectionImages { get; set; } = true;

    /// <summary>Gets or sets where the collection row goes: "random" (a random place among Home's rows on each visit) or "top" (under the genre boxes).</summary>
    public string CollectionPosition { get; set; } = "random";

    /// <summary>Gets or sets a value indicating whether the festive row (big cards for an upcoming festival) is shown.</summary>
    public bool FestiveEnabled { get; set; } = true;

    /// <summary>Gets or sets how many big cards the festive row shows (5 to 10).</summary>
    public int FestiveCount { get; set; } = 5;

    /// <summary>Gets or sets the festivals that are switched on, comma-separated ids (see FestiveCalendar).</summary>
    public string FestiveEvents { get; set; } = "newyear,cny,thaipusam,raya,rayahaji,deepavali,christmas";

    /// <summary>
    /// Gets or sets extra things that pick titles for each built-in festival, one line per festival:
    /// "id: Family, Hallmark, snow" (genres, tags, studios or words, comma-separated).
    /// </summary>
    public string FestiveExtra { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets custom events, one per line: Name | from (yyyy-MM-dd or MM-dd) | to | words to match (comma-separated).
    /// </summary>
    public string FestiveCustom { get; set; } = string.Empty;


    // ---- Title pages (phase 3) ----

    /// <summary>Gets or sets a value indicating whether series pages show the episode list with a season picker.</summary>
    public bool EpisodesEnabled { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the separate poster box is hidden on title pages (TV and web).</summary>
    public bool HidePosterOnDetails { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether TV title pages use JellyReel's neat block (logo, details, badges, buttons) instead of Jellyfin's top block.</summary>
    public bool TitleLayoutTv { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether title pages show quality badges (4K, HDR, Dolby Vision, Atmos, 5.1, CC, SDH, AD) read from the file.</summary>
    public bool QualityBadges { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether TV and web title pages show the title's picture full screen behind the page (Netflix style).</summary>
    public bool DetailsBackdrop { get; set; } = true;

    // ---- Wide panel (phase 4) ----

    /// <summary>Gets or sets a value indicating whether focused (TV) or hovered (web) cards open the wide panel.</summary>
    public bool PanelEnabled { get; set; } = true;

    /// <summary>Gets or sets the size of cards in TV rows: "default" (Jellyfin's), "large" (about two rows on screen, like Netflix) or "xlarge".</summary>
    public string TvCardSize { get; set; } = "large";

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

    // ---- Phase 6: preview clips played on the TV ----

    /// <summary>Gets or sets a value indicating whether the TV plays preview clips (needs clips made by the clip maker).</summary>
    public bool PreviewsEnabled { get; set; } = true;

    /// <summary>
    /// Gets or sets a value indicating whether the web client (a browser on a computer) also plays
    /// preview clips: on mouse-over in the wide panel and in the home banner. Off by default.
    /// </summary>
    public bool PreviewWebEnabled { get; set; }

    /// <summary>
    /// Gets or sets a value indicating whether phones play preview clips: only on the page of the
    /// title you opened, in the picture at the top (Netflix-style), never on the home screen. Off by default.
    /// </summary>
    public bool PreviewPhoneEnabled { get; set; }

    /// <summary>Gets or sets a value indicating whether previews play with sound on the TV (name kept from before 0.7.10).</summary>
    public bool PreviewSound { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the TV's wide panel plays the clip (name kept from before 0.7.10).</summary>
    public bool PreviewPanel { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the TV's home banner plays the clip (name kept from before 0.7.10).</summary>
    public bool PreviewBanner { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether previews play with sound on the web.</summary>
    public bool PreviewWebSound { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the web's wide panel plays the clip (mouse resting on a card).</summary>
    public bool PreviewWebPanel { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether the web's home banner plays the clip.</summary>
    public bool PreviewWebBanner { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether previews play with sound on phones (where the phone allows it).</summary>
    public bool PreviewPhoneSound { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether phones play the clip at the top of a title's page.</summary>
    public bool PreviewPhoneDetails { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether phones play the home banner's clip (muted at first, speaker button).</summary>
    public bool PreviewPhoneBanner { get; set; } = true;

    /// <summary>Gets or sets a value indicating whether phones play the clip of the festive row's big card in the middle of the screen (muted at first, speaker button).</summary>
    public bool PreviewPhoneFestive { get; set; } = true;

    /// <summary>Gets or sets how long focus must stay on a card before its clip plays, in milliseconds (counted from the focus).</summary>
    public int PreviewPanelDelayMs { get; set; } = 2500;

    /// <summary>Gets or sets how long after the banner appears its clip plays, in milliseconds.</summary>
    public int PreviewBannerDelayMs { get; set; } = 3000;

    // ---- Phase 5: preview clips, made at the time the user chooses ----

    /// <summary>Gets or sets a value indicating whether JellyReel makes preview clips (at the clip-making time).</summary>
    public bool ClipsEnabled { get; set; }

    /// <summary>Gets or sets the folder the clips are saved in (put it on the big hard disk, not the system disk).</summary>
    public string ClipFolder { get; set; } = string.Empty;

    /// <summary>Gets or sets the libraries clips are made for (comma-separated ids). None ticked = no clips at all.</summary>
    public string ClipLibraryIds { get; set; } = string.Empty;

    /// <summary>Gets or sets folders whose titles never get a clip, one per line (for example /mnt/remote_media).</summary>
    public string ClipExcludedPaths { get; set; } = string.Empty;

    /// <summary>Gets or sets folders whose titles get their clips first, one per line (for example /mnt/movies). Empty = all ticked libraries alike, newest first.</summary>
    public string ClipPriorityPaths { get; set; } = string.Empty;

    /// <summary>
    /// Gets or sets which sound track the clips use: language codes in order of preference,
    /// comma-separated (for example "eng" or "eng,may"). The first language the file has wins;
    /// a file with none of them uses its own default track. Empty = always the file's default track.
    /// </summary>
    public string ClipAudioLanguage { get; set; } = "eng";

    /// <summary>
    /// Gets or sets words that name Jellyfin tasks clip making must never overlap, one per line.
    /// While a scheduled task whose name contains one of them is running (a backup, Intro Skipper,
    /// trickplay…), clip making waits.
    /// </summary>
    public string ClipWaitForTasks { get; set; } = "backup\nintro\ncredit\nsegment\ntrickplay\nchapter\nkeyframe\nscan media library";

    /// <summary>Gets or sets the clip length in seconds (25 to 30).</summary>
    public int ClipSeconds { get; set; } = 28;

    /// <summary>Gets or sets when clip making may start, "HH:mm" in server time (any time of day, for example "02:00" or "12:00"). Empty = use the older hour setting.</summary>
    public string ClipWindowStart { get; set; } = string.Empty;

    /// <summary>Gets or sets when clip making stops, "HH:mm" in server time. Clip making also stops after 4 hours of work per window, however long the window is.</summary>
    public string ClipWindowEnd { get; set; } = string.Empty;

    /// <summary>Gets or sets the hour clips may start being made (0-23, server time). Kept for settings saved by 0.6.0; ClipWindowStart wins when set.</summary>
    public int ClipWindowStartHour { get; set; } = 2;

    /// <summary>Gets or sets the hour clip making stops (0-23, server time).</summary>
    public int ClipWindowEndHour { get; set; } = 6;

    /// <summary>Gets or sets the most space all clips together may use, in GB.</summary>
    public int ClipMaxStorageGb { get; set; } = 20;

    /// <summary>Gets or sets the free space that must stay on the clip disk, in GB. Clip making stops below it.</summary>
    public int ClipMinFreeGb { get; set; } = 50;
}
