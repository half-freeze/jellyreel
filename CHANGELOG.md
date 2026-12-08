# Changelog

How releases work: add a new entry at the top (`## <version> - <date>` and bullet points), commit and push.
The new version is tagged automatically when you commit, and GitHub publishes the release with these notes.
Commits that don't add a new version at the top are normal commits; nothing is released.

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
