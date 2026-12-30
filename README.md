# JellyReel

<img src="docs/images/jellyreel-thumb.png" alt="JellyReel" width="480">

**A Netflix-style experience for the official Jellyfin apps, in Jellyfin's own blue and purple.**

JellyReel is a normal Jellyfin server plugin. It does **not** change Jellyfin's files or the apps on your TV and phone, so Jellyfin updates install as usual. If anything goes wrong, switch JellyReel off from the Dashboard and Jellyfin looks stock again.

> **Status: 0.7.4 (all 6 phases), testing.** The TV now plays the preview clips in the focus panel and the home banner. The images below are **mockups** of the finished design; they do not yet show the genre and collection rows. Real screenshots will replace them as each phase is tested.

**Contents:** [What it looks like](#what-it-looks-like) · [Install](#install) · [Set up JellyReel](#set-up-jellyreel) · [Preview clips](#preview-clips) · [Clip list](#clip-list) · [Features](#features) · [Which apps](#which-apps-get-jellyreel) · [Other plugins](#requirements-and-other-plugins) · [All settings](#settings) · [Troubleshooting](#troubleshooting) · [Uninstall](#uninstall)

---

## What it looks like

Real pictures from a Jellyfin 12.4 server with JellyReel (TV photos taken from the sofa and straightened).

### TV: home screen

At the top of Home, a large banner shows a title with its logo, details, synopsis, Play and More Info. Its preview clip starts after about 3 seconds (once the clip maker has made it).

![TV home screen with the large banner](docs/images/tv-home-banner.jpg)

### TV: browsing a row

When focus rests on a card for a moment, it opens into a panel about half the screen wide, with its synopsis inside the picture; it lies over the next card or two, which stay where they are, so moving left and right stays smooth. Its preview clip starts after 2.5 seconds.

![TV row with the wide focused panel](docs/images/tv-wide-panel.jpg)

### Web browser

A wide banner at the top, then the rows. When the mouse rests on a card, a panel with its details opens (and, if ticked, its preview clip plays).

![Web home page with the banner and rows](docs/images/web-home.jpg)

![Web panel when the mouse rests on a card](docs/images/web-hover-panel.jpg)

### Phone

A tall poster card with Play and My List, then the usual rows. On a title's page, its preview clip can play in the picture at the top (if ticked).

<img src="docs/images/phone-home.jpg" alt="Phone home screen with the poster card" width="280"> <img src="docs/images/phone-title-page.jpg" alt="Phone title page" width="280">

### Settings

Everything is set in **Dashboard → JellyReel**, with a tab for each part, for example the Clip list:

![JellyReel settings, Clip list tab](docs/images/settings-clip-list.jpg)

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
4. The page has **tabs down the left side**: **Overview** (what is on or off; click a card to jump to it), **General & devices**, **Theme**, **Home banner**, **Genre & collection boxes**, **Festive row**, **Title pages**, **Wide panel & TV cards**, then under **Preview clips**: **1. Make clips**, **2. Play clips** and **3. Clip list**, and finally **Help & releases**. The **Search settings** box at the top finds any setting across all tabs.
5. Change what you want, then click **Save settings** (the round button that stays at the bottom of the screen).
6. Reopen the apps to see the change (see [Step 5: Reopen the apps](#step-5-reopen-the-apps)).

### 1. General and devices (tab: General & devices)

- **Enable JellyReel**: the master switch. Untick it to switch everything off without uninstalling.
- **Safe mode**: JellyReel stays installed but does nothing. Use it to check whether a problem comes from JellyReel.
- **TV apps / Web browsers / Phone apps**: switch JellyReel on or off for each kind of device. For example, untick **Phone apps** to keep phones stock.

### 2. Theme and card size (tabs: Theme, Wide panel & TV cards)

- **Use the JellyReel theme**: Jellyfin's blue and purple, tight spacing and a clear focus outline.
- **Main colour / Second colour**: leave the defaults (`#00A4DC`, `#AA5CC3`) for Jellyfin's own colours.
- **Gap between cards**: space between posters on the TV and the web, in pixels (8 is Netflix-like).
- **TV: card size in rows** (in the Wide panel section): **Large** fits about two rows on the TV screen like Netflix; **Extra large** is bigger; **Jellyfin's own size** turns it off.

If you also have a theme pasted in **Dashboard → General → Custom CSS** (ElegantFin, JellyFlix and similar), JellyReel wins where both style the same thing. Once you are happy with JellyReel, remove the other theme from Custom CSS.

### 3. Home banner (tab: Home banner)

The large picture at the top of Home with random titles as **slides**, each with its details, **quality badges** (4K, HDR, Dolby Vision, Atmos, 5.1, CC, SDH, AD, when **Quality badges** is ticked in **Title pages**), **Play** and **More Info** (phones: **+ My List**). Each slide plays its own clip (when clips are on for that device) and moves to the next title when the clip ends. Dots under the banner show which title you are on.

- **TV**: with **More Info** selected, press **right** on the remote for the next title. With **Play** selected, press **left** for the one before. (0.8.1 and earlier had a round **›** button instead.)
- **Web**: click the **‹ ›** arrows (they show when the mouse is over the banner) or a dot.
- **Phones**: swipe left or right on the poster card, or tap a dot.

The banner waits while it is off screen, and on the TV while you are down in the rows.

The whole logo or name always fits: a tall logo shrinks to the space there is, and a long name without a logo gets a smaller size. While a clip plays (TV and web), the details, badges and synopsis fold away and the logo shrinks into the bottom-left corner, just above the buttons.

- **Show random titles at the top of Home, as slides**: on or off.
- **Only titles the person hasn't watched**: skip watched titles.
- **How many titles the banner slides through**: 5 to 10 (default 5).
- **Seconds per slide when a title has no clip**: `0` means 10 seconds. A title with a clip moves on when its clip ends.
- **Libraries the banner picks its random title from**: tick only the libraries you want in the banner, for example tick **Movies** and **Shows** to keep **Recordings** out. Leave all unticked to use every movie and show library. This only affects the banner.

### 4. Genre and collection boxes (tab: Genre & collection boxes)

**Genre boxes**: a row of boxes under the banner, each a genre from your own library (including genres you added yourself), in a new random set each time Home is shuffled (see **When Home is shuffled** below). Choosing a box opens that genre.

- **Show a row of random genre boxes**: on or off.
- **Number of genre boxes**: 1 to 10 (default 6).
- **Show a picture in each box**: a picture from a random title in that genre.

**Collection boxes** (lower on the same tab): a separate row of your collections (box sets), never mixed with the genre boxes. Hidden when the server has no collections. Choosing a box opens the collection.

- **Show a row of random collection boxes**: on or off.
- **Number of collection boxes**: 1 to 10 (default 6).
- **Where the row goes**: **Random place among the Home rows** (moves when Home is shuffled) or **Always under the genre boxes**.
- **Show a picture in each box**: the collection's own wide picture, or one from a title inside it.

Tip: a collection with an empty poster box on its own page has no picture in Jellyfin. To add one: open the collection, **⋮ → Edit Images**, click the **search** icon next to **Primary** (or **Backdrop**) and pick a picture.

**When Home is shuffled.** The home banner titles, which genres and collections show, their pictures and where the collection and festive rows sit are chosen at random when **Jellyfin is opened**, when you **come back from watching something**, and when **15 minutes** have passed. In between, Home looks the same on every visit and loads from memory, so going back to Home is quick and the server isn't asked again (0.8.3).

### 5. Festive row (tab: Festive row)

A row of **big cards** (about two and a half on screen) for the festival that is coming: Christmas, New Year, Chinese New Year, Thaipusam, Ramadan and Hari Raya Aidilfitri, Hari Raya Haji, Deepavali, and (if you tick them) Halloween and Valentine's Day. It shows from **3 weeks before** the festival until **3 days after**, with titles that fit it, and only when the person can see **at least 3** such titles. It sits at a **random place among the Home rows** (a new place each time Home is shuffled).

- **TV**: press **right** or **left** on the remote to move along the cards; the row slides so the card you are on sits at the left. Two big cards fit on the screen.
- **Web**: the **‹ ›** buttons next to the row's name move one card at a time.
- **Phones**: swipe the row.
- **TV**: the clip plays on the card that has focus. **Web**: when the mouse rests on a card. Both follow the **In the wide panel** clip tick box in **2. Play clips**. **Phones**: one tall card with a peek of the next. The card in the middle of the screen plays its clip by itself, without sound at first (speaker button at the top right); swipe to the next card and that one plays. Tap a card to open the title. (Tick box **On the festive row's big cards** under **Phones** in **2. Play clips**.)

Settings:
- **Show a row of big cards for the festival that is coming**: on or off.
- **How many big cards**: 5 to 10 (default 5).
- **Festivals**: a tick box for each. The Malaysian festivals are ticked by default. Dates up to 2036 are built in; Islamic dates may move by a day when the moon is sighted, which does not matter for a 3-week row. When two are close (Christmas and New Year), the nearer one shows.
- **Also pick titles with** (under each festival): type a genre, tag, studio or word, then click **Add** (or press Enter). You can type several at once with commas, for example `Family, Hallmark, snow`. Each one shows as a small label with how many you have added. Click a label's name to change it, or its **×** to remove it. The same one can't be added twice. A title counts when one of them is its genre, tag or studio, or appears in its name or synopsis. Leave the list empty to use only JellyReel's own words.
- **Your own events** (for example Merdeka Day):
  1. Under **Add an event**, type the **Name**.
  2. Pick **Show from** and **Show until**.
  3. Tick **Every year** if it comes back on the same days each year.
  4. Add the genres, tags, studios or words that pick its titles, as above.
  5. Click **Add event**.

  It appears in the list above the form, with its dates and its tag. Use **Edit** to change it (then **Save changes**) or **Delete** to remove it. While your event is on, it comes before the built-in festivals.
- Click **Save settings** at the bottom to keep your changes.

**Which titles fit.** Once a day the server looks for the festival's words, in English, Malay and Chinese (for example "Christmas", "Hari Raya", "春节"), plus anything you added in **Also pick titles with**, in each title's name, genres, tags, studios and synopsis. Halloween also uses the Horror genre and Valentine's Day the Romance genre. To put a title in a festival yourself, add the tag `jellyreel-festive-` plus the festival's id: `christmas`, `newyear`, `cny`, `thaipusam`, `raya`, `rayahaji`, `deepavali`, `halloween`, `valentine` (for example `jellyreel-festive-raya`). Your own event's tag is shown next to it in the list (for example `jellyreel-festive-merdeka-day`). Tagged titles come first. To add a tag: open the title, **⋮ → Edit Metadata**, scroll to **Tags**, click **+**, type the tag, then **Save**.

Titles of the coming festival also get their **clips made first**.

### 6. Title pages (tab: Title pages)

- **Episode list with season buttons**: series pages list the episodes directly, with a button per season, instead of a "Seasons" row.
- **Hide the poster box on title pages**: the page leads with the picture and the text starts at the left edge (TV and web). On the TV the name, details, buttons, synopsis and sound/subtitle boxes stay in the left half of the screen, with the title logo on the left above them (as in the home banner), a smaller name and at most four lines of synopsis, like Netflix.
- **Full-screen picture behind title pages (TV and web)**: Netflix style; the title's picture fills the screen behind the name, buttons and synopsis.
- **Neat title page on the TV**: one tidy block at the bottom left. It has the logo; the type, genres and age rating; the synopsis (3 lines); the year and length with quality badges; a big **Play** pill (it says **Resume** when you are part way through); and round buttons for play from the beginning, favourite, watched, trailer, **audio** (headphones), **subtitles**, **version** (only when the title has more than one) and more. **Starring** sits on the right. A line under the badges shows what will play, for example *Audio: English - Dolby Digital - 5.1 · Subtitles: Off*. The audio, subtitles and version buttons open a small list: move with up and down, press OK to choose, or Back to close. The lists come from the title's own file, so every audio track and subtitle in the file is there (0.8.3). Your choice is used by **Play**, **Resume** and play from the beginning, and it is kept for that title until the app is closed, even after marking it watched or coming back from playing it. The buttons press Jellyfin's own buttons, so resume, the menus and the trailer work as before. Episodes, cast and the rows below stay Jellyfin's.
- **Quality badges (TV, web and phones)**: small tags read from the file itself: **4K** or **HD**, **HDR** / **HDR10+** / **Dolby Vision**, **Dolby Atmos** / **7.1** / **5.1**, **CC** (subtitles), **SDH** (subtitles for the deaf and hard of hearing) and **AD** (audio description). For a series they come from its first episode. On the web and phones they sit under the year and length.

### 7. Wide panel (tab: Wide panel & TV cards)

When focus (TV) or the mouse (web) rests on a card, it opens into a bigger panel with the title, details and synopsis. On the TV a poster opens into a wide picture and a wide card grows about 35%; the panel lies over the next card or two (the real cards are never moved, so Jellyfin's own scrolling stays smooth). After moving up or down, the panel opens once the page has stopped scrolling.

- **Wide panel**: on or off.
- **Panel shape**: Netflix size (about 1.8 : 1) is the default.
- **Show the synopsis in the panel**: two lines of synopsis.
- **Hide titles under cards on TV rows**: the panel shows the title instead, like Netflix.
- **TV: open after focus stays** (default 300 ms) and **Web: open after the mouse rests** (default 500 ms): raise these if the panel opens too eagerly while scrolling.

> **Preview clips in two steps** (they are short trailers of your own movies and series, nothing to do with Live TV):
> 1. **Make clips** (tab *1. Make clips*): the server cuts a short clip from each title at the time you choose. Switching **Make preview clips** off only stops *new* clips; clips already made keep playing.
> 2. **Play clips** (tab *2. Play clips*): the TV (and, if you tick them, the web in a computer's browser and phones) plays those clips: in the wide panel and the home banner, and on phones only at the top of a title's page. Switching this off stops them playing; nothing is deleted.
>
> Until 0.7.7 the tabs were called "Preview clips" and "TV previews", and switching off **Make preview clips** also stopped the TV from playing clips. From 0.7.8 the two switches are independent.

### 8. Make clips (tab: 1. Make clips)

Short clips cut from your own movies and series at the time of day you choose (morning, afternoon or night). They are **off** until you choose a folder for them. See [Preview clips](#preview-clips) below for where they are stored and how to set them up, and [Clip list](#clip-list) to see, play, keep or delete them.

### 9. Play clips (tab: 2. Play clips)

Once clips exist, they play Netflix-style (this works even while **Make preview clips** is off). The tab has **one section per kind of device**, each with its own tick boxes:

**TV**
- **Play preview clips on the TV**: on by default.
- **With sound**: untick for silent previews. (If the TV refuses to start sound by itself, that clip plays silently.)
- **In the wide panel**: the clip starts when a card stays focused (default **2.5 seconds** after focus lands).
- **In the home banner**: the banner's clip starts after **3 seconds** while focus is on the banner (or the menu bar above it). It stops as soon as you move down to the genre boxes or a row, and starts again when you come back up.

**Web** (a browser on a computer)
- **Play preview clips on the web**: off by default.
- **With sound**: browsers may start a clip without sound until you have clicked somewhere on the page (a browser rule).
- **In the wide panel**: the clip starts when the mouse rests on a card. With clips on, a poster card opens into a **wide** panel (like on the TV) so the whole clip is seen.
- **In the home banner**: the clip plays while the banner is on screen and stops when you scroll down.

**Phones**
- **Play preview clips on phones**: off by default. **Never on ordinary cards.**
- **With sound**: phones usually start a clip without sound even when this is ticked; tap the **speaker button** on the picture to turn the sound on. Once you turn sound on, it stays on until the app is closed.
- **On the title page**: when you open a movie or series, its clip plays in the picture at the top of the page after about a second. It stops when you scroll down past the picture or leave the page.
- **In the home banner** (0.8.0): each slide's clip plays in the poster card, always starting **without sound** (speaker button at the top right). When the clip ends the banner moves to the next title.
- **On the festive row's big cards** (0.8.1): the big card in the middle of the screen plays its clip by itself, always starting **without sound**. Swipe to the next card to play that one; scrolling the row off the screen stops it.

On mobile data, each clip is about 4-6 MB.

**For all devices**
- **Wide panel / Home banner delays**: how long to wait before a clip starts, in milliseconds.

The banner does not change title while its clip plays; it moves on when the clip ends. Only titles that already have a clip play one (see **3. Clip list**).

While a clip plays, the logo or title shrinks into the bottom-left corner and the synopsis fades out, so the clip can be seen.

Only one clip plays at a time. It stops the moment focus moves, the page changes or the app goes to the background, and the TV's video memory is freed straight away. Titles that have no clip yet just show their picture.

---

## Features

| Feature | TV (LG, Samsung) | Web | Phone | Phase |
| --- | --- | --- | --- | --- |
| Blue-purple theme, tight card spacing | ✅ no blur effects | ✅ | ✅ readable text | **1** |
| Settings page, safe mode, per-device switches | ✅ | ✅ | ✅ | **1** |
| Home banner with a random title | Large framed banner | Wide banner | Poster card | **2** |
| Home banner slides (5 to 10), each with its own clip, moving on when the clip ends | ✅ right / left on the remote, and dots | ✅ ‹ › arrows and dots | ✅ swipe and dots; clip starts muted | **7** |
| Festive row: big cards for the coming festival (Malaysian festivals built in to 2036) | ✅ two big cards, remote right / left, clip on focus | ✅ ‹ › buttons, clip on hover | ✅ tall card, clip plays when in view | **7** |
| Neat title page: logo, details, badges, Play pill and round buttons, audio and subtitle choice, Starring | ✅ | — | — | **7** |
| Quality badges: 4K, HDR, Dolby Vision, Atmos, 5.1, CC, SDH, AD | ✅ | ✅ | ✅ | **7** |
| Genre boxes: random genres from your server (1 to 10, default 6) | ✅ | ✅ | ✅ swipe | **2** |
| Collection boxes, in their own row at a random place on Home | ✅ | ✅ | ✅ swipe | **2** |
| Series page: season buttons and episode list | ✅ | ✅ | ✅ | **3** |
| Netflix-style title page: picture fills the screen, text on the left | ✅ | ✅ | — | **3** |
| Bigger TV cards: about two rows on screen | ✅ | — | — | **4** |
| Wide focus panel with synopsis | On remote focus (portrait posters open into a landscape picture; details inside the picture) | On mouse hover (portrait posters get an enlarged portrait panel) | — | **4** |
| Preview clip maker (runs at the time you choose, see [Preview clips](#preview-clips)) | Server side | | | **5** |
| Preview clips in the panel and banner, with sound (see [Play clips](#9-play-clips-tab-2-play-clips)) | ✅ | ✅ (if ticked, 0.7.9+) | ✅ title page (0.7.9+), home banner (0.8.0+) and festive cards (0.8.1+), if ticked; never on ordinary cards | **6** |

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

> **Stable release: 0.7.10** (16 December 2026) for **Jellyfin 12.4** with the official **Jellyfin app for LG webOS TVs**, plus the web client and the phone apps. Tested on a real LG TV, the web and a phone. If a later Jellyfin or LG TV update breaks something, 0.7.10 is the version to go back to: **Dashboard → Plugins → JellyReel → Revision history → 0.7.10 → Install**, then restart Jellyfin. (The previous stable release was 0.7.7.)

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
| Show random titles at the top of Home, as slides | The home banner | On |
| Only titles the person hasn't watched | Banner skips watched titles | Off |
| How many titles the banner slides through | 5 to 10 | 5 |
| Seconds per slide when a title has no clip | 0 = 10 seconds; a title with a clip moves on when its clip ends | 0 (10 s) |
| Libraries for the banner | Which libraries the banner picks its random title from; none ticked = all movie and show libraries. Banner only; not an exclusion list | All |
| Show a row of random genre boxes | Genres from this server's own metadata (including ones you added), a new random set each time Home is shuffled | On |
| Number of genre boxes | 1 to 10 | 6 |
| Show a picture in each box | A picture from a random title in that genre | On |
| Show a row of random collection boxes | Its own row; hidden when the server has no collections | On |
| Number of collection boxes | 1 to 10 | 6 |
| Where the row goes | Random place among the Home rows (changes when Home is shuffled), or always under the genre boxes | Random |
| Show a picture in each box (collections) | The collection's own wide picture, or one from a title inside it | On |
| Festive row | Big cards for the coming festival, from 3 weeks before to 3 days after; at least 3 titles needed | On |
| How many big cards | 5 to 10 | 5 |
| Festivals | Christmas, New Year, Chinese New Year, Thaipusam, Ramadan and Hari Raya, Hari Raya Haji, Deepavali, Halloween, Valentine's Day | All but Halloween and Valentine's |
| Also pick titles with (one list per festival) | Your own genres, tags, studios or words for that festival, added one by one as labels | (empty) |
| Your own events | Name, show from, show until, every year, and what picks its titles; add, edit and delete in a list | (none) |
| Neat title page on the TV | One tidy block: logo, details, badges, Play pill, round buttons, Starring | On |
| Quality badges | 4K / HD, HDR / HDR10+ / Dolby Vision, Dolby Atmos / 7.1 / 5.1, CC, SDH, AD, on TV, web and phones | On |
| Episode list with season buttons | Series pages list episodes directly instead of the "Seasons" row | On |
| Hide the poster box on title pages | TV and web title pages lead with the backdrop and text, starting at the left edge; only the poster box is hidden (collection items, cast and "More like this" stay) | On |
| Full-screen picture behind title pages (TV and web) | The title's picture fills the screen behind the name, buttons and synopsis, like Netflix; collections without a picture use one from a title inside them | On |
| Wide panel | Focused (TV) or hovered (web) cards open a wide panel with details; on the web, portrait posters open an enlarged portrait panel | On |
| Panel shape | Netflix size (about 1.8 : 1), extra wide (21 : 9) or standard wide (16 : 9) | Netflix size |
| Show the synopsis in the panel | Two lines of synopsis: inside the picture on the TV, under the panel on the web (three lines for portrait posters) | On |
| Hide titles under cards on TV rows | The panel shows the title instead | On |
| TV: card size in rows | Large (about two rows on screen, like Netflix), Extra large, or Jellyfin's own size | Large |
| TV: open after focus stays | Wait before the panel opens, so fast scrolling stays smooth | 300 ms |
| Web: open after the mouse rests | Wait before the hover panel opens | 500 ms |
| Make preview clips | Switches the clip maker on (see [Preview clips](#preview-clips)). Off only stops new clips; clips already made still play on the TV | Off |
| Clip folder | Folder on the hard disk for the clips; not inside a library folder | (empty) |
| Libraries to make clips for | Only ticked libraries get clips; none ticked = no clips | None |
| Do these folders first | Optional. One per line; titles there get clips before the rest (newest first within each group) | (empty) |
| Folders that never get clips | Optional. One per line; only needed for a folder inside a ticked library (unticked libraries are skipped already) | (empty) |
| Pause while these Jellyfin tasks run | Words from task names, one per line; clip making waits while such a task runs | backup, intro, credit, segment, trickplay, chapter, keyframe, scan media library |
| Clip sound language | English, or the file's default sound. A file without English uses its own default sound | English |
| Clip length | 25 to 30 seconds | 28 |
| TV: Play preview clips / With sound / In the wide panel / In the home banner | Clips on the TV, each switch on its own | On / On / On / On |
| Web: Play preview clips / With sound / In the wide panel / In the home banner | Clips in a computer's browser (panel on mouse-over, banner while on screen) | Off / On / On / On |
| Phones: Play preview clips / With sound / On the title page / In the home banner / On the festive row's big cards | Never on ordinary cards; banner and festive clips always start muted; speaker button for sound | Off / On / On / On / On |
| Wide panel / Home banner clip delay | Wait before the clip starts, in ms (panel: counted from focus or mouse-over); all devices | 2500 / 3000 |
| Clip-making time | From / to, any time of day in server time (for example 02:00 to 04:00, or 12:00 to 14:00). Clip making works at most 4 hours per time, however long you set it | 02:00 to 06:00 |
| Size limit | All clips together, in GB | 20 |
| Stop below free space | Free space that must stay on the clip disk, in GB | 50 |

After saving, reopen the app on each device (step 5 above) to see the change.

---

## Preview clips

From 0.6.0 JellyReel can cut a short preview clip from each movie and series. It is **off until you set it up**, because it needs a folder on your hard disk.

### What it does

- Every day at the **clip-making time you choose** (02:00 to 06:00 unless you change it; any time of day works, for example 02:00 to 04:00 or 12:00 to 14:00 when nobody watches) it makes **one clip at a time**, 25-30 seconds long, 720p with stereo sound (about 4-6 MB each).
- It works **at most 4 hours per clip-making time**, however long you set it, so Jellyfin is never busy with it for long. Only the time spent making clips counts, not time spent waiting for other tasks.
- Movies: the clip starts about 12% into the film, after the opening titles. Series: from season 1 episode 1, about 20% in.
- It uses the ffmpeg that comes with Jellyfin, at the **lowest priority**, so playback always comes first. A clip that takes longer than 3 minutes is stopped and tried once more at a later clip-making time.
- It **waits while a Jellyfin backup, Intro Skipper, trickplay, chapter images or a library scan is running**, and carries on when they end. You can change that list (setting **Pause while these Jellyfin tasks run**). Backups made outside Jellyfin (for example Proxmox or TrueNAS backups at night) cannot be seen by Jellyfin: set the night window so it does not overlap them.
- After the first few runs, only **new titles** are processed. A replaced video file gets a new clip; a deleted title's clip is deleted.
- It stops when the clips reach the **size limit** (20 GB by default) or the clip disk has **less than 50 GB free**.

### Where the clips are stored

Clips go into **one folder that you choose**, not next to the movies and not with the Jellyfin app:

- **Not with the app.** The Jellyfin app usually sits on the system SSD. Writing clips there every day wears the SSD and fills the system disk, so JellyReel never saves clips anywhere you did not choose.
- **Not inside the movie folders.** Jellyfin would scan the clips and show each one as a new 28-second movie. JellyReel refuses any folder inside a library folder.
- **Where they should go:** a new folder on the **same big hard disk as your movies, next to the movie folder**. For example, if your movies are in `/mnt/movies`:
  - ✅ `/mnt/jellyreel-clips` (next to it, on the same disk)
  - ❌ `/mnt/movies/clips` (inside the library)

**Careful when the movie folder is a mount point** (common in Proxmox LXCs and Docker): if `/mnt/movies` is the hard disk mounted into Jellyfin's container, a new folder `/mnt/jellyreel-clips` would be on the container's **own system disk**, not on the hard disk. Check with `df -h /mnt/movies /mnt/jellyreel-clips` in Jellyfin's console: both lines must show the same big disk. If they don't, give the clips their own mount from the hard disk (see the Proxmox LXC steps below).

All clips sit flat in that folder, named by Jellyfin's ID of each title (for example `3f2a...c1.mp4`), with one small index file, `jellyreel-clips.json`, that records which clip belongs to which title. With the default limit they use at most 20 GB.

### Find your movie folder's path

Use the path as **Jellyfin** sees it (inside its container or LXC, if it runs in one):

1. **☰ menu → Dashboard → Libraries**.
2. On your **Movies** library, click **⋮ → Manage library**.
3. Under **Folders** you see its path, for example `/mnt/movies`. Your clip folder goes next to it: `/mnt/jellyreel-clips`.

### Create the clip folder

The folder must exist and Jellyfin's user must be allowed to write in it. Pick the way Jellyfin is installed:

- **Jellyfin in a Proxmox LXC whose movie folder is a mount point** (Proxmox → the container → **Resources** shows a line like `Mount Point (mp0)  /mnt/pve/<storage>/data/movies,mp=/mnt/movies`):
  1. Proxmox → click the node (for example **pve**) → **Shell**, and create the clip folder next to the movie folder on the host (use your own path from the Resources line):
     ```
     mkdir -p /mnt/pve/<storage>/data/jellyreel-clips
     ```
  2. In the same Shell, add it to the container as the next free mount point (here the container is 101 and `mp3` is free; Proxmox's **Add → Mount Point** button cannot do this for an existing folder):
     ```
     pct set 101 -mp3 /mnt/pve/<storage>/data/jellyreel-clips,mp=/mnt/jellyreel-clips
     ```
  3. Restart the container (the container → **Reboot**; Jellyfin is away for about a minute), then type `/mnt/jellyreel-clips` as the clip folder.
- **Jellyfin in a Proxmox LXC where the hard disk is already a normal folder inside the container:** Proxmox web page → click the Jellyfin container → **Console** → sign in, then type (change the path to yours):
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
2. **☰ menu → Dashboard → JellyReel**, click the **1. Make clips** tab on the left (under **Preview clips**).
3. Tick **Make preview clips**, type the folder's path into **Clip folder**.
4. Under **Libraries to make clips for**, tick the libraries you want. Leave remote or network libraries unticked.
5. Optional: if a folder **inside a ticked library** must never get clips, add it under **Folders that never get clips**, one per line. Libraries you leave unticked are skipped already. The library list comes from Jellyfin itself; a new library shows up here automatically, unticked.
6. Under **Clip sound language**, choose **English** (the default) or **Always the file's default sound**. This matters for files with more than one language (for example Italian and English); a file with no English track uses its own default sound.
7. Click **Save** at the bottom.
8. Click **Make one test clip now**, wait up to 3 minutes, then click **Refresh summary**. You should see **Clips made: 1**.

The summary box shows the space used and free, clips made / still to make / failed / excluded, the size per library, the last run and recent failures. **Rebuild index** tidies up after files were moved or deleted by hand; **Delete these clips** (next to each library) and **Delete all clips** free the space; clips are made again at the next clip-making times.

### Clip list

**☰ menu → Dashboard → JellyReel → Clip list** (tab on the left) shows every clip, 50 per page:

- **Search titles…** finds a title by name; **Show** picks All, Made, Failed, Kept or Skipped.
- **Sort by** orders the whole list (not just the page you see): **Newest made** (default), **Oldest made**, **Title A–Z**, **Title Z–A**, **Size: largest first**, **Size: smallest first** or **Library**. Your choice is remembered in that browser.
- **▶** plays the clip right on the page, so you can check it.
- **☆ Keep** protects a clip: **Delete all clips** and **Delete these clips** leave it alone, and it is not remade even if the video file changes. Click **★ Kept** to undo.
- **Delete** shows two choices under the title: **Delete, make a new one** (a new clip is made at the next clip-making time) or **Delete, never make one** (the title is listed under **Show: Skipped**, with **Allow again** to undo). **Cancel** leaves the clip alone.
- The player stops by itself when you open another tab or leave the settings page.

**Order:** clips are made for all ticked libraries together, **most recently added first**, so a new download gets its clip at the next clip-making time. To put some folders ahead of the rest, list them under **Do these folders first** in the **1. Make clips** tab (for example `/mnt/movies` before `/mnt/tv`).

To keep **one movie or series** without a clip: open it, **⋮ → Edit metadata**, under **Tags** click **+**, type `jellyreel-nopreview`, then **Save**.

The task appears in **Dashboard → Scheduled Tasks → JellyReel → Make preview clips**. It checks every 15 minutes and only works inside the clip-making time (at most 4 hours per time), so you never need to change its schedule; change the hours in JellyReel's settings instead.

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

**A movie or episode plays with sound but a black screen, on the TV or in the phone app (0.7.4 and earlier).** Update to 0.7.5 or later, then fully close and reopen the app. Until then, tick **Safe mode** to watch.

**On the TV, the wide panel opens when moving left and right but not up and down, or never on rows of wide cards (0.7.4 and earlier).** Update to 0.7.5 or later.

**On the TV, the title page's name and buttons sit on the right instead of the left (0.7.4 and earlier).** Update to 0.7.5 or later and check **Hide the poster box on title pages** is ticked (tab **Title pages**).

**When a title page opens, the top stays empty for a moment.** That is on purpose (0.8.3): it stays hidden until JellyReel has finished with it, so you don't see Jellyfin's own layout first. It is usually a fraction of a second and never more than 1.8 seconds.

**On the TV title page there is no audio button.** The audio button shows only when the file has two or more audio tracks. If a file has the language you want as a separate file (two versions of the same movie), use the **version** button instead. With 0.8.2, the button could be missing even with two tracks; update to 0.8.3.

**The festive row disappeared after pressing "Hide this row" (0.8.0 only).** Update to 0.8.1 or later: the button is gone and the row comes back.

**The festive row doesn't show.** It shows only from 3 weeks before a ticked festival until 3 days after, and only when that person can see at least 3 titles that fit. Check **Festive row** is ticked and the festival is ticked in the **Festive row** tab. If you have few matching titles, tag some with `jellyreel-festive-<id>` (for example `jellyreel-festive-cny`); the list is worked out again the next day or when you save the settings. The row sits at a random place among the Home rows, so scroll down to look for it.

**The neat TV title page is missing a box I want (for example the video/audio/subtitle choices).** Untick **Neat title page on the TV** (tab **Title pages**) to get Jellyfin's own top block back. The badges stay if **Quality badges** is ticked.

**A badge is wrong (for example HD on a 4K file).** Badges come from what Jellyfin read from the file. Run **⋮ → Refresh metadata → Replace all metadata** on that title so Jellyfin reads the file again.

**On the TV, moving left and right looks like the row is being dragged, or cards overlap (0.7.5 and earlier).** Update to 0.7.6 or later.

**On the TV, title page text is very big and runs across the whole screen (0.7.5 and earlier).** Update to 0.7.6 or later, with **Hide the poster box on title pages** ticked.

**The TV shows no preview clip.** Check: **2. Play clips** tab → **Play preview clips on the TV** is ticked; the title has a clip (**Clip list** tab, search for it; new titles get theirs at the next clip-making time); the **Wide panel** (for cards) or **Home banner** is on. Then fully close and reopen the TV app.

**A title never gets its clip, and "Make one test clip now" makes the next title instead.** The title is probably on the Skipped list: open **Clip list**, set **Show** to **Skipped**, and click **Allow again** next to it. (Up to 0.7.6, Delete asked a second question where **OK** meant "never make one again".) Titles tagged `jellyreel-nopreview` and folders under **Folders that never get clips** are skipped too.

**A clip plays in the wrong language (for example Italian instead of English).** Clips made before 0.7.5 always used the file's default sound track. Update to 0.7.5, check **1. Make clips → Clip sound language** says **English** and click **Save**. Then, in the **Clip list** tab, click **Delete** on that clip and choose **Delete, make a new one**; it is made again in the chosen language at the next clip-making time. To check which languages a file has, open the title in Jellyfin and look at the **Audio** list.

**The preview plays without sound.** Some TVs refuse to start sound on their own; JellyReel then plays the clip silently rather than not at all. Check **With sound** is ticked and the TV is not muted.

**Clip summary says "Not ready".** The message says why: no folder set, the folder is inside a library, or Jellyfin cannot write there. Jellyfin runs as its own user (`jellyfin`), so that user needs write access to the folder (on Linux: `chown -R jellyfin:jellyfin /path/to/folder`, run on the Jellyfin server).

**I switched off "Make preview clips" and the TV stopped showing previews (0.7.7 and earlier).** In those versions the switch also stopped playing. Update to 0.7.8: it then only stops new clips, and the TV keeps playing the ones already made as long as **2. Play clips → Play preview clips on the TV** is ticked.

**The web shows no preview clips.** They are off on the web by default: tick **2. Play clips → Web → Play preview clips on the web** (0.7.9 or later; also check **In the wide panel** / **In the home banner** in the same section), click **Save settings**, then press **Ctrl+F5**. If a clip plays without sound, click anywhere on the page once; browsers block sound until you do.

**The phone shows no preview clip.** Phones play clips only on a title's page, never on the home screen. Tick **2. Play clips → Phones → Play preview clips on phones** and **On the title page** (0.7.9 or later), click **Save settings**, fully close and reopen the phone app, and open a title that has a clip (see **3. Clip list**). The clip starts silently; tap the speaker button on the picture for sound.

**No clips are being made.** Check that **Make preview clips** is ticked, at least one library is ticked, and the **Clip-making time** is right (server time). If the summary says **4 hours of clip making reached**, the rest continue at the next clip-making time. The summary's **Last run** line says why the last run stopped (window ended, size limit, low disk, nothing to do).

**Some clips failed.** **Recent failures** shows the reason. Failed titles are tried once more at a later clip-making time; **Rebuild index** lets every failed title try again.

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
- **Preview clips:** a scheduled task cuts a short 720p preview from each title at the clip-making time you choose with Jellyfin's own ffmpeg, one at a time at the lowest priority, and records it in a small index file in the clip folder. The clips are served at `/JellyReel/Clip/<id>` to signed-in users only, and only the TV plays them: after a short wait one `<video>` is placed under the panel's or banner's text, and removed as soon as focus moves.

---

## Roadmap

1. ✅ **Phase 1**: plugin base, settings, device detection, theme
2. ✅ **Phase 2**: home banner with a random title, genre boxes and collection boxes
3. ✅ **Phase 3**: series page with season buttons and episode list; poster box hidden on title pages
4. ✅ **Phase 4**: wide focus panel (TV) and hover panel (web)
5. ✅ **Phase 5**: preview clip maker (at the time you choose, per library, own disk folder, storage summary)
6. ✅ **Phase 6**: preview clips on the TV in the focus panel and the home banner, with sound
7. ✅ **Phase 7** (0.8.0): home banner slides, festive row, neat TV title page and quality badges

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

### Big libraries and speed

JellyReel has **no database of its own** and adds nothing to Jellyfin's database. It keeps:

- its **settings** in Jellyfin's normal plugin settings file;
- one small **clip list file**, `jellyreel-clips.json`, in your clip folder. Jellyfin loads it **once** into memory as a lookup table keyed by title, so "does this title have a clip?" is answered instantly, without reading the disk or Jellyfin's database.

What keeps it light with thousands of titles:

- **Home screen and TV:** checking for a clip uses only that in-memory table (no hard-disk check, so a sleeping disk is not woken for every card). The episode → series link is remembered too, so the same card never costs a second database lookup. At most 100 titles per check.
- **Clip list file:** written in one go to a temporary file and then swapped in, so it is never half-written. When many titles are removed at once (for example a whole library), it is written once, 5 seconds after the last removal, not once per title.
- **Clip making:** one run prepares at most 500 titles (more than a 4-hour clip-making time can make); the rest are counted and done in later runs. For a series, only season 1 is read to find episode 1, not every episode.
- **In the browser and TV app:** answers are cached, only one preview plays at a time, and the title page check looks at a limited number of elements a few times per page, never while scrolling.

### Project layout

```
src/Jellyfin.Plugin.JellyReel/
  Plugin.cs                         plugin entry point
  PluginServiceRegistrator.cs       starts background services
  Configuration/                    settings and the settings page
  Api/JellyReelController.cs        serves the script, theme and public settings
  Services/                         File Transformation registration and index.html change
  Clips/                            preview clip maker: scheduled task, ffmpeg, index, storage limits, clean-up
  Festive/FestiveService.cs         festive row: festival dates (to 2036), custom events, matching titles once a day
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
