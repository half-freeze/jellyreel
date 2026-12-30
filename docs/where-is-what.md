# Where is what

A map of the JellyReel repository: what each part does, and how a request travels from the server to the TV.

## How it fits together

1. **Server start**: Jellyfin loads `Jellyfin.Plugin.JellyReel.dll`. `PluginServiceRegistrator` starts `FileTransformationRegistrar`, which asks the File Transformation plugin to call `IndexHtmlTransform` whenever `index.html` is served.
2. **An app opens Jellyfin** (TV, phone, browser): `IndexHtmlTransform` adds one line, `<script src="../JellyReel/client.js">`, to the page, in memory.
3. **In the app**: `client.js` asks `/JellyReel/ClientConfig` for the settings, works out the device (tv / web / phone), sets `data-jellyreel="tv|web|phone"` on `<html>`, and loads only that device's style sheets.
4. **Features** (banner and later phases) are modules inside `client.js`. Each checks its own switch in the settings first.

## Files

| Path | What it is | Change it when |
| --- | --- | --- |
| `src/Jellyfin.Plugin.JellyReel/Plugin.cs` | Plugin entry point: name, ID, settings page registration | Never change the ID (`PluginId`) after release |
| `src/.../PluginServiceRegistrator.cs` | Starts background services at server start | Adding a new background service (phase 5 clip maker) |
| `src/.../Configuration/PluginConfiguration.cs` | Every setting and its default | Adding or changing a setting |
| `src/.../Configuration/configPage.html` | The settings page (Dashboard → JellyReel): tabs on the left (`data-jr-tab` on each section, buttons in `#jrNav`), Overview cards, search, floating Save, clip summary | Adding or changing a setting the user can see: put it in the right tab's section, and add an Overview card line if it is a main switch |
| `src/.../Api/JellyReelController.cs` | The plugin's own web address `/JellyReel/...`: script, style sheets, `ClientConfig` | Adding a new file to serve, or a setting the apps need |
| `src/.../Services/FileTransformationRegistrar.cs` | Registers with File Transformation at start | File Transformation changes how it registers |
| `src/.../Services/IndexHtmlTransform.cs` | Adds the script tag to `index.html` | Rarely |
| `src/.../Web/client.js` | Everything that runs in the apps. Sections, in order: shared helpers (including `onViewChange`, which runs page-change work once per page change, `DetailGate`, which keeps a title page's top invisible until JellyReel has finished with it, `placeAboveRows`, the fixed order of blocks above the Home rows, and `placeAmongRows`, the random place among Jellyfin's rows for the collection and festive rows), `Preview` (plays clips; `hooks` tell the banner when a clip ends), `Banner` (home banner with 5-10 slides, dots, TV › button, web arrows, phone swipe), `Genres` (home genre boxes), `Collections` (home collection boxes), `Festive` (0.8.0: festive row of big cards with ‹ › buttons, at a random place), `DetailBg` (title page picture on TV and web, and moving the title page text to the left), `TitleInfo` (0.8.0: neat TV title page and quality badges; 0.8.2: audio, subtitles and version buttons and their list), `Episodes` (phase 3), `Panel` (phase 4), device detection, style sheet loading, start-up | Any change in how JellyReel looks or behaves in an app |
| `src/.../Web/theme-base.css` | Theme rules shared by all devices, including the see-through page during video playback | Colours, cards, buttons for every device |
| `src/.../Web/theme-tv.css` | TV-only rules (no blur, focus outline, card gap) | TV look |
| `src/.../Web/theme-web.css` | Browser-only rules (hover) | Web look |
| `src/.../Web/theme-phone.css` | Phone-only rules (text size, spacing) | Phone look |
| `src/.../Web/theme-banner.css` | Home banner layout for TV, web and phone, slide dots, TV › button, web arrows | Banner look |
| `src/.../Clips/ClipMaker.cs` | Preview clip maker: picks titles (at most 500 per run) and the sound track language (`AudioOrdinal`), runs ffmpeg, answers clip checks from memory (`WhichHaveClips`, `SeriesOf`), debounced index writes (`SaveSoon`) (low priority, 3-min limit), storage limits, status, delete, rebuild | Clip rules, ffmpeg settings, summary |
| `src/.../Festive/FestiveService.cs` | Festive row (0.8.0): built-in festival dates to 2036 (Christmas, New Year, CNY, Thaipusam, Hari Raya, Hari Raya Haji, Deepavali, Halloween, Valentine's), custom events, the admin's extra genres/tags/studios/words per festival (`FestiveExtra`, lines `id: a, b`), matching titles once a day (words in English/Malay/Chinese, genres, studios, tag `jellyreel-festive-<id>`), endpoint `/JellyReel/Festive` returns ids only; also tells the clip maker which titles go first | Festival dates, matching words, festive rules |
| `src/.../Clips/ClipIndex.cs` | The index file `jellyreel-clips.json` in the clip folder: clips (with Keep flag) and the Skip list | What is recorded per clip |
| `src/.../Clips/ClipScheduleTask.cs` | Scheduled task "Make preview clips" (checks every 15 minutes, works only in the chosen clip-making time, at most 4 hours per time) | Task name or trigger |
| `src/.../Clips/ClipCleanup.cs` | Deletes a title's clip when the title is removed | Clean-up rules |
| `src/.../Web/theme-genres.css` | Home genre boxes and collection boxes (one shared look, two separate rows), and the festive row's big cards | Box and festive card look |
| `src/.../Web/theme-details.css` | Title pages: episode list, season buttons, hidden poster, left-aligned text, TV full-screen picture, the neat TV title block (`.jr-ti`) and quality badges (`.jr-badges`) | Series / movie page look |
| `src/.../Web/theme-panel.css` | Wide panel (TV) and hover panel (web), sliding cards, hidden card titles | Panel look |
| `src/.../Jellyfin.Plugin.JellyReel.csproj` | Build file: .NET version, Jellyfin packages, embedded files | Moving to a new Jellyfin version |
| `CHANGELOG.md` | Version history; the top entry is the next release | Every release |
| `.githooks/post-commit` | Tags a release when the top CHANGELOG entry has a new version | Rarely |
| `tools/setup-git.cmd` | One-time setup of the hook and `push.followTags` | Rarely |
| `.github/workflows/release.yml` | Builds on GitHub, creates the release, attaches zip + manifest | Changing how releases are built |
| `.github/scripts/make_manifest.py` | Writes `manifest.json` for Jellyfin's plugin catalog | Changing the minimum Jellyfin version (`TARGET_ABI`) |
| `docs/images/` | Pictures used in the README | Updating screenshots |
| `docs/images/jellyreel-logo.svg`, `jellyreel-thumb.png` | Logo; the PNG is the plugin's picture in Jellyfin's catalog (`imageUrl` in `make_manifest.py`) | Changing the logo: edit the SVG, then render the PNG at 1280 x 720 |
| `README.md` | What users read first: features, install, settings, troubleshooting | See the checklist in `CONTRIBUTING.md` |
| `CONTRIBUTING.md` | How to work on JellyReel and what to update | Changing how the project is run |

`src/...` means `src/Jellyfin.Plugin.JellyReel`.

## Names used in the code

| Name | Meaning |
| --- | --- |
| `data-jellyreel` on `<html>` | Device JellyReel is running as: `tv`, `web` or `phone`. Missing = JellyReel off for this device |
| `data-jellyreel-theme="on"` | The theme is applied; every theme rule starts with this |
| `window.JellyReel` | Running state in the app: `device`, `version`, `config` |
| `jr-` class prefix | Every element JellyReel creates (`jr-banner`, `jr-btn`, `jr-episodes`, `jr-ep`, `jr-panel`) |
| `jr-hide-poster`, `jr-hide-card-titles` on `<html>` | Set by `client.js` from the settings; the details and panel style sheets key off them |
| `jr-replaced` | Added to Jellyfin's "Seasons" row once the episode list replaces it (hidden by CSS) |
| `?jellyreel=off` | Address trick to skip JellyReel for one page load |
