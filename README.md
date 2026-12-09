# JellyReel

<img src="docs/images/jellyreel-thumb.png" alt="JellyReel" width="480">

**A Netflix-style experience for the official Jellyfin apps, in Jellyfin's own blue and purple.**

JellyReel is a normal Jellyfin server plugin. It does **not** change Jellyfin's files or the apps on your TV and phone, so Jellyfin updates install as usual. If anything goes wrong, switch JellyReel off from the Dashboard and Jellyfin looks stock again.

> **Status: 0.6.0 (phases 1-5 of 6), testing.** Preview clips are made from this version; the TV plays them from phase 6. The images below are **mockups** of the finished design; they do not yet show the genre and collection rows. Real screenshots will replace them as each phase is tested.

**Contents:** [What it looks like](#what-it-looks-like) · [Install](#install) · [Set up JellyReel](#set-up-jellyreel) · [Preview clips](#preview-clips) · [Features](#features) · [Which apps](#which-apps-get-jellyreel) · [Other plugins](#requirements-and-other-plugins) · [All settings](#settings) · [Troubleshooting](#troubleshooting) · [Uninstall](#uninstall)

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

Wait about 2-3 minutes after Jellyfin restarts before reopening: until then the apps get the plain Jellyfin page without JellyReel.

- **LG TV:** press the **Home** button on the remote, close Jellyfin from the app bar, then open it again.
- **Phone:** swipe the Jellyfin app away from your recent apps, then open it again.
- **Web:** refresh the page (**Ctrl + F5** on Windows, **Cmd + Shift + R** on Mac).

---

## Set up JellyReel

JellyReel works straight after installing, with sensible defaults. This section walks through every part of its settings page so you can adjust it to your server. Every setting is also listed in the [Settings](#settings) table.

### Open the settings page

1. In a web browser on a computer, sign in to Jellyfin as an administrator.
2. Click the **☰ menu** (top-left) → **Dashboard**.
3. In the left-side menu, under **Plugins**, click **JellyReel**.
   (Or: **Dashboard → Plugins**, click **JellyReel**, then **Settings**.)
4. Change what you want, then click **Save** at the very bottom of the page.
5. Reopen the apps to see the change (see [Step 5: Reopen the apps](#step-5-reopen-the-apps)).

### 1. General and devices

- **Enable JellyReel**: the master switch. Untick it to switch everything off without uninstalling.
- **Safe mode**: JellyReel stays installed but does nothing. Use it to check whether a problem comes from JellyReel.
- **TV apps / Web browsers / Phone apps**: switch JellyReel on or off for each kind of device. For example, untick **Phone apps** to keep phones stock.

### 2. Theme and card size

- **Use the JellyReel theme**: Jellyfin's blue and purple, tight spacing and a clear focus outline.
- **Main colour / Second colour**: leave the defaults (`#00A4DC`, `#AA5CC3`) for Jellyfin's own colours.
- **Gap between cards**: space between posters on the TV and the web, in pixels (8 is Netflix-like).
- **TV: card size in rows** (in the Wide panel section): **Large** fits about two rows on the TV screen like Netflix; **Extra large** is bigger; **Jellyfin's own size** turns it off.

If you also have a theme pasted in **Dashboard → General → Custom CSS** (ElegantFin, JellyFlix and similar), JellyReel wins where both style the same thing. Once you are happy with JellyReel, remove the other theme from Custom CSS.

### 3. Home banner

The large picture at the top of Home with a random title, **Play** and **More Info**.

- **Show a random title at the top of Home**: on or off.
- **Only titles the person hasn't watched**: skip watched titles.
- **Change title every N seconds**: `0` keeps one title per visit.
- **Libraries the banner picks its random title from**: tick only the libraries you want in the banner, for example tick **Movies** and **Shows** to keep **Recordings** out. Leave all unticked to use every movie and show library. This only affects the banner.

### 4. Genre boxes

A row of boxes under the banner, each a genre from your own library (including genres you added yourself), in a new random order each visit. Choosing a box opens that genre.

- **Show a row of random genre boxes**: on or off.
- **Number of genre boxes**: 1 to 10 (default 6).
- **Show a picture in each box**: a picture from a random title in that genre.

### 5. Collection boxes

A separate row of your collections (box sets), never mixed with the genre boxes. Hidden when the server has no collections. Choosing a box opens the collection.

- **Show a row of random collection boxes**: on or off.
- **Number of collection boxes**: 1 to 10 (default 6).
- **Where the row goes**: **Random place among the Home rows** (moves each visit) or **Always under the genre boxes**.
- **Show a picture in each box**: the collection's own wide picture, or one from a title inside it.

Tip: a collection with an empty poster box on its own page has no picture in Jellyfin. To add one: open the collection, **⋮ → Edit Images**, click the **search** icon next to **Primary** (or **Backdrop**) and pick a picture.

### 6. Title pages

- **Episode list with season buttons**: series pages list the episodes directly, with a button per season, instead of a "Seasons" row.
- **Hide the poster box on title pages**: the page leads with the picture and the text starts at the left edge (TV and web).
- **TV: full-screen picture behind title pages**: Netflix style; the title's picture fills the screen behind the name, buttons and synopsis.

### 7. Wide panel (TV focus, web hover)

When focus (TV) or the mouse (web) rests on a card, it opens into a bigger panel with the title, details and synopsis.

- **Wide panel**: on or off.
- **Panel shape**: Netflix size (about 1.8 : 1) is the default.
- **Show the synopsis in the panel**: two lines of synopsis.
- **Hide titles under cards on TV rows**: the panel shows the title instead, like Netflix.
- **TV: open after focus stays** (default 300 ms) and **Web: open after the mouse rests** (default 500 ms): raise these if the panel opens too eagerly while scrolling.

### 8. Preview clips

Short clips cut from your own movies and series at night, played on the TV from phase 6. They are **off** until you choose a folder for them. See [Preview clips](#preview-clips) below for where they are stored and how to set them up.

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
| Netflix-style title page: picture fills the screen, text on the left | ✅ | Text on the left | — | **3** |
| Bigger TV cards: about two rows on screen | ✅ | — | — | **4** |
| Wide focus panel with synopsis | On remote focus (portrait posters open into a landscape picture; details inside the picture) | On mouse hover (portrait posters get an enlarged portrait panel) | — | **4** |
| Preview clip maker (runs at night, see [Preview clips](#preview-clips)) | Server side | | | **5** |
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
| Hide the poster box on title pages | TV and web title pages lead with the backdrop and text, starting at the left edge; only the poster box is hidden (collection items, cast and "More like this" stay) | On |
| TV: full-screen picture behind title pages | The title's picture fills the screen behind the name, buttons and synopsis, like Netflix; collections without a picture use one from a title inside them | On |
| Wide panel | Focused (TV) or hovered (web) cards open a wide panel with details; on the web, portrait posters open an enlarged portrait panel | On |
| Panel shape | Netflix size (about 1.8 : 1), extra wide (21 : 9) or standard wide (16 : 9) | Netflix size |
| Show the synopsis in the panel | Two lines of synopsis: inside the picture on the TV, under the panel on the web (three lines for portrait posters) | On |
| Hide titles under cards on TV rows | The panel shows the title instead | On |
| TV: card size in rows | Large (about two rows on screen, like Netflix), Extra large, or Jellyfin's own size | Large |
| TV: open after focus stays | Wait before the panel opens, so fast scrolling stays smooth | 300 ms |
| Web: open after the mouse rests | Wait before the hover panel opens | 500 ms |
| Make preview clips at night | Switches the clip maker on (see [Preview clips](#preview-clips)) | Off |
| Clip folder | Folder on the hard disk for the clips; not inside a library folder | (empty) |
| Libraries to make clips for | Only ticked libraries get clips; none ticked = no clips | None |
| Folders that never get clips | One per line, for example `/mnt/remote_media` | (empty) |
| Clip length | 25 to 30 seconds | 28 |
| Night window | Start and stop hour, server time | 2 to 6 |
| Size limit | All clips together, in GB | 20 |
| Stop below free space | Free space that must stay on the clip disk, in GB | 50 |

After saving, reopen the app on each device (step 5 above) to see the change.

---

## Preview clips

From 0.6.0 JellyReel can cut a short preview clip from each movie and series. It is **off until you set it up**, because it needs a folder on your hard disk.

### What it does

- Every night between **02:00 and 06:00** (you can change the hours) it makes **one clip at a time**, 25-30 seconds long, 720p with stereo sound (about 4-6 MB each).
- Movies: the clip starts about 12% into the film, after the opening titles. Series: from season 1 episode 1, about 20% in.
- It uses the ffmpeg that comes with Jellyfin, at the **lowest priority**, so playback always comes first. A clip that takes longer than 3 minutes is stopped and tried once more on a later night.
- It **waits while Intro Skipper is scanning**, so the two never run at the same time.
- After the first nights, only **new titles** are processed. A replaced video file gets a new clip; a deleted title's clip is deleted.
- It stops when the clips reach the **size limit** (20 GB by default) or the clip disk has **less than 50 GB free**.

### Where the clips are stored

Clips go into **one folder that you choose**, not next to the movies and not with the Jellyfin app:

- **Not with the app.** The Jellyfin app usually sits on the system SSD. Writing clips there every night wears the SSD and fills the system disk, so JellyReel never saves clips anywhere you did not choose.
- **Not inside the movie folders.** Jellyfin would scan the clips and show each one as a new 28-second movie. JellyReel refuses any folder inside a library folder.
- **Where they should go:** a new folder on the **same big hard disk as your movies, next to the movie folder**. For example, if your movies are in `/mnt/movies`:
  - ✅ `/mnt/jellyreel-clips` (next to it, on the same disk)
  - ❌ `/mnt/movies/clips` (inside the library)

All clips sit flat in that folder, named by Jellyfin's ID of each title (for example `3f2a...c1.mp4`), with one small index file, `jellyreel-clips.json`, that records which clip belongs to which title. With the default limit they use at most 20 GB.

### Find your movie folder's path

Use the path as **Jellyfin** sees it (inside its container or LXC, if it runs in one):

1. **☰ menu → Dashboard → Libraries**.
2. On your **Movies** library, click **⋮ → Manage library**.
3. Under **Folders** you see its path, for example `/mnt/movies`. Your clip folder goes next to it: `/mnt/jellyreel-clips`.

### Create the clip folder

The folder must exist and Jellyfin's user must be allowed to write in it. Pick the way Jellyfin is installed:

- **Jellyfin in a Proxmox LXC (for example a community-scripts install):** Proxmox web page → click the Jellyfin container → **Console** → sign in, then type (change the path to yours):
  ```
  mkdir -p /mnt/jellyreel-clips
  chown jellyfin:jellyfin /mnt/jellyreel-clips
  ```
  If `/mnt` there is a network share (NFS or SMB) that refuses `chown`, create the folder on that share from the machine that owns the disk (for example TrueNAS) and give the Jellyfin user write access there.
- **Jellyfin in Docker:** add a volume line to the Jellyfin container that maps a folder on the hard disk into the container, for example `- /srv/hdd/jellyreel-clips:/jellyreel-clips`, recreate the container, and type `/jellyreel-clips` as the clip folder.
- **Jellyfin installed directly on Linux:** run the two commands from the LXC example above on the server.
- **Jellyfin on Windows:** create a folder such as `D:\JellyReel Clips` on the big disk and type that path.

### Set it up

1. Create the clip folder as above.
2. **☰ menu → Dashboard → JellyReel**, scroll to **Preview clips (made at night)**.
3. Tick **Make preview clips at night**, type the folder's path into **Clip folder**.
4. Under **Libraries to make clips for**, tick the libraries you want. Leave remote or network libraries unticked.
5. If some folders must never get clips (for example a remote library), add them under **Folders that never get clips**, one per line.
6. Click **Save** at the bottom.
7. Click **Make one test clip now**, wait up to 3 minutes, then click **Refresh summary**. You should see **Clips made: 1**.

The summary box shows the space used and free, clips made / still to make / failed / excluded, the size per library, the last night's run and recent failures. **Rebuild index** tidies up after files were moved or deleted by hand; **Delete these** (per library) and **Delete all clips** free the space; clips are made again on the next nights.

To keep **one movie or series** without a clip: open it, **⋮ → Edit metadata**, under **Tags** click **+**, type `jellyreel-nopreview`, then **Save**.

The task appears in **Dashboard → Scheduled Tasks → JellyReel → Make preview clips**. It checks every hour and only works inside the night window, so you never need to change its schedule; change the hours in JellyReel's settings instead.

---

## Troubleshooting

**JellyReel doesn't show right after installing, updating or restarting.** This is normal. After a restart, Jellyfin needs about 2-3 minutes before File Transformation and JellyReel are ready, and an app opened during that time gets the plain Jellyfin page. Wait 2-3 minutes after the restart, then reload: **Ctrl+F5** in a browser, or fully close and reopen the TV and phone apps (step 5). If it still doesn't show after that, see the next entry.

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

**The TV focus panel opens only sometimes (0.5.4 and earlier).** Update to 0.6.0 or later. If it still misses on some rows, raise **TV: open after focus stays** to 500 ms and send a photo of that row.

**TV title pages look dark or faded with no picture (0.5.4 and earlier).** Update to 0.6.0 or later, which draws the title's picture full screen. If a title still has no picture, it has no backdrop in Jellyfin: add one with **⋮ → Edit Images** on a computer.

**Clip summary says "Not ready".** The message says why: no folder set, the folder is inside a library, or Jellyfin cannot write there. Jellyfin runs as its own user (`jellyfin`), so that user needs write access to the folder (on Linux: `chown -R jellyfin:jellyfin /path/to/folder`, run on the Jellyfin server).

**No clips are made at night.** Check that **Make preview clips at night** is ticked, at least one library is ticked, and the hours are right (server time). The summary's **Last run** line says why the last run stopped (window ended, size limit, low disk, nothing to do).

**Some clips failed.** **Recent failures** shows the reason. Failed titles are tried once more on a later night; **Rebuild index** lets every failed title try again.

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
- **Preview clips:** a scheduled task cuts a short 720p preview from each title at night with Jellyfin's own ffmpeg, one at a time at the lowest priority, and records it in a small index file in the clip folder. The clips are served at `/JellyReel/Clip/<id>` to signed-in users only. From phase 6 only the TV plays them.

---

## Roadmap

1. ✅ **Phase 1**: plugin base, settings, device detection, theme
2. ✅ **Phase 2**: home banner with a random title, genre boxes and collection boxes (the TV preview clip in the banner comes with phase 6)
3. ✅ **Phase 3**: series page with season buttons and episode list; poster box hidden on title pages
4. ✅ **Phase 4**: wide focus panel (TV) and hover panel (web)
5. ✅ **Phase 5**: preview clip maker (nightly, per library, time window, own disk folder, storage summary)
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
  Clips/                            preview clip maker: night task, ffmpeg, index, storage limits, clean-up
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
