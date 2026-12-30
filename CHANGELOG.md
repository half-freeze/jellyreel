# Changelog

How releases work: add a new entry at the top (`## <version> - <date>` and bullet points), commit and push.
The new version is tagged automatically when you commit, and GitHub publishes the release with these notes.
Commits that don't add a new version at the top are normal commits; nothing is released.

## 0.8.3 - 2026-12-30

Changes after trying 0.8.2 on the LG TV and a phone.

- Fixed: **TV title page: no audio button** for some titles (for example a Chinese movie whose default track is another language). JellyReel only offered what Jellyfin's hidden audio box held, and the TV app can leave that box empty. The audio, subtitle and version lists now come from the title's own file, so every audio track and subtitle is there.
- Fixed: **TV title page: the subtitle choice sometimes didn't apply**. Jellyfin redraws its audio and subtitle boxes at times (after marking a title watched or favourite, or coming back from playing it), which quietly put them back to the defaults. JellyReel now keeps your choice for each title while the app is open, puts it back whenever Jellyfin redraws its boxes, and writes it in again right before **Play**, **Resume** and play from the beginning.
- Fixed: **TV home banner: the Play and More Info buttons looked cut** at the edges (0.8.2). The white ring and the slight grow of the selected button were being clipped; the text area now has room around it.
- Fixed: **phone title page: the sound button was at the bottom of the picture** and was sometimes hidden. It now sits at the top right of the picture, just below Jellyfin's top bar, and is a little bigger and darker.
- Fixed: **opening a title page showed Jellyfin's own layout for a moment, then JellyReel's** (TV and web). The top of a title page now stays invisible from just before Jellyfin draws it until JellyReel has finished with it, then fades in; the title's picture stays visible meanwhile. If anything takes longer than 1.8 seconds, the page is shown anyway, so it can never get stuck.
- Faster: **title pages open quicker on the TV**. JellyReel asks for the title's details the moment the page opens instead of after a pause, and looks for Jellyfin's buttons every 60 ms instead of every 250 ms.
- Faster: **every page change is handled once**. Jellyfin sends two signals for each page change ("the address changed" and "the page is shown"), and every part of JellyReel did its work twice; the second run also restarted the first.
- Faster: **the left-align pass on title pages** (with **Hide the poster box** ticked) is lighter. It now measures everything first and then makes its changes, instead of taking turns for up to 800 parts of the page, which made the TV redo the layout again and again. It runs as soon as the title is drawn, then once more 1.5 seconds later (it was 3 times at fixed moments, and twice over because of the double signal).
- Changed and faster: **Home is shuffled at set moments instead of on every visit**: when Jellyfin is opened, when you come back from watching something, and when 15 minutes have passed. In between, Home looks the same each time you go back to it (banner titles, which genres and collections show, their pictures, and where the collection and festive rows sit) and loads from memory, so going back to Home asks the server for nothing at all (measured: it was 15 requests on every visit). After watching, the banner and rows are fetched again, so watched titles are up to date.
- Changed: **collection boxes are picked from up to 40 collections** fetched once (it was exactly as many as shown, fetched every visit), so there is more variety from one request.
- Faster: **a title page asks for the title once** (measured: 3 requests went down to 1). The title page, its full-screen picture and the episode list now share one request, and the home banner's badges share it too, so opening a title from the banner doesn't ask again.
- Faster: **the festive row's library scan runs once at a time on the server**. It runs once a day (or after saving the settings); if several TVs or phones open Home at that moment, they now wait for the one scan instead of each starting their own.
- Fixed: two small leaks: the home banner's and the phone festive row's "is it on screen?" watchers kept running after Home was redrawn. They are now stopped with their row.
- Fixed: when the app was opened straight into a title page, the first left-align pass did nothing, so the text moved left only 1.5 seconds later.
- Checked: a new test covers the title page cover (covered before Jellyfin draws, lifted once ready, lifted after 1.8 s if something fails, never on phones, never when JellyReel or both title page options are off) and that a page change is handled once (and still handled on older Jellyfin with only the address signal). All earlier tests give the same results as before.
- Checked: a new title page test covers an empty audio box with two audio tracks in the file, choosing Chinese, Jellyfin wiping or redrawing its boxes, play from the beginning, versions, a series page with no track buttons, and a single-track file. A new phone test checks where the sound button goes. The device tests and the banner, festive and badge tests were also run. A picture of the TV banner with Play selected shows the buttons whole. The real TV and phone still need to be checked after installing.

## 0.8.2 - 2026-12-24

Changes after trying 0.8.1 on the LG TV.

- New: **audio and subtitles on the neat TV title page**. Round buttons for **audio** (headphones), **subtitles** and **version** (only when a title has more than one) sit before **⋯**. Each opens a small list in the middle of the screen: up and down to move, OK to choose, Back to close. The current choice is ticked. A line under the badges shows what will play, for example *Audio: English - Dolby Digital - 5.1 · Subtitles: Off*. The choice is used by **Play**, **Resume** and play from the beginning, exactly like Jellyfin's own audio and subtitle boxes (JellyReel sets those).
- Changed: **TV home banner**: the round **›** button is gone. With **More Info** selected, press **right** on the remote for the next title; with **Play** selected, press **left** for the one before. Up and down work as before.
- Fixed: **long or tall titles in the home banner** were cut off at the top. The text now stacks from the bottom of the banner, a tall logo shrinks to the space there is, and a long name without a logo gets a smaller size.
- Fixed: **while a banner clip plays**, the logo stayed in the middle and the buttons became tiny. Now the details, badges and synopsis fold away and the logo shrinks into the bottom-left corner, just above the buttons, which keep their size (TV and web).
- Changed: **TV festive row**: no ‹ › buttons (they are for the mouse, so they stay on the web). Press **right** or **left** on the remote to move along the cards; the row slides so the card you are on sits at the left, and focus stays in the row at either end.
- Changed: **TV festive row cards are bigger**: two cards on screen instead of about two and a half, with a bigger logo and text.
- Checked: the title page test (audio and subtitle buttons, the list, up/down, OK, Back, a version button appearing when Jellyfin adds versions, no subtitle button when there are none, Play still pressing Jellyfin's Play), the banner test (right and left on the remote, up left to Jellyfin), the festive row test (right and left on the remote, staying in the row at the ends), the device tests and the settings page test. Pictures of the TV banner (normal and with a clip playing), the TV festive row and the TV title page with the subtitle list were checked. The real TV still needs to be checked after installing.

## 0.8.1 - 2026-12-21

Changes after trying 0.8.0.

- New: **quality badges in the home banner** (TV, web and phones), under the title's details: 4K or HD, HDR / HDR10+ / Dolby Vision, Dolby Atmos / 7.1 / 5.1, CC, SDH, AD. They follow the **Quality badges** tick box in **Title pages**.
- New: **phones play the festive row's clips**. On phones the festive row is now one tall card with a peek of the next, showing the title's poster, logo, details and tagline. The card in the middle of the screen plays its clip by itself, without sound at first (speaker button at the top right). Swipe to the next card and that one plays; scrolling the row off the screen stops it. New tick box **On the festive row's big cards** under **Phones** in **2. Play clips** (on by default). Phones still never play a clip on ordinary cards.
- New: **‹ ›** buttons next to the festive row's name move one card at a time (TV and web; phones swipe). They grey out at the start and end of the row.
- Removed: the festive row's **Hide this row** button, because a hidden row could not be brought back. A row hidden in 0.8.0 shows again after updating. To switch the row off for everyone, untick it in the **Festive row** tab.
- Changed: the festive row always goes to a **random place among the Home rows** (a new place each visit, never at the very top). The **Where the row goes** setting is gone. It shares the collection row's random placing and the two are not put next to each other when there is a choice.
- Changed: **Also pick titles with** (under each festival) is now a list of labels. Type a genre, tag, studio or word, then click **Add** (or press Enter). Each shows as a label with a count; click a label to change it, **×** to remove it. The same one can't be added twice. Anything already saved in 0.8.0 is kept.
- Changed: **Your own events** use a form instead of one line per event: Name, **Show from**, **Show until**, **Every year**, and labels for what picks its titles, then **Add event**. Events are listed with their dates and their tag, with **Edit** and **Delete**. The form checks for a missing name or date, "until" before "from", and two events with the same name. Events saved in 0.8.0 are kept.
- Changed: the **Genre boxes** and **Collection boxes** tabs are one tab, **Genre & collection boxes**, with matching headings for its two parts.
- Changed: JellyReel's blocks above the home rows: banner, genre boxes, collection boxes (if fixed at the top). The festive row is no longer one of them.
- Checked: the device tests (TV, web and phone), the banner, badge and festive row tests, and the settings page test (164 checks: every tick box, field, list, label and event form loads, saves and comes back after reopening the page, and every menu button opens its own tab). The real TV and phone still need to be checked after installing.

## 0.8.0 - 2026-12-21

A bigger release: slides in the home banner, a festive row, a neat TV title page and quality badges.

- New: the **home banner** slides through **5 to 10 titles** (new setting **How many titles the banner slides through**, default 5). Each slide plays its own clip and moves to the next title when the clip ends; a title without a clip stays for **Seconds per slide when a title has no clip** (0 = 10 seconds). Dots show which title you are on. **TV**: a round **›** button on the right of the banner moves to the next title, and focus stays on the same button when the title changes. **Web**: **‹ ›** arrows when the mouse is over the banner, and clickable dots. **Phones**: swipe left or right, or tap a dot. The banner waits while it is off screen, and on the TV while you are down in the rows.
- New: **phones play the home banner's clip** (new tick box **In the home banner** under **Phones** in **2. Play clips**, on when phone clips are on). It always starts without sound, with the speaker button at the top right. Phones still never play a clip on a card.
- New: once you turn a phone clip's sound on with the speaker button, it stays on for the next clips until the app is closed.
- New: **Festive row** (new tab **Festive row**): big cards, about two and a half on screen, for the festival that is coming. It shows from 3 weeks before until 3 days after: Christmas, New Year, Chinese New Year, Thaipusam, Ramadan and Hari Raya Aidilfitri, Hari Raya Haji, Deepavali (ticked by default), and Halloween and Valentine's Day (tick them if wanted). Dates are built in up to 2036. **How many big cards**: 5 to 10 (default 5). **Where the row goes**: right under the banner, or under the genre and collection boxes. **Your own events**: one per line, `Name | from | to | words`.
  - Titles are matched once a day on the server, with words in English, Malay and Chinese, in the name, genres, tags and synopsis. Halloween also uses the Horror genre and Valentine's Day the Romance genre. Saving the settings works the list out again. A title can be put in by hand with the tag `jellyreel-festive-<id>` (for example `jellyreel-festive-raya`); tagged titles come first.
  - **Also pick titles with**: a box under each festival where you add your own genres, tags, studios or words (comma-separated), for example `Family, Hallmark, snow` for Christmas. A title counts when one of them is its genre, tag or studio, or appears in its name or synopsis. Your own events' words work the same way.
  - Each person only sees titles their own account may see, and the row shows only with at least 3 of them. **Hide this row** hides it on that device until the next festival.
  - TV: the clip plays on the card that has focus; web: when the mouse rests on a card (both follow **In the wide panel**). Phones: picture only.
  - Titles of the coming festival get their clips made first.
- New: **Neat title page on the TV** (tab **Title pages**, on by default). One tidy block at the bottom left has the logo; the type, genres and age rating; the synopsis; the year and length with quality badges; a big **Play** pill that says **Resume** when you are part way through; and round buttons for play from the beginning, favourite, watched, trailer and more. **Starring** sits on the right. The buttons press Jellyfin's own, so resume, menus and trailers work as before. Episodes, cast and the rows below stay Jellyfin's. Untick it to get Jellyfin's top block back.
- New: **Quality badges** on title pages on the TV, web and phones (tab **Title pages**, on by default): **4K** or **HD**, **HDR** / **HDR10+** / **Dolby Vision**, **Dolby Atmos** / **7.1** / **5.1**, **CC**, **SDH** and **AD**, read from the file. For a series they come from its first episode.
- Changed: JellyReel's blocks above the home rows always come in the same order, whichever loads first: banner, festive row (if under the banner), genre boxes, collection boxes (if fixed at the top), festive row (if under the boxes).
- Changed: the settings **Overview** shows the number of banner slides, the festive row and the title page switches.
- Checked: every tab of the settings page was rendered and tested. Every tick box, field, list and button loads its saved value, saves and comes back after reopening the page, and every menu button opens its own tab. The device tests were run for every old and new tick box on TV, web and phone. The real TV still needs to be checked after installing.

## 0.7.10 - 2026-12-14

- Changed: **2. Play clips** has one section per kind of device — **TV**, **Web** and **Phones** — each with its own tick boxes: Play preview clips, With sound, and where clips play (TV and web: In the wide panel, In the home banner; phones: On the title page). The two delays sit in a **For all devices** section. New: separate **With sound** for the web and for phones, **In the wide panel** / **In the home banner** for the web, and **On the title page** for phones. The TV keeps its existing settings.
- Fixed: on the settings page, the description under a tick box sat beside it instead of under it (seen in **2. Play clips**). Descriptions now sit under their tick box, lined up with its text, on every tab. The library tick lists (Home banner, 1. Make clips) now match the other tick boxes.
- New: **Sort by** in the **Clip list**: Newest made, Oldest made, Title A–Z / Z–A, Size largest / smallest first, Library. Sorted on the server over the whole list, so every page follows the order; the choice is remembered in the browser.
- Fixed (web): a poster card's preview clip showed only about a third of the clip, because the panel was tall. With web clips on, a poster card now opens into a wide panel, like on the TV.
- Fixed (web): while a clip plays in the wide panel, the big logo or title shrinks into the corner and the dark fade gets lighter, so the clip can be seen.
- Changed (web): the picture behind a title page is centred and fills the width, matching the centred name and buttons; it darkens only towards the bottom. The TV keeps the picture on the right.
- Checked: every tab of the settings page was rendered and every tick box, field, list and button tested: each one loads its saved value, saves, comes back after reopening the page, and (for the tick boxes) actually switches its feature on the TV, web or phone.

## 0.7.9 - 2026-12-12

- Fixed: on the TV, the home banner's preview clip kept playing after moving down to the genre boxes or a row, because part of the banner was still on screen. The clip now plays only while focus is on the banner (or the menu bar above it) and stops as soon as focus moves down; moving back up to the banner starts it again.
- New: preview clips on the web. Tab **2. Play clips** (renamed from "2. Play clips on TV") has a new tick box **Play preview clips on the web** (off by default). When ticked, a browser on a computer plays clips in the wide panel when the mouse rests on a card, and in the home banner while it is on screen, with the same one-clip-at-a-time rule and the same title shrink. Browsers may start a clip without sound until you have clicked on the page.
- New: preview clips on phones, Netflix-style. New tick box **Play preview clips on phones** (off by default) in **2. Play clips**. Phones never play clips on the home screen; when you open a movie or series, its clip plays in the picture at the top of the title page. It starts silently (phones' rule) with a speaker button on the picture to turn sound on, and stops when you scroll down past the picture or leave the page.

## 0.7.8 - 2026-12-11

- Faster with big libraries (JellyReel has no database of its own; its clip list lives in memory):
  - Checking whether a card has a preview clip (home screen, TV panel, banner) now uses only the in-memory clip list: no file check on the hard disk for every card, so a sleeping disk is not woken up. The full file check still happens when a clip is played.
  - The episode → series link used for those checks is remembered, so the same card never costs a second lookup in Jellyfin's database.
  - When many titles are removed at once (for example a whole library), the clip list file is written once, 5 seconds after the last removal, instead of once per title. A pending write is saved when Jellyfin shuts down.
  - One clip-making run prepares at most 500 titles (more than a 4-hour clip-making time can make); the rest are still counted and done in later runs. "Make one test clip now" prepares only one.
  - Finding a series' first episode reads only season 1, not every episode of a long series.
- README: new section "Big libraries and speed" under How it works.
- Changed: the two clip tabs are renamed and explained, because "TV previews" sounded like Live TV and people mixed the two up. Under **Preview clips** in the settings menu they are now **1. Make clips** (the server makes the clips), **2. Play clips on TV** (the TV plays them) and **3. Clip list**. Both tabs start with a short explanation of the two steps.
- Fixed: on the TV, when the home banner's clip started while **Play** had focus, the page scrolled up a little and cut off the top of the banner and the menu bar. While the banner has focus, the page now stays at the very top.
- Changed: TV title pages show the title logo on the left, above the name, details and buttons (like the home banner), instead of in the middle of the picture. The original-language name and the details line start at the same left edge.
- Changed: the home banner's preview clip on the TV now plays only while the banner is on screen: scrolling down to the rows stops it (no more sound from a banner you can't see), and it starts again when you scroll back up, unless the wide panel is about to play a clip.
- Changed: switching off **Make preview clips** now only stops new clips from being made. Clips already made keep playing on the TV (until 0.7.7 the TV stopped playing them too). To stop the TV playing clips, untick **Play preview clips on the TV** in **2. Play clips on TV**.

## 0.7.7 - 2026-12-10

- Fixed: deleting a clip in the Clip list asked a second OK/Cancel question where **OK** meant "never make one again", so titles landed on the Skipped list by accident and "Make one test clip now" then went on to the next title. Delete now shows two plain choices under the title: **Delete, make a new one** or **Delete, never make one** (plus Cancel). A title already on the Skipped list by mistake: **Show: Skipped → Allow again**.
- Fixed: a clip playing in the Clip list kept playing (with sound) after opening another tab or leaving the settings page. It now stops and is unloaded.

## 0.7.6 - 2026-12-10

- Fixed: on the TV, moving left and right along a row looked as if the cards were being dragged, and cards sometimes overlapped with a gap beside them (mostly posters, sometimes wide cards). JellyReel slid the cards next to the wide panel out of the way and slid them back when focus moved on, at the same moment Jellyfin scrolled the row. The cards now stay where they are and the panel simply lies over the next card or two, so only Jellyfin's own smooth scrolling moves the row.
- Changed: TV title pages are laid out like Netflix: the name, details, buttons, synopsis and the video/sound/subtitle and director/genre boxes stay in the left half of the screen (46%), over the picture's dark side. The name is smaller (a long series name no longer fills the screen), the episode name below it too, and the synopsis shows at most four lines. The details line no longer sits further right than the name.

## 0.7.5 - 2026-12-10

- Fixed: playing a movie or episode showed a black screen with sound, on the TV and in the phone apps. TVs and the phone apps draw the film behind the web page, and Jellyfin's video page makes the page see-through for it; JellyReel's dark page colour stayed on top. During playback all of JellyReel's backgrounds (and its title picture, panel and previews) now step aside.
- Fixed: on the TV, moving up or down to a poster did not open the wide panel (left and right did). Moving up or down scrolls the page while the panel is still waiting to open, and that scroll threw the wait away for good. The panel now opens once the scrolling stops, if the card is still focused.
- Fixed: rows of wide (landscape) cards never opened a bigger panel, for the same reason: on those rows every move left or right scrolls the row. They now open, and grow about 35% instead of 20%, so the focused title clearly stands out.
- Changed: while a preview clip plays (focus panel and home banner on the TV), the logo or title shrinks into the bottom-left corner, the synopsis fades out and the dark fade gets lighter, so the clip can be seen.
- Changed: genre and collection box names on the TV are smaller (normal text size, at most two lines). Jellyfin's TV layout already uses big text, so they were too big for the boxes.
- New: **Clip sound language** (tab Preview clips). Files with more than one language (for example Italian and English) used to get a clip with the file's default sound, often not the one you watch. Choose English (default) or the file's default sound; a file without English still uses its default. Language labels such as "en", "eng" and "English" count as the same, and commentary tracks are avoided. Clips already made keep their sound: delete one in the Clip list (answer Cancel to "never again") to have it made again.
- Fixed: on TV title pages with the poster hidden, the name, buttons and synopsis stayed on the right. JellyReel now also checks the real page and pulls any large left gap in to the left edge (also when the full-screen picture is off).

## 0.7.4 - 2026-12-09

- Fixed: on title pages (web and TV) the top of the picture, behind the logo, buttons and description, was still covered by a dark block that scrolled with the page. That was the page body's own dark colour: the body only reaches as far as the page's normal content, about the top 430 px. It is now see-through on title pages, so the whole picture shows.
- Fixed: the collection row was always drawn right under the genre boxes, however often Home was reloaded. Home Screen Sections arranges its rows on screen with a separate order number (CSS `order`), not by their place in the page code; JellyReel's row had no number, so the browser always drew it first. The row now takes the order number of the place it was given, so it really appears at a random place among the rows (never directly under the genre boxes). As Home finishes loading, JellyReel also checks the row's place on screen again and moves it down if needed.

## 0.7.3 - 2026-12-09

- Fixed: title pages on the web (and TV) still showed no picture in 0.7.2. The picture was drawn, but Jellyfin's own background layer, which JellyReel paints dark, lay on top of it. That layer is now see-through on title pages.
- Fixed: the collection row still landed at the top. Home Screen Sections keeps a loading spinner and a hidden row (0 px tall) above its visible rows; JellyReel counted them as rows. Only visible rows count now, so the row really lands at a random place after the first visible row.

## 0.7.2 - 2026-12-09

- Fixed: on the web, title pages (movies, series, collections) had no picture behind them: JellyReel dims Jellyfin's own background picture on every page so cards stand out on Home, and that also hid it on title pages. The full-screen title picture now works on the web as well as the TV (setting renamed "Full-screen picture behind title pages (TV and web)"). Phones keep Jellyfin's own header picture.

## 0.7.1 - 2026-12-09

- Fixed: clips did not play (on the TV and with ▶ in the Clip list). JellyReel passed the sign-in key the old way (`api_key`), which Jellyfin 12 ignores unless legacy sign-in is switched on; it now uses `ApiKey`.
- Fixed: the collection row still always appeared right under the genre boxes. With Home Screen Sections the Home rows sit inside an extra box, so JellyReel saw only one row. It now finds the rows at any depth and puts the collection row at a random place among them (never directly under the genre boxes; choose "Always under the genre boxes" for that).
- Changed: wording now that clips can be made at any time of day: the tab is "Preview clips (made at the time you choose)", the switch is "Make preview clips", and messages say "at the next clip-making time" instead of "night".

## 0.7.0 - 2026-12-09

- New: phase 6, preview clips on the TV. When a card stays focused, its clip plays inside the focus panel after 2.5 seconds, under the title and synopsis; the home banner plays its clip after 3 seconds (and does not change title while it plays). With sound, which can be switched off. Only one clip plays at a time, and it stops the moment focus moves, the page changes or the app goes to the background; the TV's video memory is freed straight away. Titles without a clip just show their picture, and the TV asks once per title whether a clip exists, so it never requests a missing one. Web and phones never play clips. New "TV previews" tab: on/off, sound, panel, banner, and both delays.
- Changed: the settings page now has tabs down the left side, like Jellyfin Enhanced: Overview, General & devices, Theme, Home banner, Genre boxes, Collection boxes, Title pages, Wide panel & TV cards, Preview clips, and Help & releases. The Overview shows at a glance what is on or off (click a card to jump to it) with quick actions; a search box finds any setting across all tabs; the Save button stays at the bottom of the screen; the page remembers the last tab. On narrow screens the tabs become a row at the top.
- New: a **Clip list** tab with every clip JellyReel has made: search by title, show all / made / failed / kept / skipped, play a clip right on the page, **Keep** a clip (bulk deletes leave it alone and it is not remade) or **Delete** it (made again on a coming night, or never again if you choose; undo under "Skipped"). 50 titles per page.
- Changed: clip making now works through all ticked libraries together, most recently added titles first, so new downloads get their clip on the first night. New optional setting "Do these folders first" (for example /mnt/movies) puts those folders ahead of the rest.
- Changed: clip making now also waits while a Jellyfin backup (or trickplay, chapter images, keyframes or a library scan) is running, not only Intro Skipper. The list is a new setting, "Pause while these Jellyfin tasks run" (words from the task name, one per line), and the summary shows which task it is waiting for.
- Changed: the clip-making time is now any "from / to" time of day you choose (for example 02:00-04:00, or 12:00-14:00 when nobody watches), and clip making works at most 4 hours per time however long the time is, so Jellyfin is never busy with it for long. The summary shows the time and how much of the 4 hours was used. The task now checks every 15 minutes (was hourly), so a chosen start time is kept to within 15 minutes; it ends at once outside the time.
- Faster: titles that already have a clip are skipped without looking up their episodes again.
- Fixed: the "Folders that never get clips" box showed as a plain white box with no name. It now has its name, the dark style and a note that it is only needed for folders inside a ticked library.
- Fixed: the per-library "Delete these clips" button in the clip summary showed as a blank white box with invisible text.
- Docs: Proxmox LXC steps for the clip folder corrected (a separate mount point added with `pct set`, because a new folder under `/mnt` in the container would be on the container's system disk).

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
