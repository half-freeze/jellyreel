using System.Reflection;
using System.Text.Json;

namespace Jellyfin.Plugin.JellyReel.Services;

/// <summary>
/// Called by File Transformation each time index.html is served. Adds one small script tag.
/// </summary>
public static class IndexHtmlTransform
{
    private const string Marker = "JellyReel/client.js";

    /// <summary>
    /// Returns index.html with the JellyReel loader added before &lt;/head&gt;.
    /// </summary>
    /// <param name="payload">An object holding a "contents" string (the page as it stands).</param>
    /// <returns>The changed page, or the page unchanged if anything is unexpected.</returns>
    public static string Transform(object payload)
    {
        string contents = ReadContents(payload);
        if (string.IsNullOrEmpty(contents) || contents.Contains(Marker, StringComparison.Ordinal))
        {
            return contents;
        }

        // index.html is served from /web/, so "../JellyReel/..." reaches the plugin's own address,
        // also behind a reverse proxy on a sub-path.
        // Only ever change a real HTML page. The file name pattern also matches Jellyfin's script
        // files whose names contain "index-html"; those never start with "<", so they are returned
        // untouched (adding a tag to a script file blanked pages in 0.4.0).
        string start = contents.TrimStart('\uFEFF', ' ', '\t', '\r', '\n');
        if (!start.StartsWith("<!doctype html", StringComparison.OrdinalIgnoreCase)
            && !start.StartsWith("<html", StringComparison.OrdinalIgnoreCase))
        {
            return contents;
        }

        int head = contents.IndexOf("</head>", StringComparison.OrdinalIgnoreCase);
        if (head < 0)
        {
            return contents;
        }

        string tag = "<script defer src=\"../JellyReel/client.js?v=" + Plugin.VersionText + "\"></script>";
        return contents.Insert(head, tag);
    }

    private static string ReadContents(object? payload)
    {
        switch (payload)
        {
            case null:
                return string.Empty;
            case string s:
                return s;
            case JsonElement element:
                return element.ValueKind == JsonValueKind.Object && element.TryGetProperty("contents", out JsonElement c)
                    ? c.GetString() ?? string.Empty
                    : string.Empty;
        }

        // A plain object with a Contents / contents property.
        PropertyInfo? property = payload.GetType().GetProperty("Contents", BindingFlags.Public | BindingFlags.Instance | BindingFlags.IgnoreCase);
        if (property is not null)
        {
            return property.GetValue(payload)?.ToString() ?? string.Empty;
        }

        // A JSON object of another library (for example Newtonsoft JObject): read it through its text form.
        try
        {
            using JsonDocument doc = JsonDocument.Parse(payload.ToString() ?? "{}");
            return doc.RootElement.TryGetProperty("contents", out JsonElement c2) ? c2.GetString() ?? string.Empty : string.Empty;
        }
        catch (JsonException)
        {
            return string.Empty;
        }
    }
}
