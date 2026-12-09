# Changelog

How releases work: add a new entry at the top (`## <version> - <date>` and bullet points), commit and push.
The new version is tagged automatically when you commit, and GitHub publishes the release with these notes.
Commits that don't add a new version at the top are normal commits; nothing is released.

## 0.6.0 - 2026-12-09

- New: phase 5, the preview clip maker. Each night JellyReel cuts a 25-30 second clip (720p, H.264, stereo AAC, ready to stream) from every movie, and from episode 1 of every series, with Jellyfin's own ffmpeg. One clip at a time, at the lowest priority, with a 3-minute limit per clip and one retry; only inside the night window (default 02:00-06:00) and never while Intro Skipper is scanning. HDR titles are tone-mapped to normal colours. After the first nights only new titles are processed; a replaced file gets a new clip and a deleted title loses its clip.
- New: clip settings: on/off, clip folder (on the hard disk; refused if it is inside a library folder), libraries (none ticked = no clips), folders to skip (for example /mnt/remote_media), the `jellyreel-nopreview` tag for single titles, clip length, night window, size limit (20 GB) and low-disk stop (50 GB free).
- New: clip storage summary on the settings page: space used and free, clips made / still to make / failed / excluded, per library, last run and recent failures, with buttons to make one test clip, rebuild the index, delete one library's clips or delete all.
- New: the scheduled task "Make preview clips" (Dashboard → Scheduled Tasks → JellyReel). The TV starts playing the clips in phase 6.
- New (TV): Netflix-style title pages. The title's picture fills the screen on the right and fades into the dark background on the left, where the name, buttons and synopsis now sit. Collections without a picture of their own borrow one from a title inside them. The picture is drawn once on its own layer, so scrolling stays smooth. Setting: "TV: full-screen picture behind title pages" (on).
- Fixed (TV): title pages showed a faded, half-dark background with no picture, because JellyReel dimmed Jellyfin's backdrop on every page.
- Fixed (TV and web): with the poster box hidden, the name, buttons and synopsis floated in the middle of the screen (Jellyfin keeps the left third free for the poster). They now start at the left edge; on the TV the text column is about half the screen wide.
- Fixed (TV): row titles on Home ("Continue Watching", "Next Up", "Genres" and the rest) sat further left than their cards. They now line up.
- Fixed (TV): the focus panel opened only now and then. It tried to open while Jellyfin was still sliding the row into place, and it ignored rows made by plugins such as Home Screen Sections. It now waits until the card has settled, and works in every horizontal row.
- Changed (TV): the focus panel is now bigger and Netflix-like. A portrait poster opens into a wide landscape picture; a landscape card grows about 20%. The logo, details and two lines of synopsis sit inside the picture over a dark fade, so they no longer spill over the row below.
- Fixed (TV): "Hide titles under cards on TV rows" now also works in rows made by plugins such as Home Screen Sections.
- New (TV): bigger cards in rows, so about two rows fit on screen like Netflix. Setting: "TV: card size in rows" (Large, Extra large, or Jellyfin's own size); default Large.
- Docs: new "Set up JellyReel" guide in the README walking through every part of the settings page (devices, theme and card size, banner, genre boxes, collection boxes, title pages, wide panel, preview clips), and a "Where the clips are stored" section with how to find the movie folder's path and create the clip folder (Proxmox LXC, Docker, Linux, Windows).
- Docs: after installing, updating or restarting, JellyReel takes about 2-3 minutes to appear; this is now in the install steps and Troubleshooting.

## 0.5.4 - 2026-12-08

- Faster Home: the genre boxes made one random search of the whole library per box (up to 10 at once, while Jellyfin was loading its own rows). Their pictures now come from a single search, and the genre and collection searches ask the server for less (no watched status, only the picture types needed).
- Tighter card spacing on the web: the gap between posters now follows the "Gap between cards" setting (default 8 px) on the web as well as the TV, and wins over wider spacing set by themes in Custom CSS.

## 0.5.3 - 2026-12-08

- Fixed: on the web and TV, collection pages showed only the headings ("Movies", "Series") with no titles, and the cast and "More like this" rows on title pages could be missing too. The "Hide the poster on title pages" setting hid every card in the top part of the page instead of only the poster.
- Fixed: the collection row always appeared right under the genre row. JellyReel placed it before Jellyfin had finished adding its rows (they arrive one by one). It now waits until the rows have settled, then picks a random place among all of them, on web, phone and TV.
- Fixed: the genre and collection rows were not lined up with Jellyfin's rows (titles and boxes started at the screen edge). They now use Jellyfin's own side spacing on every device.
- Changed: on the web, hovering a portrait poster now opens an enlarged panel like the landscape one, with the portrait poster on top and the details and buttons below it.

## 0.5.2 - 2026-12-08

- Fixed: in 0.5.0 and 0.5.1 nothing from JellyReel appeared in the apps (no banner, boxes, panel or theme). The fix for the blank pages changed how JellyReel asked File Transformation for Jellyfin's start page, and File Transformation then skipped JellyReel because other plugins (Jellyfin Enhanced, Home Screen Sections) already use the plain name. JellyReel uses the same plain name again, and now checks the file itself: it only adds its line to a real web page, never to Jellyfin's script files, so the blank pages from 0.4.0 stay fixed.
- Fixed: Jellyfin's Revision History now lists every JellyReel version, not only the newest.
- Changed: clearer wording for the banner's library choice in Settings.

## 0.5.1 - 2026-12-08

- New: collection boxes on Home, in their own row (never mixed with the genre boxes). Random collections from this server, each with a picture; choosing one opens the collection. The row is hidden when the server has no collections. By default it appears at a random place among the Home rows on each visit; it can also be fixed under the genre boxes.
- Settings: collection boxes on/off, how many (1 to 10), where the row goes, pictures on/off. The genre box limit is now 1 to 10.
- Fixed: a title page could stop loading its episode list if Jellyfin returned no details for the title.

## 0.5.0 - 2026-12-08

- Fixed: title pages, library pages and the login page were blank (also "More Info" on the banner). JellyReel's script line was being added to Jellyfin's page files whose names contain "index-html", not only to index.html. It now matches index.html only, and never changes a file without a </head>.
- Fixed: button text was invisible on blue buttons (for example the plugin's Settings button), and the sidebar and card titles turned blue. JellyReel no longer recolours links.
- New: genre boxes on Home, below the banner: 5-6 genres picked at random from this server's own genres on each visit, each with a picture from a random title; choosing one opens Jellyfin's list for that genre. Settings: on/off, number of boxes, pictures on/off.
- Changed: on the web, hovering a portrait poster now shows the details inside the poster's own outline instead of a wider pop-up over the neighbouring posters. Landscape cards keep the wider panel.
- New: JellyReel appears in the Dashboard's left menu, and has a logo in the plugin catalog.
- Fixed: the Play symbol showed as a blue emoji on iPhone.

## 0.4.0 - 2026-12-08

Phases 2, 3 and 4 (released together).

- Home banner with a random movie or series. TV: large framed banner. Web: wide banner. Phone: poster card with Play and My List. Picks titles through the signed-in person's account, so parental limits and hidden libraries are respected. Settings: on/off, unwatched only, change title every N seconds, which libraries.
- Series pages: episode list with season buttons in place of the "Seasons" row, opening on the season of the next episode to watch; long seasons show 30 episodes at a time. Choosing an episode plays it. The poster box on title pages is hidden on TV and web.
- Wide panel: on the TV, a focused card opens a panel about half the screen wide (Netflix size, 21:9 or 16:9 in settings) with synopsis, and the cards to its right slide over. On the web, resting the mouse on a card opens a floating panel with Play, My List and More Info. Titles under cards are hidden on TV rows.
- README: Install now follows "What it looks like". New CONTRIBUTING.md (update checklist, testing, what not to do) and docs/where-is-what.md (map of every file).

## 0.1.1 - 2026-12-08

- Releases are now automatic: a new version at the top of CHANGELOG.md is tagged when you commit, and pushing publishes the release.
- Release notes on GitHub and in Jellyfin's plugin catalog come from this file.

## 0.1.0 - 2026-12-08

- Phase 1: plugin base, settings page, safe mode, device detection.
- Theme for TV, web and phone in Jellyfin blue and purple, tight card spacing, no blur on TV.
