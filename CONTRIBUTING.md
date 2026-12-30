# Contributing to JellyReel

Thanks for helping. This guide covers how the project is organised, what to update when you change something, and what not to do.

For a map of every file, see [docs/where-is-what.md](docs/where-is-what.md).

## Where the work happens

- **Main repository:** Gitea, `mhars/jellyreel`. All commits, merges and releases happen there.
- **GitHub, `half-freeze/jellyreel`:** a push mirror of Gitea. It builds the releases and is where people open issues.
- **Never merge or commit directly on GitHub.** The mirror overwrites GitHub with Gitea's copy, so work done only on GitHub is lost.

## First-time setup (once per computer)

1. Clone the repository from Gitea.
2. In the repository folder, run `tools\setup-git.cmd` (Windows). It turns on the automatic release tag and makes `git push` send tags.
3. Set your commit name and email for this repository only (`git config user.name ...`, `git config user.email ...`).

## Making a change

1. Make the change.
2. Test it (see **Testing** below).
3. Go through the **update checklist** below.
4. To release it, add a new entry at the top of `CHANGELOG.md`. Commit, then `git push`.

## Update checklist: what else to change

Before committing, find your kind of change in this table and update everything in its row.

| You changed… | Also update |
| --- | --- |
| **Any feature users can see** | `CHANGELOG.md` (new entry); `README.md` Features table, Status line, the step-by-step **Set up JellyReel** guide, and every other README section that describes it (Settings, Preview clips, Troubleshooting, How it works, Project layout) |
| **A setting** (added, renamed, new default) | `PluginConfiguration.cs`, `configPage.html` (in the right tab; Overview card if it is a main switch), `JellyReelController.cs` `ClientConfig` (if the apps need it), `README.md` Settings table and Set up guide |
| **Installation or requirements** (new required plugin, new Jellyfin version) | `README.md` Requirements and Install sections; `make_manifest.py` `TARGET_ABI`; the `.csproj` package versions |
| **The release workflow or the hook** | `README.md` "For maintainers" section; this file's "Releasing" section |
| **Supported apps or devices** | `README.md` "Which apps get JellyReel" table |
| **A file added, moved or removed** | `docs/where-is-what.md` Files table |
| **How it looks** (theme, banner) | Screenshots in `docs/images/` once tested on a real device; mark untested pictures "MOCKUP" |
| **Something that can go wrong for users** | `README.md` Troubleshooting section |
| **A new phase finished** | `README.md` Status and Roadmap; `CHANGELOG.md` |

If the README describes something that no longer matches the code, the change isn't finished.

## Testing

Test on the devices your change affects, at least one real device each:

- **TV:** LG webOS app (Samsung Tizen if you have one). Check that scrolling feels as smooth as without JellyReel.
- **Web:** a desktop browser.
- **Phone:** the official Jellyfin app.

Also check:

- **Safe mode** on → JellyReel does nothing in any app.
- **Each device switch** off → JellyReel does nothing on that device.
- **`?jellyreel=off`** in a browser → stock Jellyfin for that page.
- No errors starting with `[JellyReel]` in the browser console (turn on **Debug messages** in settings).
- Before installing a new build, a test build runs on GitHub: **Actions → Build and release → Run workflow**.

## What not to do

**Performance (the TV comes first)**

- No blur or glass effects (`backdrop-filter`) on TV.
- No work while the user scrolls fast: wait until focus stays put (300 ms or more).
- No changing card sizes in a way that makes the page re-lay out; use transform and opacity.
- One video element at a time, fully unloaded when focus moves.
- No observers that watch the whole page; wait for the one element you need, with a time limit.
- No libraries or files loaded from outside the Jellyfin server (no CDNs).

**Safety**

- Never stop Jellyfin from starting: server-side code catches its own errors and logs them.
- Never change Jellyfin's files on disk; File Transformation only changes pages in memory.
- File Transformation's `fileNamePattern` must stay exactly `index.html`. File Transformation groups changes by that text and runs only one group per file (an exact name match wins), so any other pattern, even a more precise one, is silently skipped when another plugin already uses `index.html` (0.5.0 and 0.5.1 loaded nothing). The same text also matches Jellyfin's script files whose names contain `index-html`, so see the next rule.
- A transformation only changes a file that is what it expects: index.html must start with `<!DOCTYPE html` or `<html` and contain `</head>`; anything else is returned untouched (adding a tag to a script file blanked every page except Home in 0.4.0).
- Never hide cards by a wide container on title pages (`.detailPagePrimaryContainer .card`): Jellyfin puts collection items, cast and "More like this" there too. Target the exact element (`.detailImageContainer`).
- Never write anything inside a library folder (Jellyfin would scan it as media); the clip folder check refuses it.
- Clip making must not overlap heavy Jellyfin tasks (backups, Intro Skipper, trickplay, scans): keep `ClipWaitForTasks` and `BusyTask()` working.
- Never run ffmpeg without the 3-minute limit, the lowest priority and one clip at a time; never outside the night window from the scheduled task. Playback always comes first.
- Clip serving (`/JellyReel/Clip/...`) is called often: no disk writes or folder write-tests there.
- Media URLs that a `<video>` loads cannot send headers: pass the token as `ApiKey=` (Jellyfin 12 ignores the old `api_key` unless legacy sign-in is on).
- Home rows can sit inside a plugin's wrapper box (Home Screen Sections): find rows at any depth, not only direct children of `.homeSectionsContainer`.
- Jellyfin's `.backgroundContainer` is a fixed layer above anything at `z-index: -1`; a picture placed behind the page needs it transparent, and so does `body` (its box only covers the normal-flow part of the page, so its dark colour hides the top of the picture).
- Count only visible Home rows (`offsetHeight > 0`, not `.hide`, not `#hssLoadingIndicator`), sort them by their CSS `order` (Home Screen Sections orders rows that way, not by page code), and give anything inserted among them a matching `order`.
- Never leave an opaque page background during playback: TVs and the phone apps draw the film behind the page, and Jellyfin marks it with `html.transparentDocument` (and `.backgroundContainer-transparent`). Every JellyReel background rule needs a heavier transparent rule for that state (0.7.4: black screen with sound).
- The TV panel's scroll handler must never drop a panel that is still waiting to open: vertical page scrolls and horizontal row scrolls both fire `scroll` during that wait. Restart the wait (`pending`), don't discard it.
- On TV title pages the poster's space is not only the documented `padding-left: 32.45vw`; `DetailBg.leftAlign()` measures the real page instead. Keep it limited to a few runs per page view.
- Never move or resize Jellyfin's real cards on the TV (no transforms on siblings): Jellyfin scrolls the row at the same time and the result looks like dragging (0.7.5). Overlays only.
- On TV title pages, `DetailBg.leftAlign()` keeps any wide block without cards to 46vw and shrinks oversized headings; its padding fix applies the page margin once (outermost element), never again inside it.
- 0.7.10 is the stable release for Jellyfin 12.4 + the LG webOS app, web and phones (16 Dec 2026; the one before was 0.7.7). Before releasing a change that touches the TV layout, playback or the panel, test it on the LG TV; if a release breaks something, point users back to 0.7.10 (README, Requirements).
- JellyReel has no database. The clip list (`jellyreel-clips.json`) is loaded once into an in-memory dictionary keyed by item id; keep every per-card request (`Clips/Has`) memory-only (no `File.Exists`, no repeated `GetItemById` — use `SeriesOf`). Batch or debounce index writes (`SaveSoon`); never write the index once per item in a loop.
- "Make preview clips" (`ClipsEnabled`) only controls making. Playing depends on `PreviewsEnabled` and a clip folder being set (`clipsEnabled` in ClientConfig means "clips available"). Keep the tab names "1. Make clips" / "2. Play clips" / "3. Clip list". Each device has its own clip settings since 0.7.10 (TV: `PreviewsEnabled`, `PreviewSound`, `PreviewPanel`, `PreviewBanner`; web: `PreviewWebEnabled`, `PreviewWebSound`, `PreviewWebPanel`, `PreviewWebBanner`; phones: `PreviewPhoneEnabled`, `PreviewPhoneSound`, `PreviewPhoneDetails`, `PreviewPhoneBanner`); client code reads them only through `deviceClip()` and `Preview.enabled(owner)`. Web playing is `PreviewWebEnabled` (ClientConfig `previewsWeb`, off by default). Phones play only on title pages (`PhoneClip`, owner 'details') and, since 0.8.0, in the home banner (owner 'banner', always starting muted); and on the festive row's big card (owner 'festive', `PreviewPhoneFestive`, the card in view plays via `IntersectionObserver`, always starting muted; the user asked for this on 21 Dec). Never on ordinary cards (owner 'panel' is refused on phones); `Preview.enabled(owner)` decides per place in the settings page, README and CHANGELOG in step.
- Home banner slides (0.8.0): the banner's clip reports its end through `Preview.schedule(..., hooks)` (`onPlay`, `onEnd`); `Banner.go()` moves to the next slide. Rebuilding a slide must keep focus on the same kind of button (`data-jr-role`). Counts that people choose (banner slides, festive cards) are 5 to 10, clamped on the server (`Math.Clamp`), the settings page and the client.
- Blocks above the Home rows are placed only with `placeAboveRows()`, which keeps the fixed order banner → genres → collections (top), whichever loads first. Add any new block to `ABOVE_ROWS`. Rows at a random place among Jellyfin's rows (collections, festive) use the shared `homeRows()` / `placeAmongRows()` / `keepAmongRows()` / `settledHome()`; add any new random row's class to `RANDOM_ROWS`.
- Page changes (0.8.3): `onViewChange()` runs its handlers once per page change: on `viewshow`, or on `hashchange` if no `viewshow` follows within 350 ms; the same address again within 1.5 s is ignored. Don't add separate `hashchange`/`viewshow` listeners in a module.
- No flash on title pages (0.8.3): `DetailGate` adds `.jr-wait` to the title page on `viewbeforeshow` (only on TV/web, only when the neat TV page or the left-align pass will change it), which makes `.detailPageWrapperContainer` and `.detailLogo` invisible. `TitleInfo` calls `DetailGate.done('ti')` and the left-align pass `DetailGate.done('align')`; a 1.8 s timer lifts it anyway. Any new part that changes the top of a title page must join the gate the same way (or it will flash).
- Performance: Home is shuffled in rounds (`currentRound()`, `newRound()`): a new round when Jellyfin opens, when the address leaves `#/video` (back from watching), and after `ROUND_MS` (15 minutes). Requests Home makes go through `remember(key, fn)` (once per round, per user) and every random choice on Home uses `rng(label)` (the same choices for the whole round), never `Math.random`; single titles go through `getItem()` (shared while in flight, then cached). Don't call `ApiClient.getItem` or a repeated `getItems` directly. Disconnect any `IntersectionObserver` / `MutationObserver` when its row is removed. On the server, anything that scans the library must be cached and run one at a time (see `FestiveService.Get`).
- Performance: in passes over many page parts, read everything first (`getComputedStyle`, `getBoundingClientRect`), then write (see `leftAlign`). Never alternate reads and writes in a loop.
- TV remote keys (0.8.2): the banner (right on the last button = next, left on the first = previous) and the festive row (right / left = next / previous card) listen on `window` in the capture phase and stop the event only when they use it, so Jellyfin's own navigation never sees those presses; up and down are always left to Jellyfin. Don't add mouse-style ‹ › buttons on the TV.
- TV title page audio / subtitles / version (0.8.2, rebuilt in 0.8.3): the choices come from the item's own `MediaSources` (not from Jellyfin's drop-downs, which the LG app can leave empty or refill). Picks are kept per item in `picks` while the app is open. `applyPicks()` writes them into Jellyfin's hidden `.selectSource`, `.selectAudio`, `.selectSubtitles` (adding an `<option>` if missing, `data-jr-added`) right before Play / Resume / replay and whenever Jellyfin redraws them (`MutationObserver` on `.trackSelections`); Jellyfin's `getPlayOptions()` reads those drop-downs. A new version clears the audio and subtitle picks. No track buttons on Series / Season / BoxSet pages. The list (`.jr-ti-menu`) handles up, down, Back (Escape, Backspace, webOS 461, Tizen 10009) itself in the capture phase.
- The festive row has no "hide" button (0.8.0 had one with no way back; 0.8.1 removed it and clears its stored value on start). Its ‹ › buttons scroll one card.
- The festive row (`Festive/FestiveService.cs`) sends item ids only; the apps then fetch them with `ApiClient.getItems(..., { Ids })` as the signed-in person. Never send titles or names from the server. The settings page edits the festival extras (`FestiveExtra`, lines `id: a, b`) and your own events (`FestiveCustom`, lines `Name | from | to | words`) through label lists and an event form (`jrChips`, `jrEvents`); the stored text format must stay the same, because the server reads it. Matching runs at most once a day per settings object (saving the settings makes a new object and a new list). Moving festival dates are in tables up to 2036: add the next years before 2036.
- The neat TV title page (`TitleInfo`) never replaces Jellyfin's buttons: it hides the native block only after its own block is drawn, and its buttons `click()` the hidden native ones. Keep it that way so resume, menus and trailers keep working when Jellyfin changes.
- Every settings tab needs its name in `jrTabNames` (configPage.html) as well as a menu button, or the button opens Overview (caught in 0.8.0 by the settings test "menu … opens its tab").
- Tick boxes with a description: `<div class="checkboxContainer checkboxContainer-withDescription">` and `<div class="fieldDescription checkboxFieldDescription">` inside it (Jellyfin's checkbox container is a flex row; without this the text sits beside the box).
- Before a release that touches the settings page: render every tab in headless Chrome with Jellyfin's emby-* styles and run the settings test (every tick box, field and button loads, saves and comes back), plus the device tests (each tick box changes its feature).
- Never recolour all links (`a { color: ... }`): Jellyfin draws many buttons as links, and their text disappears.
- Never change the plugin ID in `Plugin.cs`.
- Fetch titles through the signed-in user's account (`ApiClient`), so parental limits and hidden libraries are respected.

**Privacy and names**

- No server addresses, API keys, passwords, user names or library names in the code, docs or screenshots. Settings come from the settings page.
- No "Netflix" in names, and no Netflix logos, colours, fonts or artwork. Describe features in plain words.

**Code**

- `client.js` must run on older TV browsers: plain ES2017. No optional chaining (`?.`), no `??`, no modules, no build step.
- Every element JellyReel adds uses the `jr-` class prefix; every theme rule starts with `html[data-jellyreel-theme="on"]` or `html[data-jellyreel="..."]`.
- Each feature has its own on/off setting.

## Releasing

1. Add a new entry at the top of `CHANGELOG.md`:
   ```markdown
   ## 0.2.1 - 2026-12-12

   - What changed, one line each.
   ```
2. Commit. The hook tags the commit `v0.2.1` and prints `JellyReel: tagged v0.2.1`.
3. `git push`. The commit and tag go to Gitea; the mirror passes them to GitHub (or Gitea → Settings → Repository → Mirror Settings → **Synchronize Now**).
4. GitHub Actions builds it and publishes the release with the CHANGELOG notes, the plugin zip and `manifest.json`.

Version numbers: `0.MINOR.PATCH` until 1.0. A new phase or feature raises MINOR (0.2.0 → 0.3.0); fixes raise PATCH (0.2.0 → 0.2.1). Never reuse a version that was already released.

## Reporting problems

Open an issue on GitHub with:

- Jellyfin version and JellyReel version
- App and device (for example "official webOS app, LG 55UA7350PSB, webOS 25")
- A photo or screenshot
- Lines starting with `JellyReel` from **Dashboard → Logs**, and from the browser console if you can

## Licence

By contributing, you agree that your work is published under the GPL-3.0 licence of this project.
