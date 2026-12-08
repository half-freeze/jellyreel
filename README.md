# JellyReel

<img src="docs/images/jellyreel-thumb.png" alt="JellyReel" width="480">

**A Netflix-style experience for the official Jellyfin apps, in Jellyfin's own blue and purple.**

JellyReel is a normal Jellyfin server plugin. It does **not** change Jellyfin's files or the apps on your TV and phone, so Jellyfin updates install as usual. If anything goes wrong, switch JellyReel off from the Dashboard and Jellyfin looks stock again.

> **Status: 0.5.4 (phases 1-4 of 6), testing.** The images below are **mockups** of the finished design; they do not yet show the genre and collection rows. Real screenshots will replace them as each phase is tested.

---

## What it looks like

### TV: home screen

At the top of Home, a large banner shows a random title, with Play and More Info. From phase 6, its preview clip starts after about 3 seconds.

![TV home screen with the large banner](docs/images/tv-home-banner.svg)

### TV: browsing a row

When focus rests on a card for a moment, it opens into a panel about half the screen wide, with its synopsis underneath; the cards to its right slide over. From phase 6, its preview clip starts after 2.5 seconds. Posters sit about 8 px apart.

![TV row with the wide focused panel](docs/images/tv-home-row.svg)

### Web browser

A wide banner at the top (picture only), and a panel with details when the mouse rests on a card.

![Web home page with banner and hover panel](docs/images/web-home.svg)

### Phone

A tall poster card with Play and My List, then the usual rows. No video on phones.

<img src="docs/images/phone-home.svg" alt="Phone home screen with the poster card banner" width="300">

---

## Install

You need **Jellyfin 12.4 or later** and the **File Transformation** plugin (step 1 installs it). See [Requirements and other plugins](#requirements-and-other-plugins) for what works alongside JellyReel.

You need to be signed in to Jellyfin as an administrator, in a web browser on a computer.

### Step 1: Install File Transformation (skip if you already have it)

1. Click the **☰ menu** (top-left) → **Dashboard**.
2. In the left-side menu, click **Plugins**.
3. Click **Manage Repositories** (top-right), then **+** / **New Repository**.
4. Name: `IAmParadox27`. URL: `https://www.iamparadox.dev/jellyfin/plugins/manifest.json`. Click **Save**.
5. Back on **Plugins**, click the **Available** filter, search for **File Transformation**, open it and click **Install**.

### Step 2: Add the JellyReel repository

1. **☰ menu → Dashboard → Plugins → Manage Repositories → + / New Repository**.
2. Name: `JellyReel`.
3. URL: `https://github.com/half-freeze/jellyreel/releases/latest/download/manifest.json`
   (copy it exactly).
4. Click **Save**.

### Step 3: Install JellyReel

1. On **Plugins**, click the **Available** filter and search for **JellyReel**.
2. Open it and click **Install**.

### Step 4: Restart Jellyfin

1. **☰ menu → Dashboard**.
2. On the main Dashboard page, click **Restart** and confirm.
3. Wait about a minute, then refresh the page.

### Step 5: Reopen the apps

- **LG TV:** press the **Home** button on the remote, close Jellyfin from the app bar, then open it again.
- **Phone:** swipe the Jellyfin app away from your recent apps, then open it again.
- **Web:** refresh the page (**Ctrl + F5** on Windows, **Cmd + Shift + R** on Mac).

---

## Features

| Feature | TV (LG, Samsung) | Web | Phone | Phase |
| --- | --- | --- | --- | --- |
| Blue-purple theme, tight card spacing | ✅ no blur effects | ✅ | ✅ readable text | **1** |
| Settings page, safe mode, per-device switches | ✅ | ✅ | ✅ | **1** |
| Home banner with a random title | Large framed banner | Wide banner | Poster card | **2** |
| Genre boxes: random genres from your server (1 to 10, default 6) | ✅ | ✅ | ✅ swipe | **2** |
| Collection boxes, in their own row at a random place on Home | ✅ | ✅ | ✅ swipe | **2** |
| Series page: season buttons and episode list | ✅ | ✅ | ✅ | **3** |
| Wide focus panel with synopsis | On remote focus | On mouse hover (portrait posters get an enlarged portrait panel) | — | **4** |
| Preview clip maker (runs at night) | Server side | | | 5 |
| Preview clips in the panel and banner, with sound | ✅ | — | — | 6 |

Each family member only sees titles their own Jellyfin account may see; parental limits and hidden libraries are respected.

---

## Which apps get JellyReel

JellyReel reaches every app that loads Jellyfin's screens from your server.

| App | Devices | JellyReel |
| --- | --- | --- |
| Jellyfin for webOS (official) | LG TVs | ✅ TV layout |
| Jellyfin for Tizen (official) | Samsung TVs | ✅ TV layout (needs testing) |
| Jellyfin app (official) | Android phones, iPhone | ✅ Phone layout |
| Jellyfin Media Player | Windows, Mac, Linux | ✅ Web layout |
| Any web browser | PC, phone, TV browser | ✅ Web layout |
| Jellyfin for Android TV (official) | Android TV, Google TV, Fire TV, Nvidia Shield | ❌ draws its own screens |
| Swiftfin, Findroid, Infuse, Kodi | Various | ❌ draw their own screens |

**Android TV users:** use the TV's own LG or Samsung Jellyfin app if it has one, or open Jellyfin in the TV's web browser.

---

## Requirements and other plugins

JellyReel needs **only one other plugin**. Everything else below is optional or a note about plugins that overlap with it.

### Required

| What | Why | Where to get it |
| --- | --- | --- |
| **Jellyfin 12.4** or later | JellyReel is built for this version | — |
| **File Transformation** plugin | Adds JellyReel's script to Jellyfin's pages without changing any file on disk | Repository `https://www.iamparadox.dev/jellyfin/plugins/manifest.json` (install steps below) |

Nothing else needs installing. Preview clips (phase 5) are made with the ffmpeg that already comes with Jellyfin.

### Recommended (optional)

| Plugin | What it adds to JellyReel |
| --- | --- |
| **TMDb** (comes with Jellyfin, keep it on) | Backdrops and title logos for the banner and wide panel |
| **Fanart.tv** (official Jellyfin catalog) | More title logos, so fewer banners fall back to plain text titles |
| **Home Screen Sections** | Extra home rows such as "Because You Watched" and genre rows; JellyReel restyles them |

After installing a metadata plugin, refresh your libraries (**Dashboard → Libraries → Scan All Libraries**) so the new images are fetched.

### Works alongside

| Plugin | Notes |
| --- | --- |
| **Jellyfin Enhanced** | Its extras (Request More, ratings, "Also available on") stay and are restyled to match |
| **Intro Skipper** | No overlap; JellyReel's clip maker waits until Intro Skipper's scans finish |
| **InPlayer Episode Preview** | Works only inside the video player; no overlap |

### Overlaps: pick one

| Plugin or theme | Why |
| --- | --- |
| **HoverTrailer** or other hover-preview plugins | Two preview systems would play at once; uninstall the other one |
| **Media Bar** or other home-banner plugins | Two banners on Home; turn off one of them (JellyReel's banner can be switched off in its settings from phase 2) |
| **Themes in Custom CSS** (ElegantFin, JellyFlix, Ultrachromic…) | JellyReel wins where both style the same thing, but the mix can look odd; remove the other theme from **Dashboard → General → Custom CSS** once you're happy with JellyReel |

---

## Settings

**☰ menu → Dashboard → JellyReel** (in the left menu, from 0.5.0), or **☰ menu → Dashboard → Plugins → JellyReel** (click the plugin, then its **Settings** tab if shown).

| Setting | What it does | Default |
| --- | --- | --- |
| Enable JellyReel | Master switch | On |
| Safe mode | Stays installed but does nothing in any app | Off |
| Debug messages | Shows JellyReel messages in the browser console | Off |
| TV apps / Web / Phone apps | Turn JellyReel on or off per device type | All on |
| Use the JellyReel theme | Colours, spacing, focus style | On |
| Main colour / Second colour | Accent colours | `#00A4DC` / `#AA5CC3` |
| Gap between cards on the TV and the web | Space between posters, in pixels (phones use their own tighter spacing) | 8 |
| Show a random title at the top of Home | The home banner | On |
| Only titles the person hasn't watched | Banner skips watched titles | Off |
| Change title every N seconds | 0 = one title per visit | 0 |
| Libraries for the banner | Which libraries the banner picks its random title from; none ticked = all movie and show libraries. Banner only; not an exclusion list | All |
| Show a row of random genre boxes | Genres from this server's own metadata (including ones you added), a new random set each visit | On |
| Number of genre boxes | 1 to 10 | 6 |
| Show a picture in each box | A picture from a random title in that genre | On |
| Show a row of random collection boxes | Its own row; hidden when the server has no collections | On |
| Number of collection boxes | 1 to 10 | 6 |
| Where the row goes | Random place among the Home rows (changes each visit), or always under the genre boxes | Random |
| Show a picture in each box (collections) | The collection's own wide picture, or one from a title inside it | On |
| Episode list with season buttons | Series pages list episodes directly instead of the "Seasons" row | On |
| Hide the poster box on title pages | TV and web title pages lead with the backdrop and text; only the poster box is hidden (collection items, cast and "More like this" stay) | On |
| Wide panel | Focused (TV) or hovered (web) cards open a wide panel with details; on the web, portrait posters open an enlarged portrait panel | On |
| Panel shape | Netflix size (about 1.8 : 1), extra wide (21 : 9) or standard wide (16 : 9) | Netflix size |
| Show the synopsis in the panel | Two lines of synopsis under the panel (three for portrait posters) | On |
| Hide titles under cards on TV rows | The panel shows the title instead | On |
| TV: open after focus stays | Wait before the panel opens, so fast scrolling stays smooth | 300 ms |
| Web: open after the mouse rests | Wait before the hover panel opens | 500 ms |

After saving, reopen the app on each device (step 5 above) to see the change.

---

## Troubleshooting

**Nothing changed after installing.**
1. Check that **File Transformation** shows **Active** under **Dashboard → Plugins**.
2. Restart Jellyfin, then fully close and reopen the app (step 4 and 5).
3. In a browser, open `https://YOUR-SERVER/JellyReel/ClientConfig`. You should see a short list of settings. If you see an error, JellyReel is not running: check **Dashboard → Logs** for lines starting with `JellyReel`.

**Nothing from JellyReel shows (versions 0.5.0 and 0.5.1).** Update to 0.5.2 or later, restart Jellyfin, then press Ctrl+F5 in the browser or fully close and reopen the app.

**Collection pages show only "Movies" / "Series" headings with no titles, or cast and "More like this" are missing (versions 0.5.0 to 0.5.3, web and TV).** Update to 0.5.4 or later. Until then, untick **Hide the poster box on title pages** in JellyReel's settings.

**Pages other than Home are blank (version 0.4.0 only).** Update to 0.5.2 or later. Until then, switch JellyReel off (**Dashboard → Plugins → JellyReel → Disable**) and restart Jellyfin; safe mode does not help for this one.

**Something looks wrong or the TV feels slow.**
1. Turn on **Safe mode** in JellyReel's settings and reopen the app.
2. If the problem is gone, JellyReel caused it: please open an issue with a photo of the screen and your TV model.
3. If the problem stays, JellyReel is not the cause.

**Home feels slow to load.** Tick **Safe mode**, reopen Home and compare. If it is just as slow, the cause is elsewhere (other Home plugins, a large library or the server). If it is faster, try fewer genre and collection boxes, or switch their pictures off, and open an issue. From 0.5.4 the genre pictures need one server request instead of one per box.

**Cards are far apart on the web.** A theme in Custom CSS can add its own spacing. From 0.5.4 JellyReel's **Gap between cards** setting wins over it; update and press Ctrl+F5.

**Test one page without JellyReel (web only).** Add `?jellyreel=off` to the address, for example `https://YOUR-SERVER/web/?jellyreel=off#/home`.

**The episode list or the panel doesn't appear, or appears in the wrong place.** Jellyfin's page layout can change between versions. Turn that feature off in JellyReel's settings and open an issue with a photo and your Jellyfin version.

**Another theme is also installed (in Custom CSS).** JellyReel loads after it and wins where both style the same thing, including the gap between cards. For the cleanest result, remove the other theme from **Dashboard → General → Custom CSS** once you are happy with JellyReel.

---

## Uninstall

1. **☰ menu → Dashboard → Plugins**, click **JellyReel**, then **Uninstall**.
2. Restart Jellyfin and reopen the apps. Everything returns to normal.

---

## How it works

![How JellyReel connects the server to the apps](docs/images/how-it-works.svg)

- **On the server**, JellyReel adds a settings page and a small address (`/JellyReel/...`) that sends its script and theme files.
- **File Transformation** adds one script tag to Jellyfin's page as it is sent to each app, in memory. No file on disk changes.
- **In each app**, the script checks which device it runs on (TV, web or phone) and loads only that device's layout. Web and phone never load video code.
- **Later phases:** a clip maker cuts a short 720p preview from each title at night, one at a time at low priority, and only the TV plays them.

---

## Roadmap

1. ✅ **Phase 1**: plugin base, settings, device detection, theme
2. ✅ **Phase 2**: home banner with a random title, genre boxes and collection boxes (the TV preview clip in the banner comes with phase 6)
3. ✅ **Phase 3**: series page with season buttons and episode list; poster box hidden on title pages
4. ✅ **Phase 4**: wide focus panel (TV) and hover panel (web)
5. Phase 5: preview clip maker (nightly, per-library, time window, own disk folder)
6. Phase 6: preview clips on the TV, with sound

---

## For maintainers: making a release

The main repository is on Gitea and is push-mirrored to GitHub. Releases are automatic: GitHub Actions builds the plugin and publishes the release; you don't need .NET on your computer.

**One-time setup** in your copy of the repository (Windows: double-click or run in the folder):

```cmd
tools\setup-git.cmd
```

**Every release:**

1. Add a new entry at the top of `CHANGELOG.md`:
   ```markdown
   ## 0.1.2 - 2026-12-10

   - What changed, one line each.
   ```
2. Commit as usual. Git tags the commit `v0.1.2` by itself, using the CHANGELOG lines as the description.
3. `git push`. The commit and the tag go to Gitea; the mirror passes them to GitHub (or click **Synchronize Now** in Gitea → Settings → Repository → Mirror Settings).
4. GitHub Actions builds it (about 1 minute) and publishes **JellyReel v0.1.2** with `jellyreel_0.1.2.0.zip`, `manifest.json` and the CHANGELOG notes. Jellyfin servers that added the repository see the update under **Dashboard → Plugins**.

Commits that don't add a new version at the top of `CHANGELOG.md` are normal commits: nothing is released.

To check that the code builds without making a release: **Actions → Build and release → Run workflow**.

To build on your own machine with Docker (no .NET install needed):

```bash
docker run --rm -v "$PWD":/src -w /src mcr.microsoft.com/dotnet/sdk:10.0 \
  dotnet publish src/Jellyfin.Plugin.JellyReel -c Release -o out
```

The plugin is `out/Jellyfin.Plugin.JellyReel.dll`.

### Project layout

```
src/Jellyfin.Plugin.JellyReel/
  Plugin.cs                         plugin entry point
  PluginServiceRegistrator.cs       starts background services
  Configuration/                    settings and the settings page
  Api/JellyReelController.cs        serves the script, theme and public settings
  Services/                         File Transformation registration and index.html change
  Web/                              client.js, the theme files (base, tv, web, phone), banner, genre and collection boxes, details and panel styles
.github/workflows/release.yml       build, zip and manifest on each release
docs/images/                        README images
docs/where-is-what.md               map of every file
CHANGELOG.md                        version history; top entry = next release
.githooks/, tools/setup-git.cmd     automatic release tags
```

For the full file map see [docs/where-is-what.md](docs/where-is-what.md).

---

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first: it covers what to update with each change (README, CHANGELOG, settings), testing on TV / web / phone, and what not to do.

When reporting a problem, please include:

- your Jellyfin version and JellyReel version,
- the app and device (for example "official webOS app, LG 55UA7350PSB, webOS 25"),
- a photo or screenshot, and any lines starting with `JellyReel` from **Dashboard → Logs**.

Please keep the TV fast: no blur effects, no work while the user scrolls quickly, one video at a time.

---

## Licence

GPL-3.0.

JellyReel is an independent project. It is not affiliated with Netflix, Inc. and uses none of its names, logos or artwork. "Netflix" is a trademark of Netflix, Inc.
