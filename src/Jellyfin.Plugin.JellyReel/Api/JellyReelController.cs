using System.Net.Mime;
using Jellyfin.Plugin.JellyReel.Clips;
using Jellyfin.Plugin.JellyReel.Festive;
using MediaBrowser.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.JellyReel.Api;

/// <summary>
/// Serves JellyReel's script, theme files and public switches to the apps (no sign-in needed:
/// they hold no user data), the preview clips (signed-in users only) and the clip controls of the
/// settings page (administrators only).
/// </summary>
[ApiController]
[Route("JellyReel")]
public class JellyReelController : ControllerBase
{
    private readonly ClipMaker _clips;
    private readonly FestiveService _festive;

    /// <summary>
    /// Initializes a new instance of the <see cref="JellyReelController"/> class.
    /// </summary>
    /// <param name="clips">The clip maker.</param>
    /// <param name="festive">The festive row.</param>
    public JellyReelController(ClipMaker clips, FestiveService festive)
    {
        _clips = clips;
        _festive = festive;
    }

    /// <summary>
    /// Gets the festival that is on now and the ids of the titles that fit it (best first).
    /// Ids only: the apps ask Jellyfin for the titles as the signed-in person, so each person
    /// only sees titles their own account may see.
    /// </summary>
    /// <returns>{ id, name, itemIds } — id is null when no festival is on.</returns>
    [HttpGet("Festive")]
    [Authorize]
    [Produces(MediaTypeNames.Application.Json)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetFestive()
    {
        var r = _festive.Get();
        return Ok(new { id = r.Id, name = r.Name, itemIds = r.ItemIds });
    }

    // Only these files can be served; nothing is read from a name the request supplies.
    private static readonly Dictionary<string, (string Resource, string Type)> Files = new(StringComparer.OrdinalIgnoreCase)
    {
        ["client.js"] = ("client.js", "application/javascript"),
        ["theme-base.css"] = ("theme-base.css", "text/css"),
        ["theme-tv.css"] = ("theme-tv.css", "text/css"),
        ["theme-web.css"] = ("theme-web.css", "text/css"),
        ["theme-phone.css"] = ("theme-phone.css", "text/css"),
        ["theme-banner.css"] = ("theme-banner.css", "text/css"),
        ["theme-details.css"] = ("theme-details.css", "text/css"),
        ["theme-genres.css"] = ("theme-genres.css", "text/css"),
        ["theme-panel.css"] = ("theme-panel.css", "text/css")
    };

    /// <summary>Gets the JellyReel loader script.</summary>
    /// <returns>The script.</returns>
    [HttpGet("client.js")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetClient() => ServeFile("client.js");

    /// <summary>Gets one of the theme style sheets.</summary>
    /// <param name="name">base, tv, web, phone, banner, genres, details or panel.</param>
    /// <returns>The style sheet.</returns>
    [HttpGet("theme/{name}.css")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult GetTheme([FromRoute] string name) => ServeFile("theme-" + name + ".css");

    /// <summary>Gets the switches the apps need. No user data.</summary>
    /// <returns>The public settings.</returns>
    [HttpGet("ClientConfig")]
    [AllowAnonymous]
    [Produces(MediaTypeNames.Application.Json)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetClientConfig()
    {
        var c = Plugin.Instance?.Configuration;
        Response.Headers.CacheControl = "no-cache";
        return Ok(new
        {
            version = Plugin.VersionText,
            enabled = c?.Enabled ?? false,
            safeMode = c?.SafeMode ?? true,
            themeEnabled = c?.ThemeEnabled ?? false,
            tvEnabled = c?.TvEnabled ?? false,
            webEnabled = c?.WebEnabled ?? false,
            phoneEnabled = c?.PhoneEnabled ?? false,
            accentColor = c?.AccentColor ?? "#00A4DC",
            accentColor2 = c?.AccentColor2 ?? "#AA5CC3",
            cardGapPx = c?.CardGapPx ?? 8,
            debugLogging = c?.DebugLogging ?? false,
            bannerEnabled = c?.BannerEnabled ?? false,
            bannerLibraryIds = c?.BannerLibraryIds ?? string.Empty,
            bannerUnwatchedOnly = c?.BannerUnwatchedOnly ?? false,
            bannerRotateSeconds = c?.BannerRotateSeconds ?? 0,
            bannerSlides = Math.Clamp(c?.BannerSlides ?? 5, 5, 10),
            festiveEnabled = c?.FestiveEnabled ?? false,
            festiveCount = Math.Clamp(c?.FestiveCount ?? 5, 5, 10),
            titleLayoutTv = c?.TitleLayoutTv ?? true,
            qualityBadges = c?.QualityBadges ?? true,
            previewPhoneBanner = c?.PreviewPhoneBanner ?? true,
            previewPhoneFestive = c?.PreviewPhoneFestive ?? true,
            genresEnabled = c?.GenresEnabled ?? false,
            genreCount = c?.GenreCount ?? 6,
            genreImages = c?.GenreImages ?? true,
            collectionsEnabled = c?.CollectionsEnabled ?? false,
            collectionCount = c?.CollectionCount ?? 6,
            collectionImages = c?.CollectionImages ?? true,
            collectionPosition = c?.CollectionPosition ?? "random",
            episodesEnabled = c?.EpisodesEnabled ?? false,
            hidePosterOnDetails = c?.HidePosterOnDetails ?? false,
            detailsBackdrop = c?.DetailsBackdrop ?? false,
            panelEnabled = c?.PanelEnabled ?? false,
            panelRatio = c?.PanelRatio ?? "1.8",
            panelFocusDelayMs = c?.PanelFocusDelayMs ?? 300,
            panelHoverDelayMs = c?.PanelHoverDelayMs ?? 500,
            panelShowSynopsis = c?.PanelShowSynopsis ?? true,
            hideCardTitlesTv = c?.HideCardTitlesTv ?? false,
            tvCardSize = c?.TvCardSize ?? "default",
            // Clips can be played as soon as a clip folder is set; "Make preview clips" only
            // controls making new ones (0.7.8: switching it off used to stop the TV playing too).
            clipsEnabled = (c?.Enabled ?? false) && !string.IsNullOrWhiteSpace(c?.ClipFolder),
            previewsEnabled = c?.PreviewsEnabled ?? false,
            previewsWeb = c?.PreviewWebEnabled ?? false,
            previewsPhone = c?.PreviewPhoneEnabled ?? false,
            previewSound = c?.PreviewSound ?? true,
            previewPanel = c?.PreviewPanel ?? true,
            previewBanner = c?.PreviewBanner ?? true,
            previewWebSound = c?.PreviewWebSound ?? true,
            previewWebPanel = c?.PreviewWebPanel ?? true,
            previewWebBanner = c?.PreviewWebBanner ?? true,
            previewPhoneSound = c?.PreviewPhoneSound ?? true,
            previewPhoneDetails = c?.PreviewPhoneDetails ?? true,
            previewPanelDelayMs = c?.PreviewPanelDelayMs ?? 2500,
            previewBannerDelayMs = c?.PreviewBannerDelayMs ?? 3000
        });
    }

    // ---------------------------------------------------------------- preview clips

    /// <summary>Gets a title's preview clip (a movie, series, season or episode id).</summary>
    /// <param name="itemId">The item id.</param>
    /// <returns>The clip, with range support so the TV can stream it.</returns>
    [HttpGet("Clip/{itemId}")]
    [Authorize]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public ActionResult GetClip([FromRoute] Guid itemId)
    {
        var path = _clips.GetClipPath(itemId);
        if (path is null)
        {
            return NotFound();
        }

        Response.Headers.CacheControl = "private, max-age=3600";
        return PhysicalFile(path, "video/mp4", true);
    }

    /// <summary>Lists which of the given titles have a preview clip.</summary>
    /// <param name="ids">Comma-separated item ids.</param>
    /// <returns>The ids that have a clip.</returns>
    [HttpGet("Clips/Has")]
    [Authorize]
    [Produces(MediaTypeNames.Application.Json)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetClipsHas([FromQuery] string? ids)
    {
        var list = (ids ?? string.Empty)
            .Split(',', StringSplitOptions.RemoveEmptyEntries)
            .Take(100)
            .Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty)
            .Where(g => g != Guid.Empty);
        return Ok(_clips.WhichHaveClips(list));
    }

    /// <summary>Gets the clip storage summary for the settings page.</summary>
    /// <returns>The summary.</returns>
    [HttpGet("Clips/Status")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [Produces(MediaTypeNames.Application.Json)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetClipStatus()
    {
        Response.Headers.CacheControl = "no-cache";
        return Ok(_clips.GetStatus());
    }

    /// <summary>Deletes all clips, or one library's clips.</summary>
    /// <param name="libraryId">Optional library id.</param>
    /// <returns>How many clips were deleted.</returns>
    [HttpPost("Clips/Delete")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult DeleteClips([FromQuery] string? libraryId)
    {
        if (_clips.IsRunning)
        {
            return Ok(new { message = "Clip making is running; try again when it has finished." });
        }

        var n = _clips.Delete(string.IsNullOrWhiteSpace(libraryId) ? null : libraryId);
        return Ok(new { message = n + " clips deleted." });
    }

    /// <summary>Checks the index against the folder and the library.</summary>
    /// <returns>A short report.</returns>
    [HttpPost("Clips/RebuildIndex")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult RebuildClipIndex() => Ok(new { message = _clips.RebuildIndex() });

    /// <summary>Lists clips for the settings page (search and paging).</summary>
    /// <param name="search">Part of a title's name.</param>
    /// <param name="status">all, ok, failed, kept or skipped.</param>
    /// <param name="start">First row.</param>
    /// <param name="limit">Rows per page (max 200).</param>
    /// <param name="sort">new (default), old, az, za, big, small or library.</param>
    /// <returns>The page.</returns>
    [HttpGet("Clips/List")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [Produces(MediaTypeNames.Application.Json)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult ListClips([FromQuery] string? search, [FromQuery] string? status, [FromQuery] int start = 0, [FromQuery] int limit = 50, [FromQuery] string? sort = null)
    {
        Response.Headers.CacheControl = "no-cache";
        return Ok(_clips.List(search, status, start, limit, sort));
    }

    /// <summary>Deletes one title's clip.</summary>
    /// <param name="itemId">The title's id.</param>
    /// <param name="neverAgain">Never make a clip for it again.</param>
    /// <returns>A short message.</returns>
    [HttpPost("Clips/Item/{itemId}/Delete")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult DeleteOneClip([FromRoute] string itemId, [FromQuery] bool neverAgain = false)
        => Ok(new { message = _clips.DeleteOne(itemId, neverAgain) });

    /// <summary>Keeps (or stops keeping) one clip.</summary>
    /// <param name="itemId">The title's id.</param>
    /// <param name="keep">Keep it.</param>
    /// <returns>A short message.</returns>
    [HttpPost("Clips/Item/{itemId}/Keep")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult KeepClip([FromRoute] string itemId, [FromQuery] bool keep = true)
        => Ok(new { message = _clips.SetKeep(itemId, keep) });

    /// <summary>Takes a title off the skip list.</summary>
    /// <param name="itemId">The title's id.</param>
    /// <returns>A short message.</returns>
    [HttpPost("Clips/Item/{itemId}/Unskip")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult UnskipClip([FromRoute] string itemId)
        => Ok(new { message = _clips.Unskip(itemId) });

    /// <summary>Makes one clip now, outside the clip-making time, to test the settings.</summary>
    /// <returns>A short message; the result shows in the summary when it is done.</returns>
    [HttpPost("Clips/MakeTest")]
    [Authorize(Policy = Policies.RequiresElevation)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult MakeTestClip()
    {
        if (_clips.IsRunning)
        {
            return Ok(new { message = "Clip making is already running." });
        }

        _ = Task.Run(() => _clips.RunAsync(false, 1, null, CancellationToken.None));
        return Ok(new { message = "Making one test clip now. It takes up to 3 minutes; the summary updates when it is done." });
    }

    private ActionResult ServeFile(string fileName)
    {
        if (!Files.TryGetValue(fileName, out var file))
        {
            return NotFound();
        }

        var stream = typeof(Plugin).Assembly.GetManifestResourceStream(typeof(Plugin).Namespace + ".Web." + file.Resource);
        if (stream is null)
        {
            return NotFound();
        }

        // Files change only with a new plugin version, and the script asks for them with ?v=<version>.
        Response.Headers.CacheControl = "public, max-age=86400";
        return File(stream, file.Type + "; charset=utf-8");
    }
}
