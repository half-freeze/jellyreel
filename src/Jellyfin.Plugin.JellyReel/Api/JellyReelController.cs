using System.Net.Mime;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace Jellyfin.Plugin.JellyReel.Api;

/// <summary>
/// Serves JellyReel's script, theme files and public switches to the apps.
/// Everything here is safe to serve without signing in: it holds no user data.
/// </summary>
[ApiController]
[Route("JellyReel")]
public class JellyReelController : ControllerBase
{
    // Only these files can be served; nothing is read from a name the request supplies.
    private static readonly Dictionary<string, (string Resource, string Type)> Files = new(StringComparer.OrdinalIgnoreCase)
    {
        ["client.js"] = ("client.js", "application/javascript"),
        ["theme-base.css"] = ("theme-base.css", "text/css"),
        ["theme-tv.css"] = ("theme-tv.css", "text/css"),
        ["theme-web.css"] = ("theme-web.css", "text/css"),
        ["theme-phone.css"] = ("theme-phone.css", "text/css")
    };

    /// <summary>Gets the JellyReel loader script.</summary>
    /// <returns>The script.</returns>
    [HttpGet("client.js")]
    [AllowAnonymous]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public ActionResult GetClient() => ServeFile("client.js");

    /// <summary>Gets one of the theme style sheets.</summary>
    /// <param name="name">base, tv, web or phone.</param>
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
            debugLogging = c?.DebugLogging ?? false
        });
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
