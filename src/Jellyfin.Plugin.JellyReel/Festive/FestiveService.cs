using System.Globalization;
using System.Text.RegularExpressions;
using Jellyfin.Data.Enums;
using Jellyfin.Plugin.JellyReel.Configuration;
using MediaBrowser.Controller.Entities;
using MediaBrowser.Controller.Library;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.JellyReel.Festive;

/// <summary>
/// The festive row (0.8.0): knows when each festival is, and which titles fit it.
/// A festival shows from 3 weeks before its day until 3 days after. Titles are matched once a
/// day (or when the settings change) and kept in memory: no database, nothing written to disk.
/// The list holds item ids only; each app then asks Jellyfin for those titles as the signed-in
/// person, so nobody ever sees a title their account may not see.
/// </summary>
public sealed class FestiveService
{
    /// <summary>The tag that puts a title in a festival by hand: jellyreel-festive-&lt;id&gt;.</summary>
    public const string TagPrefix = "jellyreel-festive-";

    private const int DaysBefore = 21;
    private const int DaysAfter = 3;
    private const int MaxIds = 60;

    private readonly ILibraryManager _libraryManager;
    private readonly ILogger<FestiveService> _logger;
    private readonly object _gate = new();
    private readonly object _build = new();
    private string? _cacheKey;
    private PluginConfiguration? _cacheConfig;
    private FestiveResult? _cache;

    /// <summary>
    /// Initializes a new instance of the <see cref="FestiveService"/> class.
    /// </summary>
    /// <param name="libraryManager">The library manager.</param>
    /// <param name="logger">The logger.</param>
    public FestiveService(ILibraryManager libraryManager, ILogger<FestiveService> logger)
    {
        _libraryManager = libraryManager;
        _logger = logger;
    }

    /// <summary>One festival: its id, name, the words that match it and its days.</summary>
    public sealed class Festival
    {
        /// <summary>Gets or sets the id (also used in the tag).</summary>
        public string Id { get; set; } = string.Empty;

        /// <summary>Gets or sets the row title.</summary>
        public string Name { get; set; } = string.Empty;

        /// <summary>Gets or sets the words matched in the name, synopsis, genres and tags.</summary>
        public string[] Words { get; set; } = Array.Empty<string>();

        /// <summary>Gets or sets what the admin added for this festival (genres, tags, studios or words).</summary>
        public string[] Extra { get; set; } = Array.Empty<string>();

        /// <summary>Gets or sets genres that also count (weaker than a word match).</summary>
        public string[] Genres { get; set; } = Array.Empty<string>();

        /// <summary>Gets or sets the festival days (built-in) — the window is worked out around them.</summary>
        public List<DateTime> Days { get; set; } = new();

        /// <summary>Gets or sets a custom window start (custom events only).</summary>
        public DateTime? From { get; set; }

        /// <summary>Gets or sets a custom window end (custom events only).</summary>
        public DateTime? To { get; set; }
    }

    /// <summary>What the apps get.</summary>
    public sealed class FestiveResult
    {
        /// <summary>Gets or sets the festival id, or null when no festival is on.</summary>
        public string? Id { get; set; }

        /// <summary>Gets or sets the row title.</summary>
        public string? Name { get; set; }

        /// <summary>Gets or sets the matching titles, best first (ids, "N" format).</summary>
        public List<string> ItemIds { get; set; } = new();
    }

    private static DateTime D(int y, int m, int d) => new(y, m, d, 0, 0, 0, DateTimeKind.Unspecified);

    // Moving dates, 2026-2036. Islamic dates are the usual Malaysian ones and may move by a day
    // when the moon is sighted; a day either way does not matter for a 3-week row. Admins can
    // add their own dates as custom events.
    private static readonly int[][] CnyDates =
    {
        new[] { 2026, 2, 17 }, new[] { 2027, 2, 6 }, new[] { 2028, 1, 26 }, new[] { 2029, 2, 13 }, new[] { 2030, 2, 3 },
        new[] { 2031, 1, 23 }, new[] { 2032, 2, 11 }, new[] { 2033, 1, 31 }, new[] { 2034, 2, 19 }, new[] { 2035, 2, 8 }, new[] { 2036, 1, 28 }
    };

    private static readonly int[][] ThaipusamDates =
    {
        new[] { 2026, 2, 1 }, new[] { 2027, 1, 22 }, new[] { 2028, 2, 9 }, new[] { 2029, 1, 30 }, new[] { 2030, 1, 20 },
        new[] { 2031, 2, 6 }, new[] { 2032, 1, 27 }, new[] { 2033, 2, 13 }, new[] { 2034, 2, 2 }, new[] { 2035, 1, 24 }, new[] { 2036, 2, 10 }
    };

    private static readonly int[][] RayaDates =
    {
        new[] { 2026, 3, 21 }, new[] { 2027, 3, 10 }, new[] { 2028, 2, 27 }, new[] { 2029, 2, 15 }, new[] { 2030, 2, 5 },
        new[] { 2031, 1, 25 }, new[] { 2032, 1, 15 }, new[] { 2033, 1, 3 }, new[] { 2033, 12, 23 }, new[] { 2034, 12, 12 },
        new[] { 2035, 12, 2 }, new[] { 2036, 11, 20 }
    };

    private static readonly int[][] RayaHajiDates =
    {
        new[] { 2026, 5, 27 }, new[] { 2027, 5, 17 }, new[] { 2028, 5, 5 }, new[] { 2029, 4, 24 }, new[] { 2030, 4, 13 },
        new[] { 2031, 4, 2 }, new[] { 2032, 3, 22 }, new[] { 2033, 3, 11 }, new[] { 2034, 3, 1 }, new[] { 2035, 2, 18 }, new[] { 2036, 2, 7 }
    };

    private static readonly int[][] DeepavaliDates =
    {
        new[] { 2026, 11, 8 }, new[] { 2027, 10, 29 }, new[] { 2028, 10, 17 }, new[] { 2029, 11, 5 }, new[] { 2030, 10, 26 },
        new[] { 2031, 11, 14 }, new[] { 2032, 11, 2 }, new[] { 2033, 10, 22 }, new[] { 2034, 11, 10 }, new[] { 2035, 10, 30 }, new[] { 2036, 10, 18 }
    };

    private static List<DateTime> Table(int[][] t) => t.Select(x => D(x[0], x[1], x[2])).ToList();

    private static List<DateTime> Yearly(int month, int day)
    {
        var list = new List<DateTime>();
        for (var y = 2025; y <= 2037; y++)
        {
            list.Add(D(y, month, day));
        }

        return list;
    }

    /// <summary>Gets the built-in festivals.</summary>
    /// <returns>The festivals.</returns>
    public static List<Festival> BuiltIn() => new()
    {
        new Festival { Id = "christmas", Name = "Christmas", Days = Yearly(12, 25), Genres = new[] { "Christmas", "Holiday" }, Words = new[] { "christmas", "xmas", "santa", "krismas", "grinch", "圣诞", "聖誕" } },
        new Festival { Id = "newyear", Name = "New Year", Days = Yearly(1, 1), Words = new[] { "new year", "new year's eve", "tahun baru", "元旦", "跨年" } },
        new Festival { Id = "cny", Name = "Chinese New Year", Days = Table(CnyDates), Words = new[] { "chinese new year", "lunar new year", "tahun baru cina", "imlek", "spring festival", "春节", "春節", "过年", "過年", "贺岁", "賀歲", "新年" } },
        new Festival { Id = "thaipusam", Name = "Thaipusam", Days = Table(ThaipusamDates), Words = new[] { "thaipusam", "murugan", "kavadi", "தைப்பூசம்" } },
        new Festival { Id = "raya", Name = "Ramadan and Hari Raya", Days = Table(RayaDates), Words = new[] { "hari raya", "aidilfitri", "eid al-fitr", "eid", "lebaran", "ramadan", "ramadhan", "puasa", "ketupat", "开斋节", "開齋節" } },
        new Festival { Id = "rayahaji", Name = "Hari Raya Haji", Days = Table(RayaHajiDates), Words = new[] { "hari raya haji", "aidiladha", "eid al-adha", "korban", "qurban", "hajj", "haji", "哈芝节", "哈芝節" } },
        new Festival { Id = "deepavali", Name = "Deepavali", Days = Table(DeepavaliDates), Words = new[] { "deepavali", "diwali", "festival of lights", "தீபாவளி", "दिवाली", "屠妖节", "屠妖節" } },
        new Festival { Id = "halloween", Name = "Halloween", Days = Yearly(10, 31), Genres = new[] { "Horror" }, Words = new[] { "halloween", "trick or treat", "jack-o'-lantern", "万圣节", "萬聖節" } },
        new Festival { Id = "valentine", Name = "Valentine's Day", Days = Yearly(2, 14), Genres = new[] { "Romance" }, Words = new[] { "valentine", "kekasih", "情人节", "情人節" } }
    };

    /// <summary>
    /// Reads the custom events: one per line, "Name | from | to | words". Dates are yyyy-MM-dd,
    /// or MM-dd for every year. Words are comma-separated (optional: the name is always a word).
    /// </summary>
    /// <param name="text">The setting.</param>
    /// <param name="today">Today (for MM-dd dates).</param>
    /// <returns>The custom events that could be read.</returns>
    public static List<Festival> Custom(string? text, DateTime today)
    {
        var list = new List<Festival>();
        foreach (var raw in (text ?? string.Empty).Split('\n'))
        {
            var parts = raw.Split('|').Select(p => p.Trim()).ToArray();
            if (parts.Length < 3 || parts[0].Length == 0)
            {
                continue;
            }

            if (!TryDay(parts[1], today.Year, out var from) || !TryDay(parts[2], today.Year, out var to))
            {
                continue;
            }

            // An every-year window that runs over New Year (12-20 to 01-05).
            if (to < from && parts[2].Length == 5)
            {
                if (today <= to)
                {
                    from = from.AddYears(-1);
                }
                else
                {
                    to = to.AddYears(1);
                }
            }

            var words = new List<string> { parts[0] };
            if (parts.Length > 3)
            {
                words.AddRange(parts[3].Split(',').Select(w => w.Trim()).Where(w => w.Length > 0));
            }

            list.Add(new Festival { Id = Slug(parts[0]), Name = parts[0], From = from, To = to, Words = words.ToArray() });
        }

        return list;
    }

    private static bool TryDay(string s, int year, out DateTime day)
    {
        if (DateTime.TryParseExact(s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day))
        {
            return true;
        }

        if (DateTime.TryParseExact(year.ToString(CultureInfo.InvariantCulture) + "-" + s, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day))
        {
            return true;
        }

        day = default;
        return false;
    }

    /// <summary>Makes a tag-friendly id: "Merdeka Day" -> "merdeka-day".</summary>
    /// <param name="name">The name.</param>
    /// <returns>The id.</returns>
    public static string Slug(string name)
    {
        var s = Regex.Replace(name.ToLowerInvariant(), "[^\\p{L}\\p{N}]+", "-").Trim('-');
        return s.Length == 0 ? "custom" : s;
    }

    /// <summary>Reads "id: a, b, c" lines into id -> entries.</summary>
    /// <param name="text">The FestiveExtra setting.</param>
    /// <returns>The extras per festival id.</returns>
    public static Dictionary<string, string[]> Extras(string? text)
    {
        var map = new Dictionary<string, string[]>(StringComparer.OrdinalIgnoreCase);
        foreach (var raw in (text ?? string.Empty).Split('\n'))
        {
            var i = raw.IndexOf(':', StringComparison.Ordinal);
            if (i <= 0)
            {
                continue;
            }

            var id = raw.Substring(0, i).Trim();
            var list = raw.Substring(i + 1).Split(',').Select(x => x.Trim()).Where(x => x.Length > 0).ToArray();
            if (id.Length > 0 && list.Length > 0)
            {
                map[id] = list;
            }
        }

        return map;
    }

    /// <summary>
    /// Picks the festival that is on today: custom events first, then the built-in festival whose
    /// day is closest (so Christmas wins until the 25th, then New Year).
    /// </summary>
    /// <param name="c">The settings.</param>
    /// <param name="today">Today.</param>
    /// <returns>The festival, or null.</returns>
    public static Festival? Current(PluginConfiguration c, DateTime today)
    {
        today = today.Date;
        var custom = Custom(c.FestiveCustom, today).FirstOrDefault(f => f.From <= today && today <= f.To);
        if (custom != null)
        {
            return custom;
        }

        var on = new HashSet<string>((c.FestiveEvents ?? string.Empty).Split(',').Select(x => x.Trim()), StringComparer.OrdinalIgnoreCase);
        var extras = Extras(c.FestiveExtra);
        Festival? best = null;
        var bestScore = double.MaxValue;
        foreach (var f in BuiltIn().Where(f => on.Contains(f.Id)))
        {
            if (extras.TryGetValue(f.Id, out var more))
            {
                f.Extra = more;
            }

            foreach (var day in f.Days)
            {
                var diff = (day - today).TotalDays; // >0: coming up, <0: just passed
                if (diff > DaysBefore || diff < -DaysAfter)
                {
                    continue;
                }

                var score = diff >= 0 ? diff : 0.5 - diff; // a coming festival beats one just gone
                if (score < bestScore)
                {
                    bestScore = score;
                    best = f;
                }
            }
        }

        return best;
    }

    /// <summary>Gets today's festival and its titles (worked out at most once a day).</summary>
    /// <returns>The result.</returns>
    public FestiveResult Get()
    {
        var c = Plugin.Instance?.Configuration;
        if (c == null || !c.FestiveEnabled)
        {
            return new FestiveResult();
        }

        var today = DateTime.Now.Date;
        var key = string.Join("|", today.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), c.FestiveEvents, c.FestiveCustom, c.FestiveExtra);
        var hit = Cached(key, c);
        if (hit != null)
        {
            return hit;
        }

        // 0.8.3: only one library scan at a time. Apps that ask while it runs (several TVs and
        // phones opening Home at once) wait for it and get its answer, instead of each starting
        // their own scan.
        lock (_build)
        {
            hit = Cached(key, c);
            if (hit != null)
            {
                return hit;
            }

            return Build(key, c, today);
        }
    }

    private FestiveResult? Cached(string key, PluginConfiguration c)
    {
        lock (_gate)
        {
            // Saving the settings gives Jellyfin a new settings object: work the list out again
            // (so a tag added today counts after pressing Save).
            if (_cache != null && _cacheKey == key && ReferenceEquals(_cacheConfig, c))
            {
                return _cache;
            }
        }

        return null;
    }

    private FestiveResult Build(string key, PluginConfiguration c, DateTime today)
    {
        var result = new FestiveResult();
        var f = Current(c, today);
        if (f != null)
        {
            result.Id = f.Id;
            result.Name = f.Name;
            try
            {
                result.ItemIds = Match(f);
            }
            catch (Exception e)
            {
                _logger.LogWarning(e, "JellyReel: could not match titles for {Festival}", f.Name);
            }
        }

        lock (_gate)
        {
            _cache = result;
            _cacheKey = key;
            _cacheConfig = c;
        }

        return result;
    }

    /// <summary>Forgets the cached list (settings saved, library changed).</summary>
    public void Reset()
    {
        lock (_gate)
        {
            _cache = null;
            _cacheKey = null;
            _cacheConfig = null;
        }
    }

    /// <summary>Gets the ids of the titles that fit the festival that is on now (for the clip maker).</summary>
    /// <returns>Ids of upcoming festive titles.</returns>
    public HashSet<Guid> CurrentIds()
    {
        var r = Get();
        return new HashSet<Guid>(r.ItemIds.Select(x => Guid.TryParse(x, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty));
    }

    private List<string> Match(Festival f)
    {
        var titles = _libraryManager.GetItemList(new InternalItemsQuery
        {
            IncludeItemTypes = new[] { BaseItemKind.Movie, BaseItemKind.Series },
            Recursive = true,
            IsVirtualItem = false
        });

        var tag = TagPrefix + f.Id;
        var patterns = f.Words.Select(WordPattern).ToList();
        var extraPatterns = f.Extra.Select(WordPattern).ToList();
        var rnd = new Random(DateTime.Now.DayOfYear);
        var scored = new List<(BaseItem Item, int Score, int Shuffle)>();
        foreach (var t in titles)
        {
            var score = Score(t, f, tag, patterns, extraPatterns);
            if (score > 0)
            {
                scored.Add((t, score, rnd.Next()));
            }
        }

        return scored
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Shuffle)
            .Take(MaxIds)
            .Select(x => x.Item.Id.ToString("N", CultureInfo.InvariantCulture))
            .ToList();
    }

    /// <summary>
    /// 4 = tagged by hand (jellyreel-festive-id); 3 = a festival word, or something the admin added,
    /// in the name, tags, genres or studios; 2 = in the synopsis; 1 = the festival's own genre
    /// (Horror for Halloween, Romance for Valentine's); 0 = no match.
    /// </summary>
    internal static int Score(BaseItem t, Festival f, string tag, List<Regex> patterns, List<Regex> extraPatterns)
    {
        var tags = t.Tags ?? Array.Empty<string>();
        var genres = t.Genres ?? Array.Empty<string>();
        var studios = t.Studios ?? Array.Empty<string>();
        if (tags.Any(x => string.Equals(x, tag, StringComparison.OrdinalIgnoreCase)))
        {
            return 4;
        }

        var all = patterns.Concat(extraPatterns).ToList();
        var strong = string.Join(" \n ", new[] { t.Name ?? string.Empty, t.OriginalTitle ?? string.Empty }.Concat(tags).Concat(genres).Concat(studios));
        if (all.Any(p => p.IsMatch(strong)))
        {
            return 3;
        }

        if (!string.IsNullOrEmpty(t.Overview) && all.Any(p => p.IsMatch(t.Overview)))
        {
            return 2;
        }

        if (f.Genres.Length > 0 && genres.Any(g => f.Genres.Contains(g, StringComparer.OrdinalIgnoreCase)))
        {
            return 1;
        }

        return 0;
    }

    /// <summary>Whole words for Latin letters ("eid" does not match "seider"); plain text for others.</summary>
    internal static Regex WordPattern(string word)
    {
        var w = Regex.Escape(word.Trim());
        var latin = Regex.IsMatch(word, "^[\\p{IsBasicLatin}\\p{IsLatin-1Supplement}]+$");
        return new Regex(latin ? "(?<![\\p{L}\\p{N}])" + w + "(?![\\p{L}\\p{N}])" : w, RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
    }
}
