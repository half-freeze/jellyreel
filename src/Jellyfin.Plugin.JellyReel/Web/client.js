/*
 * JellyReel client: runs inside Jellyfin's web screens (LG / Samsung TV apps, phone apps, browsers).
 * Loaded by the JellyReel server plugin through File Transformation.
 *
 *   Phase 1  device detection + theme
 *   Phase 2  home banner with a random title, genre boxes, collection boxes
 *   Phase 3  title pages: episode list with season picker, poster hidden
 *   Phase 4  wide focus panel (TV) and hover panel (web)
 *
 * Plain ES2017 so older TV browsers (Tizen, older webOS) can run it: no ?. or ??, no modules.
 * Does nothing when the plugin is disabled, in safe mode, or switched off for this device.
 * Add ?jellyreel=off to the page address to skip it once for testing.
 */
(function () {
  'use strict';

  if (window.JellyReel && window.JellyReel.loaded) {
    return;
  }

  var BASE = '../JellyReel/';
  var state = {
    loaded: true,
    version: null,
    device: null,
    config: null
  };
  window.JellyReel = state;

  function log() {
    if (state.config && state.config.debugLogging && window.console) {
      var args = Array.prototype.slice.call(arguments);
      args.unshift('[JellyReel]');
      console.log.apply(console, args);
    }
  }

  function skippedByUrl() {
    try {
      return /[?&#]jellyreel=off\b/.test(window.location.href);
    } catch (e) {
      return false;
    }
  }

  // ---- Shared helpers ---------------------------------------------------------
  function api() {
    return window.ApiClient && typeof window.ApiClient.getCurrentUserId === 'function' ? window.ApiClient : null;
  }

  function hash() {
    return window.location.hash || '';
  }

  function onHome() {
    return /^#!?\/(home(\.html)?)?(\?|$)/.test(hash());
  }

  function detailsId() {
    var m = /^#!?\/details\?(?:.*&)?id=([^&]+)/.exec(hash());
    return m ? decodeURIComponent(m[1]) : null;
  }

  function visiblePage() {
    var pages = document.querySelectorAll('.page:not(.hide)');
    return pages.length ? pages[pages.length - 1] : null;
  }

  // Poll briefly for one element instead of watching the whole page: cheaper on TVs.
  function waitFor(find, ms, done) {
    var start = Date.now();
    (function tick() {
      var found = find();
      if (found) { done(found); return; }
      if (Date.now() - start < ms) { setTimeout(tick, 250); }
    })();
  }

  // TV: while the home banner has focus, the page stays scrolled to the very top, so the whole
  // banner and the menu bar show. (0.7.7: when the banner's clip started, the TV scrolled the
  // page up a little to keep the focused Play button in view, cutting off the top.)
  function keepBannerTop(box) {
    if (!box || state.device !== 'tv' || !box.contains(document.activeElement)) { return; }
    [0, 250, 600].forEach(function (ms) {
      setTimeout(function () {
        if (!document.body.contains(box) || !box.contains(document.activeElement)) { return; }
        var node = box.parentElement;
        while (node && node !== document.body) {
          if (node.scrollTop > 0) { node.scrollTop = 0; }
          node = node.parentElement;
        }
        var root = document.scrollingElement || document.documentElement;
        if (root && root.scrollTop > 0) { root.scrollTop = 0; }
      }, ms);
    });
  }

  // Each device has its own "with sound / wide panel / home banner (phone: title page)" tick
  // boxes since 0.7.10. The TV keeps the older setting names.
  function deviceClip() {
    var c = state.config || {};
    if (state.device === 'web') {
      return { sound: c.previewWebSound !== false, panel: c.previewWebPanel !== false, banner: c.previewWebBanner !== false };
    }
    if (state.device === 'phone') {
      return { sound: c.previewPhoneSound !== false, panel: false, banner: c.previewPhoneBanner !== false, details: c.previewPhoneDetails !== false, festive: c.previewPhoneFestive !== false };
    }
    return { sound: c.previewSound !== false, panel: c.previewPanel !== false, banner: c.previewBanner !== false };
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
  }

  // JellyReel's blocks above Jellyfin's Home rows always come in this order, whichever loads
  // first: banner, genre boxes, collection boxes (when fixed at the top). Then Jellyfin's rows.
  var ABOVE_ROWS = ['jr-banner', 'jr-genres', 'jr-collections'];
  function aboveRank(node) {
    for (var i = 0; i < ABOVE_ROWS.length; i++) {
      if (node.classList && node.classList.contains(ABOVE_ROWS[i])) { return i; }
    }
    return -1;
  }
  function placeAboveRows(page, node, container) {
    var mine = aboveRank(node);
    var kids = page.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i] === container) { break; }
      if (kids[i] !== node && aboveRank(kids[i]) > mine) { page.insertBefore(node, kids[i]); return; }
    }
    page.insertBefore(node, container);
  }

  function removeAll(selector) {
    var list = document.querySelectorAll(selector);
    for (var i = 0; i < list.length; i++) {
      if (list[i].parentNode) { list[i].parentNode.removeChild(list[i]); }
    }
  }

  // Image address on the Jellyfin server. type: Primary, Backdrop, Logo, Thumb.
  function imageUrl(item, type, maxWidth) {
    var a = api();
    if (!a || !item) { return null; }
    var id = item.Id;
    var tag;
    var path;
    if (type === 'Backdrop') {
      if (item.BackdropImageTags && item.BackdropImageTags.length) {
        tag = item.BackdropImageTags[0];
      } else if (item.ParentBackdropItemId && item.ParentBackdropImageTags && item.ParentBackdropImageTags.length) {
        id = item.ParentBackdropItemId;
        tag = item.ParentBackdropImageTags[0];
      } else {
        return null;
      }
      path = 'Items/' + id + '/Images/Backdrop/0';
    } else if (type === 'Logo' && !(item.ImageTags && item.ImageTags.Logo) && item.ParentLogoItemId && item.ParentLogoImageTag) {
      id = item.ParentLogoItemId;
      tag = item.ParentLogoImageTag;
      path = 'Items/' + id + '/Images/Logo';
    } else {
      if (!item.ImageTags || !item.ImageTags[type]) { return null; }
      tag = item.ImageTags[type];
      path = 'Items/' + id + '/Images/' + type;
    }
    return a.getUrl(path, { maxWidth: Math.round(maxWidth), tag: tag, quality: 85 });
  }

  function runtimeText(ticks) {
    if (!ticks) { return ''; }
    var mins = Math.round(ticks / 600000000);
    return mins >= 60 ? Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm' : mins + 'm';
  }

  function metaLine(item) {
    var parts = [];
    if (item.Type === 'Episode') {
      if (item.ParentIndexNumber != null && item.IndexNumber != null) {
        parts.push('S' + item.ParentIndexNumber + ':E' + item.IndexNumber);
      }
    } else {
      parts.push(item.Type === 'Series' ? 'Series' : 'Movie');
    }
    if (item.Genres && item.Genres.length && item.Type !== 'Episode') { parts.push(item.Genres.slice(0, 2).join(', ')); }
    if (item.ProductionYear) {
      var year = String(item.ProductionYear);
      if (item.Type === 'Series') {
        if (item.Status === 'Continuing') { year += ' - Present'; }
        else if (item.EndDate) { year += ' - ' + String(item.EndDate).slice(0, 4); }
      }
      parts.push(year);
    }
    if (item.Type === 'Series' && item.ChildCount) {
      parts.push(item.ChildCount + (item.ChildCount === 1 ? ' season' : ' seasons'));
    } else if (item.RunTimeTicks) {
      parts.push(runtimeText(item.RunTimeTicks));
    }
    if (item.OfficialRating) { parts.push(item.OfficialRating); }
    return parts.join('  ·  ');
  }

  function openDetails(item) {
    var a = api();
    var serverId = a && typeof a.serverId === 'function' ? a.serverId() : '';
    window.location.hash = '#/details?id=' + encodeURIComponent(item.Id) + (serverId ? '&serverId=' + encodeURIComponent(serverId) : '');
  }

  // Play: open the title's page and press its own Play button, so playback goes through
  // Jellyfin's normal player (resume, audio and subtitle choices all apply).
  var pendingPlayId = null;
  function play(item) {
    pendingPlayId = item.Id;
    openDetails(item);
    waitFor(function () {
      var page = visiblePage();
      if (!page || pendingPlayId !== item.Id || hash().indexOf(item.Id) < 0) { return null; }
      return page.querySelector('.btnPlay:not(.hide)');
    }, 8000, function (btn) {
      pendingPlayId = null;
      btn.click();
    });
  }

  function toggleFavourite(item, button, labels) {
    var a = api();
    var fav = !(item.UserData && item.UserData.IsFavorite);
    a.updateFavoriteStatus(a.getCurrentUserId(), item.Id, fav).then(function () {
      item.UserData = item.UserData || {};
      item.UserData.IsFavorite = fav;
      button.textContent = fav ? labels[1] : labels[0];
    });
  }

  // Item details, kept in memory for the session (up to 150 titles).
  var itemCache = {};
  var itemCacheOrder = [];
  // 0.8.3: parts of JellyReel that ask for the same title at the same moment (the title page,
  // its picture and the episode list) share one request instead of sending three.
  var itemPending = {};
  function getItem(id) {
    if (itemCache[id]) { return Promise.resolve(itemCache[id]); }
    if (itemPending[id]) { return itemPending[id]; }
    var a = api();
    if (!a) { return Promise.reject(new Error('no ApiClient')); }
    var p = a.getItem(a.getCurrentUserId(), id).then(function (item) {
      delete itemPending[id];
      itemCache[id] = item;
      itemCacheOrder.push(id);
      if (itemCacheOrder.length > 150) { delete itemCache[itemCacheOrder.shift()]; }
      return item;
    }, function (err) {
      delete itemPending[id];
      throw err;
    });
    itemPending[id] = p;
    return p;
  }

  // 0.8.3: Home is shuffled in "rounds". A round starts when Jellyfin is opened, when you come
  // back from watching something, and after 15 minutes. Within a round, Home looks the same on
  // every visit and loads from memory: the banner titles, which genres and collections show,
  // their pictures and where the collection and festive rows sit. Everything that picks at
  // random uses rng(label), which gives the same choices for the whole round.
  var MIN = 60 * 1000;
  var ROUND_MS = 15 * MIN;
  var round = { n: 0, at: 0, seed: 1 };
  var memo = {};
  function newRound(why) {
    round = { n: round.n + 1, at: Date.now(), seed: Math.floor(Math.random() * 2147483646) + 1 };
    memo = {};
    log('home shuffle: new round (' + why + ')');
  }
  function currentRound() {
    if (!round.at || Date.now() - round.at > ROUND_MS) { newRound(round.at ? '15 minutes' : 'Jellyfin opened'); }
    return round;
  }
  function hashText(t) {
    var h = 2166136261;
    for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  // A random number maker that gives the same sequence for the same label within a round.
  function rng(label) {
    var x = (currentRound().seed ^ hashText(String(label))) >>> 0 || 1;
    return function () {
      x = (x + 0x6D2B79F5) >>> 0;
      var t = x;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // A request made once per round (per signed-in person). A failed request is forgotten at once.
  function remember(key, make) {
    var a = api();
    var r = currentRound();
    var k = r.n + '|' + (a && a.getCurrentUserId ? a.getCurrentUserId() : '') + '|' + key;
    if (memo[k]) { return memo[k]; }
    var p = make();
    memo[k] = p;
    if (p && p.then) { p.then(null, function () { if (memo[k] === p) { delete memo[k]; } }); }
    return p;
  }

  // One listener for page changes, shared by all modules.
  var viewHandlers = [];
  var viewListening = false;
  function onViewChange(fn) {
    viewHandlers.push(fn);
    if (!viewListening) {
      viewListening = true;
      // 0.8.3: each page change runs the handlers ONCE. Jellyfin fires both "hashchange" (the
      // address changed, the page is not drawn yet) and "viewshow" (the page is shown); before,
      // every part of JellyReel did its work twice, and the second run restarted the first.
      // "viewshow" is used; "hashchange" only counts if no "viewshow" follows within 350 ms.
      var last = { hash: null, at: 0 };
      var pending = null;
      var run = function () {
        if (pending) { clearTimeout(pending); pending = null; }
        var h = window.location.hash, now = Date.now();
        if (h === last.hash && now - last.at < 1500) { return; }
        // Back from watching something: Home gets a new shuffle (and fresh watched status).
        if (last.hash && /^#!?\/(video|nowplaying|queue)/i.test(last.hash) && !/^#!?\/(video|nowplaying|queue)/i.test(h)) {
          newRound('after watching');
        }
        last = { hash: h, at: now };
        for (var i = 0; i < viewHandlers.length; i++) {
          try { viewHandlers[i](); } catch (e) { log('view handler failed', e); }
        }
      };
      document.addEventListener('viewshow', run);
      window.addEventListener('hashchange', function () {
        if (pending) { clearTimeout(pending); }
        pending = setTimeout(run, 350);
      });
    }
  }

  // ---- 0.8.3: no flash of Jellyfin's own title page layout ------------------------------
  // When a title page is about to show ("viewbeforeshow", before it is drawn), its top part is
  // kept invisible until JellyReel has finished with it: the neat TV block is in place and the
  // left-align pass has run. Then it fades in. The title's picture stays visible meanwhile.
  // If anything takes longer than 1.8 s, the page is shown anyway.
  var DetailGate = (function () {
    var page = null;
    var waiting = {};
    var timer = null;

    function release() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (page) { page.classList.remove('jr-wait'); }
      page = null;
      waiting = {};
    }
    function hold(view) {
      if (!view || !view.classList || !view.classList.contains('itemDetailPage')) { return; }
      var c = state.config;
      // Only while JellyReel is on for this device (apply() sets data-jellyreel), never on phones.
      if (!c || !document.documentElement.hasAttribute('data-jellyreel') || state.device === 'phone') { return; }
      var parts = {};
      if (state.device === 'tv' && c.titleLayoutTv !== false) { parts.ti = true; }
      if (document.documentElement.classList.contains('jr-hide-poster')) { parts.align = true; }
      if (!parts.ti && !parts.align) { return; }
      release();
      page = view;
      waiting = parts;
      view.classList.add('jr-wait');
      timer = setTimeout(release, 1800);
    }
    // A part ("ti" or "align") says it has finished with the page that is showing.
    function done(part) {
      if (!page) { return; }
      delete waiting[part];
      if (!Object.keys(waiting).length) { release(); }
    }
    document.addEventListener('viewbeforeshow', function (e) { hold(e.target); }, true);
    return { done: done, release: release };
  })();

  // ---- Phase 6: preview clips on the TV ---------------------------------------------
  // Plays the title's pre-made clip (from the clip maker, phase 5) inside the focus panel or the
  // home banner after a short wait, Netflix-style. TV only. Exactly one video exists at a time; it
  // is removed (and its decoder freed) as soon as focus moves, the page changes, or it ends.
  var Preview = (function () {
    var current = null;   // { owner, timer, video }
    var has = {};         // item id -> true / false / Promise
    var hasOrder = [];

    // owner 'details' = the picture at the top of a title page (phones only, Netflix-style);
    // any other owner = the wide panel and the home banner (TV, and web when ticked).
    function enabled(owner) {
      var c = state.config;
      if (!c.clipsEnabled) { return false; }
      // Phones: the title page, the home banner (0.8.0) and the festive row's big card (0.8.1).
      // Never an ordinary card.
      if (state.device === 'phone') {
        if (c.previewsPhone !== true) { return false; }
        if (owner === 'details') { return c.previewPhoneDetails !== false; }
        if (owner === 'banner') { return c.previewPhoneBanner !== false; }
        if (owner === 'festive') { return c.previewPhoneFestive !== false; } // the festive row's big card (0.8.1)
        return false;
      }
      if (owner === 'details') { return false; }
      if (state.device === 'tv') { return c.previewsEnabled !== false; }
      if (state.device === 'web') { return c.previewsWeb === true; } // off unless ticked
      return false;
    }


    // Asks the server once per title whether it has a clip, so the TV never requests a clip
    // that does not exist.
    function check(id) {
      if (has[id] === true || has[id] === false) { return Promise.resolve(has[id]); }
      if (has[id]) { return has[id]; }
      var a = api();
      if (!a) { return Promise.resolve(false); }
      var p = a.getJSON(a.getUrl('JellyReel/Clips/Has', { ids: id })).then(function (list) {
        var yes = !!(list && list.length);
        has[id] = yes;
        return yes;
      }, function () {
        delete has[id];
        return false;
      });
      has[id] = p;
      hasOrder.push(id);
      if (hasOrder.length > 400) { delete has[hasOrder.shift()]; }
      return p;
    }

    function clipUrl(id) {
      var a = api();
      // "ApiKey": Jellyfin 12 ignores the old "api_key" unless legacy sign-in is switched on.
      return a.getUrl('JellyReel/Clip/' + id, { ApiKey: a.accessToken() });
    }

    // While a clip plays, the panel or banner it sits in gets "jr-clip-playing", so the title,
    // logo and synopsis shrink out of the way and the clip can be seen (0.7.4: the logo covered it).
    function mark(v, on) {
      var box = v && v.parentNode && v.parentNode.closest ? v.parentNode.closest('.jr-panel, .jr-banner, .jr-festive__card') : null;
      if (box) {
        box.classList.toggle('jr-clip-playing', on);
        if (box.classList.contains('jr-banner')) { keepBannerTop(box); }
      }
    }

    function stop(owner) {
      if (!current || (owner && current.owner !== owner)) { return; }
      var cur = current;
      current = null;
      if (cur.timer) { clearTimeout(cur.timer); }
      var v = cur.video;
      if (v) {
        try { v.pause(); } catch (e) { }
        mark(v, false);
        v.removeAttribute('src');
        try { v.load(); } catch (e) { } // frees the TV's video decoder straight away
        if (v.parentNode) { v.parentNode.removeChild(v); }
      }
      if (cur.button && cur.button.parentNode) { cur.button.parentNode.removeChild(cur.button); }
    }

    // Phones: sound on/off chosen with the speaker button is kept until the app is closed.
    var phoneSound = null;

    function placeSound(b, holder) {
      b.classList.add('jr-clip-sound--top');
      var top = 12;
      var bar = document.querySelector('.skinHeader');
      var r = holder.getBoundingClientRect();
      if (bar && !bar.classList.contains('hide')) {
        var br = bar.getBoundingClientRect();
        if (br.height > 0 && br.bottom > r.top) { top = Math.max(top, Math.round(br.bottom - r.top) + 10); }
      }
      if (r.height > 0) { top = Math.min(top, Math.max(8, Math.round(r.height) - 56)); } // never below the picture
      b.style.top = top + 'px';
    }

    function finished(token) {
      var hooks = token.hooks;
      if (hooks && hooks.onEnd && !token.ended) {
        token.ended = true;
        try { hooks.onEnd(); } catch (e) { log('clip end', e); }
      }
    }

    function start(token, holder, id, before) {
      var v = document.createElement('video');
      var phone = state.device === 'phone';
      v.className = 'jr-preview';
      v.setAttribute('playsinline', '');
      v.setAttribute('preload', 'auto');
      // Phone home banner and festive card: always start muted (0.8.0); the speaker button turns sound on.
      if (phone && (token.owner === 'banner' || token.owner === 'festive')) {
        v.muted = phoneSound !== true;
      } else {
        v.muted = phone && phoneSound !== null ? !phoneSound : !deviceClip().sound;
      }
      v.addEventListener('playing', function () {
        v.classList.add('is-playing');
        mark(v, true);
        if (token.hooks && token.hooks.onPlay) { token.hooks.onPlay(); }
      });
      v.addEventListener('ended', function () {
        // Fade back to the picture, then free the video.
        v.classList.remove('is-playing');
        mark(v, false);
        setTimeout(function () { if (current === token) { stop(); } finished(token); }, 500);
      });
      v.addEventListener('error', function () { if (current === token) { stop(); } finished(token); });
      v.src = clipUrl(id);
      token.video = v;
      // Phones: a small sound button on the picture (phones usually start clips silently).
      if (phone) {
        var b = el('button', 'jr-clip-sound');
        b.type = 'button';
        b.setAttribute('aria-label', 'Sound on or off');
        var paint = function () { b.textContent = v.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A'; };
        b.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          v.muted = !v.muted;
          phoneSound = !v.muted;
          paint();
        });
        v.addEventListener('volumechange', paint);
        v.addEventListener('playing', paint);
        paint();
        holder.appendChild(b);
        token.button = b;
        // 0.8.3: on the title page the button sits at the top right of the picture, just below
        // Jellyfin's top bar, so the page's title and buttons never cover it.
        if (token.owner === 'details') {
          placeSound(b, holder);
          v.addEventListener('playing', function () { placeSound(b, holder); });
        }
      }
      if (before && before.parentNode === holder) { holder.insertBefore(v, before); } else { holder.appendChild(v); }
      var p = v.play();
      if (p && p.catch) {
        p.catch(function () {
          // Some TVs refuse sound without a key press; try once without sound.
          if (current !== token) { return; }
          if (!v.muted) {
            v.muted = true;
            var again = v.play();
            if (again && again.catch) { again.catch(function () { if (current === token) { stop(); } finished(token); }); }
          } else {
            stop();
            finished(token);
          }
        });
      }
    }

    // Plays the clip of item `id` inside `holder` after `delay` ms, unless something else
    // happens first. `owner` is "panel" or "banner"; `before` is the element the video goes
    // under (the dark fade), so the text stays on top.
    // `hooks` (optional): { onPlay, onEnd } — the home banner uses them to move to the next
    // slide when its clip ends.
    function schedule(owner, holder, id, delay, beforeSelector, hooks) {
      stop();
      if (!enabled(owner) || !holder || !id) { return; }
      var token = { owner: owner, timer: null, video: null, hooks: hooks || null };
      current = token;
      check(id); // ask early, during the wait
      token.timer = setTimeout(function () {
        token.timer = null;
        check(id).then(function (yes) {
          if (current !== token || !yes || !document.body.contains(holder)) {
            if (current === token && !yes) { current = null; }
            return;
          }
          start(token, holder, id, beforeSelector ? holder.querySelector(beforeSelector) : null);
        });
      }, Math.max(300, delay));
    }

    function playing(owner) {
      return !!(current && current.video && (!owner || current.owner === owner));
    }

    onViewChange(function () { stop(); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });

    // A clip is playing or waiting to start (of this owner, when one is given).
    function busy(owner) { return !!current && (!owner || current.owner === owner); }

    return { schedule: schedule, stop: stop, playing: playing, enabled: enabled, busy: busy };
  })();

  // ---- Phase 2: home banner -------------------------------------------------------
  // One random movie or series at the top of Home, picked through the signed-in user's own
  // account, so parental limits and hidden libraries are respected.
  // TV: large framed banner. Web: wide banner. Phone: tall poster card.
  var Banner = (function () {
    var running = false;
    var visit = 0;
    var rotateTimer = null;
    // 0.8.0 slides: { box, items, index, device, timer }
    var show = null;

    function homeContainer() {
      var page = visiblePage();
      return page ? page.querySelector('.homeSectionsContainer') : null;
    }

    function fill(box, item, device) {
      Preview.stop('banner');
      // Moving to the next slide keeps focus on the same kind of button (TV).
      var had = document.activeElement && box.contains(document.activeElement)
        ? (document.activeElement.getAttribute('data-jr-role') || 'play') : null;
      box.innerHTML = '';
      box.classList.remove('jr-banner--loading');

      var media = el('div', 'jr-banner__media');
      var src = device === 'phone'
        ? (imageUrl(item, 'Primary', 720) || imageUrl(item, 'Backdrop', 720))
        : imageUrl(item, 'Backdrop', device === 'tv' ? 1280 : 1600);
      if (src) {
        var img = el('img', 'jr-banner__img');
        img.alt = '';
        img.decoding = 'async';
        img.onload = function () { img.classList.add('is-loaded'); };
        img.src = src;
        media.appendChild(img);
      }
      box.appendChild(media);
      box.appendChild(el('div', 'jr-banner__shade'));

      var info = el('div', 'jr-banner__info');
      var logo = imageUrl(item, 'Logo', 700);
      if (logo) {
        var l = el('img', 'jr-banner__logo');
        l.alt = item.Name || '';
        l.src = logo;
        info.appendChild(l);
      } else {
        var name = item.Name || '';
        // 0.8.2: long names get a smaller size so the whole name fits.
        info.appendChild(el('h2', 'jr-banner__title' + (name.length > 22 ? ' jr-banner__title--long' : ''), name));
      }
      info.appendChild(el('div', 'jr-banner__meta', metaLine(item)));
      // 0.8.0: quality badges (4K, HDR, Dolby Vision, Atmos, 5.1, CC, SDH, AD) under the details.
      if (state.config.qualityBadges !== false) {
        var badgeRow = el('div', 'jr-badges jr-banner__badges');
        info.appendChild(badgeRow);
        TitleInfo.badgesFor(item).then(function (list) {
          if (!document.body.contains(badgeRow)) { return; }
          (list || []).forEach(function (b) { badgeRow.appendChild(el('span', 'jr-badge', b)); });
        });
      }
      if (device !== 'phone' && item.Overview) {
        info.appendChild(el('p', 'jr-banner__overview', item.Overview));
      }

      var buttons = el('div', 'jr-banner__buttons');
      var playBtn = el('button', 'jr-btn jr-btn--play', '\u25B6\uFE0E Play');
      playBtn.type = 'button';
      playBtn.setAttribute('data-jr-role', 'play');
      playBtn.addEventListener('click', function () { play(item); });
      buttons.appendChild(playBtn);

      var second;
      if (device === 'phone') {
        second = el('button', 'jr-btn jr-btn--secondary', item.UserData && item.UserData.IsFavorite ? '✓ My List' : '+ My List');
        second.addEventListener('click', function () { toggleFavourite(item, second, ['+ My List', '✓ My List']); });
      } else {
        second = el('button', 'jr-btn jr-btn--secondary', 'More Info');
        second.addEventListener('click', function () { openDetails(item); });
      }
      second.type = 'button';
      second.setAttribute('data-jr-role', 'second');
      buttons.appendChild(second);
      info.appendChild(buttons);
      box.appendChild(info);
      addNav(box, device);
      if (had) {
        var back = box.querySelector('[data-jr-role="' + had + '"]') || playBtn;
        try { back.focus({ preventScroll: true }); } catch (e) { back.focus(); }
      }

      // Tapping the picture on a phone opens the title, like Netflix.
      if (device === 'phone') {
        media.addEventListener('click', function () {
          if (box._jrSwiped && Date.now() - box._jrSwiped < 600) { return; }
          openDetails(item);
        });
      }

      // TV: the title's preview clip starts after a few seconds, under the dark fade.
      if (device === 'tv' && !box._jrTopWatch) {
        box._jrTopWatch = true;
        box.addEventListener('focusin', function () { keepBannerTop(box); });
      }
      box._jrClip = deviceClip().banner && Preview.enabled('banner') ? { media: media, id: item.Id } : null;
      if (box._jrClip) {
        watchVisible(box);
        watchFocus();
        if (bannerVisible(box) && focusAllowsClip(box)) { scheduleClip(box); }
      }
      if (box._jrSwipe !== true && device === 'phone') { watchSwipe(box); }
      timeSlide();
    }

    // ---- 0.8.0: slides ---------------------------------------------------------------------
    // Each slide plays its own clip and moves on when the clip ends. A title without a clip
    // (or with clips switched off) stays for "seconds per slide" (default 10). The banner does
    // not move on while it is off screen or while focus is down in the rows (TV).
    function slideSeconds() {
      var secs = parseInt(state.config.bannerRotateSeconds, 10);
      return secs >= 5 ? Math.min(secs, 600) : 10;
    }

    function timeSlide() {
      if (!show) { return; }
      if (show.timer) { clearTimeout(show.timer); }
      show.timer = null;
      if (show.items.length < 2) { return; }
      var wait = slideSeconds() * 1000;
      // A clip may still start: give it its start delay on top before giving up on it.
      if (show.box._jrClip) {
        var d = parseInt(state.config.previewBannerDelayMs, 10);
        wait += (d >= 500 ? d : 3000) + 1500;
      }
      var mine = show;
      mine.timer = setTimeout(function () {
        mine.timer = null;
        if (show !== mine || !document.body.contains(mine.box)) { return; }
        if (Preview.playing('banner')) { return; } // the clip's end moves it on
        if (!bannerVisible(mine.box) || !focusAllowsClip(mine.box)) { timeSlide(); return; }
        go(1);
      }, wait);
    }

    function go(step, to) {
      if (!show || show.items.length < 2) { return; }
      var n = show.items.length;
      show.index = typeof to === 'number' ? to : (show.index + step + n) % n;
      fill(show.box, show.items[show.index], show.device);
    }

    function addNav(box, device) {
      if (!show || show.items.length < 2) { return; }
      var dots = el('div', 'jr-banner__dots');
      show.items.forEach(function (it, i) {
        var d = el('button', 'jr-banner__dot' + (i === show.index ? ' is-on' : ''));
        d.type = 'button';
        d.setAttribute('aria-label', 'Slide ' + (i + 1) + ': ' + (it.Name || ''));
        if (device === 'tv') {
          d.tabIndex = -1; // TV: the dots only show where you are; right / left on the remote moves on
        } else {
          d.addEventListener('click', function (e) { e.stopPropagation(); go(0, i); });
        }
        dots.appendChild(d);
      });
      box.appendChild(dots);
      if (device === 'tv') {
        watchTvKeys();
      } else if (device === 'web') {
        [['prev', '\u2039', -1, 'Previous title'], ['next', '\u203A', 1, 'Next title']].forEach(function (a) {
          var b = el('button', 'jr-banner__arrow jr-banner__arrow--' + a[0], a[1]);
          b.type = 'button';
          b.setAttribute('aria-label', a[3]);
          b.addEventListener('click', function (e) { e.stopPropagation(); go(a[2]); });
          box.appendChild(b);
        });
      }
    }

    // TV (0.8.2): right on the last button (More Info) shows the next title, left on the first
    // button (Play) the one before, like moving along a row of cards. Up and down still go to
    // Jellyfin's menu and the rows. Listened for before Jellyfin's own keys (capture), so focus
    // does not jump away.
    var tvKeysOn = false;
    function watchTvKeys() {
      if (tvKeysOn) { return; }
      tvKeysOn = true;
      window.addEventListener('keydown', function (e) {
        if (!show || show.device !== 'tv' || show.items.length < 2) { return; }
        var t = e.target;
        if (!t || !t.closest || !show.box.contains(t)) { return; }
        var code = e.keyCode || e.which;
        var right = e.key === 'ArrowRight' || code === 39;
        var left = e.key === 'ArrowLeft' || code === 37;
        if (!right && !left) { return; }
        var btns = Array.prototype.slice.call(show.box.querySelectorAll('.jr-banner__buttons .jr-btn'));
        var at = btns.indexOf(t);
        if (at < 0) { return; }
        if (right && at === btns.length - 1) {
          e.preventDefault(); e.stopPropagation();
          go(1);
        } else if (left && at === 0) {
          e.preventDefault(); e.stopPropagation();
          go(-1);
        }
      }, true);
    }

    // Phones: swipe left or right on the banner.
    function watchSwipe(box) {
      box._jrSwipe = true;
      var x0 = null, y0 = 0;
      box.addEventListener('touchstart', function (e) {
        var t = e.touches && e.touches[0];
        if (t) { x0 = t.clientX; y0 = t.clientY; }
      }, { passive: true });
      box.addEventListener('touchend', function (e) {
        var t = e.changedTouches && e.changedTouches[0];
        if (x0 === null || !t) { return; }
        var dx = t.clientX - x0, dy = t.clientY - y0;
        x0 = null;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          box._jrSwiped = Date.now();
          go(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }


    // The banner's clip belongs to the banner: it plays while focus is on the banner (or on the
    // menu bar above it) and stops as soon as focus moves down to the genre boxes or a row,
    // even if part of the banner is still on screen. (0.7.8 test: with the banner about half
    // visible, its clip kept playing after moving down.) Coming back up starts it again.
    function focusAllowsClip(box) {
      if (state.device !== 'tv') { return true; } // web: the mouse, not focus; visibility decides
      var a = document.activeElement;
      if (!a || a === document.body || a === document.documentElement) { return true; }
      if (box.contains(a)) { return true; }
      return !!(a.closest && a.closest('.skinHeader, .headerTabs, .mainDrawer'));
    }

    var focusWatched = false;
    function watchFocus() {
      if (focusWatched) { return; }
      focusWatched = true;
      document.addEventListener('focusin', function () {
        var box = document.querySelector('.jr-banner');
        if (!box || !box._jrClip) { return; }
        if (!focusAllowsClip(box)) {
          Preview.stop('banner');
        } else if (box.contains(document.activeElement) && !Preview.busy() && bannerVisible(box)) {
          scheduleClip(box);
        }
      }, true);
    }

    function scheduleClip(box) {
      var c = box._jrClip;
      if (!c || !document.body.contains(c.media)) { return; }
      var wait = parseInt(state.config.previewBannerDelayMs, 10);
      Preview.schedule('banner', c.media, c.id, wait >= 500 ? wait : 3000, null, {
        onPlay: function () { if (show && show.timer) { clearTimeout(show.timer); show.timer = null; } },
        onEnd: function () {
          if (!show || show.box !== box || !document.body.contains(box)) { return; }
          if (bannerVisible(box) && focusAllowsClip(box)) { go(1); } else { timeSlide(); }
        }
      });
    }

    // The banner's clip only plays while the banner is on screen. Scrolling down to the rows
    // stops it (no sound from a banner you can no longer see); coming back starts it again,
    // unless the wide panel is playing a clip.
    function bannerVisible(box) {
      var r = box.getBoundingClientRect();
      if (!r.height) { return true; } // not laid out yet: let the timer decide
      var shown = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
      return shown >= r.height * 0.4;
    }

    function watchVisible(box) {
      if (box._jrWatch || typeof window.IntersectionObserver !== 'function') { return; }
      box._jrWatch = new window.IntersectionObserver(function (entries) {
        var e = entries[entries.length - 1];
        if (!document.body.contains(box)) { box._jrWatch.disconnect(); return; }
        if (e.intersectionRatio < 0.4) {
          Preview.stop('banner');
        } else if (!Preview.busy() && focusAllowsClip(box)) {
          scheduleClip(box);
        }
      }, { threshold: [0, 0.4, 1] });
      box._jrWatch.observe(box);
    }

    function query() {
      var c = state.config;
      var ids = String(c.bannerLibraryIds || '').split(',').filter(function (x) { return x.trim(); });
      var q = {
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        SortBy: 'Random',
        Limit: 24,
        ImageTypes: 'Backdrop',
        Fields: 'Overview,Genres,ProductionYear,EndDate,Status,OfficialRating,RunTimeTicks,ChildCount',
        EnableUserData: true,
        EnableTotalRecordCount: false
      };
      if (ids.length) { q.ParentId = ids[Math.floor(rng('banner-library')() * ids.length)].trim(); }
      if (c.bannerUnwatchedOnly) { q.IsPlayed = false; }
      return q;
    }

    // Titles with a logo first, so the banner rarely falls back to plain text.
    function order(items) {
      var withLogo = items.filter(function (i) { return i.ImageTags && i.ImageTags.Logo; });
      var without = items.filter(function (i) { return !(i.ImageTags && i.ImageTags.Logo); });
      return withLogo.concat(without);
    }

    function render(container, myVisit) {
      var a = api();
      if (!a) { log('banner: ApiClient not available'); return; }
      var page = container.parentNode;
      var old = page.querySelector(':scope > .jr-banner');
      if (old) {
        if (old._jrWatch) { old._jrWatch.disconnect(); old._jrWatch = null; } // 0.8.3: no leftover watcher
        old.parentNode.removeChild(old);
      }
      if (rotateTimer) { clearInterval(rotateTimer); rotateTimer = null; }
      endShow();

      var device = state.device;
      var box = el('div', 'jr-banner jr-banner--' + device + ' jr-banner--loading');
      // Space is reserved straight away so the rows below don't jump when the picture arrives.
      // The banner always sits above the genre boxes.
      placeAboveRows(page, box, container);

      var q = query();
      remember('banner|' + JSON.stringify(q), function () { return a.getItems(a.getCurrentUserId(), q); }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(box)) { return; }
        var items = order((res && res.Items) || []);
        if (!items.length) { box.parentNode.removeChild(box); log('banner: no titles found'); return; }
        var count = parseInt(state.config.bannerSlides, 10);
        count = isNaN(count) ? 5 : Math.max(5, Math.min(10, count));
        show = { box: box, items: items.slice(0, count), index: 0, device: device, timer: null };
        fill(box, show.items[0], device);
      }, function (err) {
        log('banner: could not load titles', err);
        if (box.parentNode) { box.parentNode.removeChild(box); }
      });
    }

    function endShow() {
      if (show && show.timer) { clearTimeout(show.timer); }
      show = null;
    }

    function onView() {
      if (!onHome()) { endShow(); }
      if (!running || !onHome()) { return; }
      var myVisit = ++visit;
      waitFor(homeContainer, 8000, function (container) {
        if (myVisit !== visit || !onHome() || !running) { return; }
        render(container, myVisit);
      });
    }

    onViewChange(function () { onView(); });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        if (rotateTimer) { clearInterval(rotateTimer); rotateTimer = null; }
        endShow();
        Preview.stop('banner');
        Array.prototype.forEach.call(document.querySelectorAll('.jr-banner'), function (b) {
          if (b._jrWatch) { b._jrWatch.disconnect(); b._jrWatch = null; }
        });
        removeAll('.jr-banner');
      }
    };
  })();

  // ---- Home genre boxes -----------------------------------------------------------
  // A row of boxes (1 to 10, default 6), each a genre picked at random from the genres that exist in THIS
  // Jellyfin server (its own metadata, including genres people added themselves).
  // Each box shows a picture from a random title in that genre; choosing it opens
  // Jellyfin's own list for that genre.
  var Genres = (function () {
    var running = false;
    var visit = 0;

    function shuffle(list, rand) {
      rand = rand || Math.random;
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = list[i]; list[i] = list[j]; list[j] = t;
      }
      return list;
    }

    function openGenre(genre) {
      var a = api();
      var serverId = a && typeof a.serverId === 'function' ? a.serverId() : '';
      window.location.hash = '#/list?genreId=' + encodeURIComponent(genre.Id) + (serverId ? '&serverId=' + encodeURIComponent(serverId) : '');
    }

    function box(genre, device) {
      var b = el('button', 'jr-genre');
      b.type = 'button';
      b.appendChild(el('div', 'jr-genre__shade'));
      b.appendChild(el('span', 'jr-genre__name', genre.Name));
      b.addEventListener('click', function () { openGenre(genre); });
      return b;
    }

    function addPicture(b, item, device) {
      var src = item && imageUrl(item, 'Backdrop', device === 'phone' ? 400 : 520);
      if (!src || !b.parentNode) { return; }
      var img = el('img', 'jr-genre__img');
      img.alt = '';
      img.decoding = 'async';
      img.onload = function () { img.classList.add('is-loaded'); };
      img.src = src;
      b.insertBefore(img, b.firstChild);
    }

    // Pictures for all boxes from ONE request: a random sample of titles with a wide picture,
    // matched to the boxes by genre name. Only boxes left without a match get their own small
    // request. (Before 0.5.4 every box made its own random request, up to 10 at once.)
    function loadPictures(boxes, myVisit) {
      var a = api();
      var device = state.device;
      remember('genre-sample', function () { return a.getItems(a.getCurrentUserId(), {
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        SortBy: 'Random',
        Limit: 200,
        ImageTypes: 'Backdrop',
        Fields: 'Genres',
        EnableImageTypes: 'Backdrop',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }); }).then(function (res) {
        if (myVisit !== visit) { return; }
        // Start the search at a random place, so the remembered sample still gives other
        // pictures on the next visit.
        var all = (res && res.Items) || [];
        var from = all.length ? Math.floor(rng('genre-pictures')() * all.length) : 0;
        var items = all.slice(from).concat(all.slice(0, from));
        var used = {};
        boxes.forEach(function (entry) {
          var name = entry.genre.Name;
          var match = null;
          for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!used[it.Id] && it.Genres && it.Genres.indexOf(name) !== -1) { match = it; break; }
          }
          if (match) {
            used[match.Id] = true;
            addPicture(entry.box, match, device);
            return;
          }
          // Rare genre not in the sample: one small request for this box only (remembered).
          remember('genre-pic|' + entry.genre.Id, function () { return a.getItems(a.getCurrentUserId(), {
            GenreIds: entry.genre.Id,
            IncludeItemTypes: 'Movie,Series',
            Recursive: true,
            SortBy: 'Random',
            Limit: 1,
            ImageTypes: 'Backdrop',
            EnableImageTypes: 'Backdrop',
            EnableUserData: false,
            EnableTotalRecordCount: false
          }); }).then(function (r) {
            if (myVisit === visit) { addPicture(entry.box, r && r.Items && r.Items[0], device); }
          }, function () {});
        });
      }, function (err) {
        log('genres: could not load pictures', err);
      });
    }

    function render(container, myVisit) {
      var a = api();
      if (!a) { return; }
      var page = container.parentNode;
      removeAll('.jr-genres');
      var count = parseInt(state.config.genreCount, 10);
      if (!(count >= 1 && count <= 10)) { count = 6; }
      remember('genres', function () { return a.getGenres(a.getCurrentUserId(), {
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        SortBy: 'SortName',
        EnableImageTypes: 'None',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }); }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(container)) { return; }
        var all = ((res && res.Items) || []).filter(function (g) { return g && g.Id && g.Name; });
        if (!all.length) { return; }
        var picked = shuffle(all.slice(), rng('genre-picks')).slice(0, count);
        var device = state.device;
        var section = el('div', 'jr-genres verticalSection jr-genres--' + device);
        // padded-left / padded-right are Jellyfin's own classes, so the row lines up with its rows.
        section.appendChild(el('h2', 'sectionTitle sectionTitle-cards padded-left jr-genres__title', 'Genres'));
        var row = el('div', 'jr-genres__row padded-left padded-right');
        var boxes = picked.map(function (g) {
          var b = box(g, device);
          row.appendChild(b);
          return { genre: g, box: b };
        });
        section.appendChild(row);
        // Below the banner, above the collection row when that is fixed at the top,
        // otherwise directly above Jellyfin's rows. Never in the same row as collections.
        placeAboveRows(page, section, container);
        if (state.config.genreImages !== false) { loadPictures(boxes, myVisit); }
      }, function (err) {
        log('genres: could not load', err);
      });
    }

    function homeContainer() {
      var page = visiblePage();
      return page ? page.querySelector('.homeSectionsContainer') : null;
    }

    function onView() {
      if (!running || !onHome()) { return; }
      var myVisit = ++visit;
      waitFor(homeContainer, 8000, function (container) {
        if (myVisit !== visit || !onHome() || !running) { return; }
        render(container, myVisit);
      });
    }

    onViewChange(function () { onView(); });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        removeAll('.jr-genres');
      }
    };
  })();

  // ---- Placing a JellyReel row at a random place among Jellyfin's Home rows ------------------
  // Used by the collection row (when "random") and the festive row (always random, 0.8.0).
  // Jellyfin's Home rows: every visible row section, at any depth (plugins such as Home Screen
  // Sections wrap their rows in an extra box, 0.5.x-0.7.0), sorted by where they are drawn
  // (Home Screen Sections uses the CSS "order" property, 0.7.1).
  var RANDOM_ROWS = '.jr-collections, .jr-festive';
  function rowOrder(n) {
    var o = parseInt(window.getComputedStyle ? window.getComputedStyle(n).order : '0', 10);
    return isNaN(o) ? 0 : o;
  }
  function homeRows(container) {
    var all = container.querySelectorAll('.verticalSection, .homeSection, [class*="section"]');
    var list = [];
    for (var i = 0; i < all.length; i++) {
      var n = all[i];
      if (n.matches && n.matches(RANDOM_ROWS)) { continue; }
      if (n.closest && n.closest(RANDOM_ROWS)) { continue; }
      if (!/(^|\s)(verticalSection|homeSection|section\d+)(\s|$)/.test(n.className)) { continue; }
      if (n.hidden || n.id === 'hssLoadingIndicator' || n.classList.contains('hide')) { continue; }
      var parentRow = n.parentNode && n.parentNode.closest ? n.parentNode.closest('.verticalSection, .homeSection') : null;
      if (parentRow && container.contains(parentRow)) { continue; } // a row inside a row
      list.push(n);
    }
    var visible = list.filter(function (n) { return n.offsetHeight > 0; });
    var anyLayout = list.some(function (n) { return n.offsetHeight > 0; }) || container.offsetHeight > 0;
    if (anyLayout) { list = visible; }
    var withPos = list.map(function (n, i) { return { n: n, o: rowOrder(n), i: i }; });
    withPos.sort(function (a, b) { return a.o - b.o || a.i - b.i; });
    return withPos.map(function (x) { return x.n; });
  }
  // A random place among the rows, never right at the top (before row 2, 3, ... or after the
  // last), and not straight next to the other JellyReel row when there is a choice.
  function placeAmongRows(section, container, label) {
    var list = homeRows(container);
    if (!list.length) { container.appendChild(section); return; }
    var rand = rng('place|' + (label || 'row') + '|' + list.length);
    var at = list.length === 1 ? 1 : 1 + Math.floor(rand() * list.length);
    for (var tries = 0; tries < 6 && list.length > 2; tries++) {
      var t = list[at];
      var prev = t ? t.previousElementSibling : list[list.length - 1].nextElementSibling;
      var next = t || null;
      var nearOther = (prev && prev !== section && prev.matches && prev.matches(RANDOM_ROWS)) ||
        (t && t.previousElementSibling && t.previousElementSibling !== section && t.previousElementSibling.matches && t.previousElementSibling.matches(RANDOM_ROWS)) ||
        (next && next !== section && next.matches && next.matches(RANDOM_ROWS));
      if (!nearOther) { break; }
      at = 1 + Math.floor(rand() * list.length);
    }
    if (at >= list.length) {
      var last = list[list.length - 1];
      section.style.order = String(rowOrder(last) + 1);
      last.parentNode.insertBefore(section, last.nextSibling);
    } else {
      var target = list[at];
      var before = list[at - 1];
      section.style.order = String(before ? Math.max(rowOrder(before), rowOrder(target) - 1) : rowOrder(target));
      target.parentNode.insertBefore(section, target);
    }
    log((label || 'row') + ': placed at row ' + at + ' of ' + list.length);
  }
  // Home Screen Sections keeps adding rows for a few seconds and Jellyfin sometimes redraws its
  // rows: check the place again as the rows settle, and put the row back once if it was wiped.
  // Returns a function that stops watching.
  function keepAmongRows(section, container, alive, label) {
    var timers = [1500, 4000, 8000].map(function (ms) {
      return setTimeout(function () {
        if (!alive() || !document.body.contains(section)) { return; }
        var list = homeRows(container);
        if (list.length < 2) { return; }
        var top = section.getBoundingClientRect().top;
        var second = list[1].getBoundingClientRect().top;
        if ((top > 0 || second > 0) && top < second) { placeAmongRows(section, container, label); }
      }, ms);
    });
    var watcher = null, again = null;
    function stop() {
      timers.forEach(clearTimeout);
      if (again) { clearTimeout(again); again = null; }
      if (watcher) { watcher.disconnect(); watcher = null; }
    }
    if (window.MutationObserver) {
      watcher = new MutationObserver(function () {
        if (!alive() || !document.body.contains(container)) { stop(); return; }
        if (container.contains(section)) { return; }
        if (again) { clearTimeout(again); }
        again = setTimeout(function () {
          again = null;
          if (alive() && !container.contains(section) && homeRows(container).length) { placeAmongRows(section, container, label); }
        }, 1000);
      });
      watcher.observe(container, { childList: true });
      if (section.parentNode && section.parentNode !== container) { watcher.observe(section.parentNode, { childList: true }); }
    }
    return stop;
  }
  // Waits until the number of Home rows stays the same for about a second (rows arrive one by
  // one as they load), then gives the rows container. One waiter per row module.
  function settledHome() {
    var lastCount = -1, sameFor = 0;
    return function () {
      var page = visiblePage();
      var c = page ? page.querySelector('.homeSectionsContainer') : null;
      if (!c) { lastCount = -1; sameFor = 0; return null; }
      var n = homeRows(c).length;
      if (n > 0 && n === lastCount) { sameFor++; } else { sameFor = 0; }
      lastCount = n;
      if (sameFor >= 4) { lastCount = -1; sameFor = 0; return c; }
      return null;
    };
  }

  // ---- Home collection boxes ----------------------------------------------------
  // A second row, separate from the genre boxes: random collections (box sets) from
  // this server. Hidden when the server has no collections. By default the row lands
  // at a random place among Jellyfin's own Home rows on each visit.
  var Collections = (function () {
    var running = false;
    var visit = 0;
    var watcher = null;

    function shuffle(list, rand) {
      rand = rand || Math.random;
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(rand() * (i + 1));
        var t = list[i]; list[i] = list[j]; list[j] = t;
      }
      return list;
    }

    function addPicture(b, src) {
      if (!src) { return; }
      var img = el('img', 'jr-genre__img');
      img.alt = '';
      img.decoding = 'async';
      img.onload = function () { img.classList.add('is-loaded'); };
      img.src = src;
      b.insertBefore(img, b.firstChild);
    }

    function box(item, device) {
      var b = el('button', 'jr-genre jr-collection');
      b.type = 'button';
      b.setAttribute('data-id', item.Id);
      b.appendChild(el('div', 'jr-genre__shade'));
      b.appendChild(el('span', 'jr-genre__name', item.Name));
      b.addEventListener('click', function () { openDetails(item); });
      if (state.config.collectionImages !== false) {
        var width = device === 'phone' ? 400 : 520;
        var own = imageUrl(item, 'Backdrop', width);
        if (own) {
          addPicture(b, own);
        } else {
          // No wide picture of its own: borrow one from a random title in the collection.
          var a = api();
          remember('collection-pic|' + item.Id, function () { return a.getItems(a.getCurrentUserId(), {
            ParentId: item.Id,
            SortBy: 'Random',
            Limit: 1,
            ImageTypes: 'Backdrop',
            EnableImageTypes: 'Backdrop',
            EnableUserData: false,
            EnableTotalRecordCount: false
          }); }).then(function (res) {
            var child = res && res.Items && res.Items[0];
            addPicture(b, child && imageUrl(child, 'Backdrop', width));
          }, function () {});
        }
      }
      return b;
    }

    function place(section, container) {
      if (state.config.collectionPosition === 'top') {
        // Fixed: under the genre boxes, above Jellyfin's rows.
        placeAboveRows(container.parentNode, section, container);
        return;
      }
      placeAmongRows(section, container, 'collections');
    }

    function stopWatching() {
      if (watcher) { watcher(); watcher = null; }
    }

    function render(container, myVisit) {
      var a = api();
      if (!a) { return; }
      removeAll('.jr-collections');
      stopWatching();
      var count = parseInt(state.config.collectionCount, 10);
      if (!(count >= 1 && count <= 10)) { count = 6; }
      // A pool of up to 40 collections is asked for once (remembered) and the boxes are picked
      // from it at random on each visit.
      remember('collections', function () { return a.getItems(a.getCurrentUserId(), {
        IncludeItemTypes: 'BoxSet',
        Recursive: true,
        SortBy: 'Random',
        Limit: 40,
        EnableImageTypes: 'Backdrop,Primary',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }); }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(container)) { return; }
        var all = ((res && res.Items) || []).filter(function (i) { return i && i.Id && i.Name; });
        if (!all.length) { log('collections: none on this server'); return; }
        var picked = shuffle(all.slice(), rng('collection-picks')).slice(0, count);
        var device = state.device;
        var section = el('div', 'jr-collections verticalSection jr-collections--' + device);
        section.appendChild(el('h2', 'sectionTitle sectionTitle-cards padded-left jr-genres__title', 'Collections'));
        var row = el('div', 'jr-genres__row padded-left padded-right');
        picked.forEach(function (i) { row.appendChild(box(i, device)); });
        section.appendChild(row);
        place(section, container);
        if (state.config.collectionPosition !== 'top') {
          watcher = keepAmongRows(section, container, function () { return myVisit === visit && running; }, 'collections');
        }
      }, function (err) {
        log('collections: could not load', err);
      });
    }

    // For the random place, wait until Jellyfin has finished adding its rows.
    var settled = settledHome();
    function homeContainer() {
      if (state.config.collectionPosition === 'top') {
        var page = visiblePage();
        return page ? page.querySelector('.homeSectionsContainer') : null;
      }
      return settled();
    }

    function onView() {
      if (!running) { return; }
      if (!onHome()) { stopWatching(); return; }
      var myVisit = ++visit;
      settled = settledHome();
      waitFor(homeContainer, 15000, function (container) {
        if (myVisit !== visit || !onHome() || !running) { return; }
        render(container, myVisit);
      });
    }

    onViewChange(function () { onView(); });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        stopWatching();
        removeAll('.jr-collections');
      }
    };
  })();

  // ---- 0.8.0: festive row -------------------------------------------------------------------
  // Big cards (about 2.5 on screen) for the festival that is on (Christmas, Chinese New Year,
  // Hari Raya, Deepavali, ...). The server knows the dates and which titles fit; the titles are
  // then asked for as the signed-in person, so each person only sees what their account may
  // see. Shown only with at least 3 titles, at a random place among the Home rows. Web: the
  // ‹ › buttons beside the row's name move one card at a time. TV: right / left on the remote
  // (0.8.2). Phones: swipe.
  // TV: the clip plays on the card that has focus; web: when the mouse rests on a card (both
  // follow the "In the wide panel" clip tick box). Phones: picture only.
  var Festive = (function () {
    var running = false;
    var visit = 0;
    var stopKeeping = null;
    var settled = settledHome();

    // 0.8.0 had a "Hide this row" button with no way back (removed in 0.8.1): forget what it stored.
    try {
      ['tv', 'web', 'phone'].forEach(function (d) { window.localStorage.removeItem('jellyreel-festive-hidden-' + d); });
    } catch (e) { }

    // TV (0.8.2): right / left on the remote moves to the next / previous card and slides the
    // row so that card sits at the left, like Jellyfin's own rows. At either end, focus stays
    // in the row. Up and down are left to Jellyfin. Listened for before Jellyfin's own keys.
    var tvKeysOn = false;
    function watchTvKeys() {
      if (tvKeysOn) { return; }
      tvKeysOn = true;
      window.addEventListener('keydown', function (e) {
        var t = e.target;
        if (!running || state.device !== 'tv' || !t || !t.classList || !t.classList.contains('jr-festive__card')) { return; }
        var code = e.keyCode || e.which;
        var right = e.key === 'ArrowRight' || code === 39;
        var left = e.key === 'ArrowLeft' || code === 37;
        if (!right && !left) { return; }
        e.preventDefault();
        e.stopPropagation();
        var to = right ? t.nextElementSibling : t.previousElementSibling;
        if (!to || !to.classList.contains('jr-festive__card')) { return; }
        try { to.focus({ preventScroll: true }); } catch (x) { to.focus(); }
        var row = to.parentNode;
        var pad = parseFloat(window.getComputedStyle ? window.getComputedStyle(row).paddingLeft : '0') || 0;
        var x = Math.max(0, to.offsetLeft - pad); // the row is position:relative, so this is from its own start
        if (typeof row.scrollTo === 'function') {
          row.scrollTo({ left: x, behavior: 'smooth' });
        } else {
          row.scrollLeft = x;
        }
      }, true);
    }

    // Web: moves the row one card left or right and updates the buttons at the ends.
    function scrollRow(row, dir) {
      var first = row.querySelector('.jr-festive__card');
      if (!first) { return; }
      var gap = parseFloat(window.getComputedStyle ? window.getComputedStyle(row).columnGap : '0') || 0;
      var step = (first.getBoundingClientRect().width || first.offsetWidth || row.clientWidth * 0.4 || 320) + gap;
      if (typeof row.scrollBy === 'function') {
        row.scrollBy({ left: dir * step, behavior: 'smooth' });
      } else {
        row.scrollLeft += dir * step;
      }
    }
    function paintArrows(row, prev, next) {
      var max = row.scrollWidth - row.clientWidth;
      prev.disabled = row.scrollLeft <= 2;
      next.disabled = max <= 2 || row.scrollLeft >= max - 2;
    }

    function clipsOn() {
      if (state.device === 'phone') { return deviceClip().festive && Preview.enabled('festive'); }
      return deviceClip().panel && Preview.enabled('festive');
    }

    // Phones: the big card in the middle of the screen plays its clip by itself, like the
    // big cards of other streaming apps. Swiping to the next card plays that one; scrolling the
    // row off the screen stops it.
    var phoneObs = null;
    function stopPhoneCards() {
      if (phoneObs) { phoneObs.disconnect(); phoneObs = null; }
    }
    function watchPhoneCards(row, myVisit) {
      stopPhoneCards(); // 0.8.3: one watcher at a time
      if (typeof window.IntersectionObserver !== 'function') { return; }
      var seen = {};
      var playingCard = null;
      var timer = null;
      var obs = new window.IntersectionObserver(function (entries) {
        if (myVisit !== visit || !running || !document.body.contains(row)) { obs.disconnect(); return; }
        entries.forEach(function (e) { seen[e.target.getAttribute('data-id')] = { r: e.intersectionRatio, el: e.target }; });
        var best = null;
        Object.keys(seen).forEach(function (k) {
          if (seen[k].r >= 0.6 && (!best || seen[k].r > best.r)) { best = seen[k]; }
        });
        if (timer) { clearTimeout(timer); timer = null; }
        if (!best) {
          if (playingCard) { Preview.stop('festive'); playingCard = null; }
          return;
        }
        if (best.el === playingCard && Preview.busy('festive')) { return; }
        // Wait until the swipe has settled.
        timer = setTimeout(function () {
          timer = null;
          if (myVisit !== visit || !running) { return; }
          playingCard = best.el;
          Preview.schedule('festive', best.el.querySelector('.jr-festive__media'), best.el.getAttribute('data-id'), 700, null);
        }, 250);
      }, { threshold: [0, 0.6, 0.9, 1] });
      Array.prototype.forEach.call(row.querySelectorAll('.jr-festive__card'), function (c) { obs.observe(c); });
      phoneObs = obs;
      return obs;
    }

    function card(item, device) {
      var phone = device === 'phone';
      // Phones: a div, because the clip's speaker button sits inside the card.
      var b = el(phone ? 'div' : 'button', 'jr-festive__card');
      if (phone) {
        b.setAttribute('role', 'button');
        b.tabIndex = 0;
      } else {
        b.type = 'button';
      }
      b.setAttribute('data-id', item.Id);
      var media = el('div', 'jr-festive__media');
      var src = phone
        ? (imageUrl(item, 'Primary', 720) || imageUrl(item, 'Backdrop', 720))
        : (imageUrl(item, 'Backdrop', 960) || imageUrl(item, 'Thumb', 960) || imageUrl(item, 'Primary', 720));
      if (src) {
        var img = el('img', 'jr-festive__img');
        img.alt = '';
        img.decoding = 'async';
        img.loading = 'lazy';
        img.onload = function () { img.classList.add('is-loaded'); };
        img.src = src;
        media.appendChild(img);
      }
      b.appendChild(media);
      b.appendChild(el('div', 'jr-festive__shade'));
      var info = el('div', 'jr-festive__info');
      var logo = imageUrl(item, 'Logo', 500);
      if (logo) {
        var l = el('img', 'jr-festive__logo');
        l.alt = item.Name || '';
        l.src = logo;
        info.appendChild(l);
      } else {
        info.appendChild(el('div', 'jr-festive__name', item.Name || ''));
      }
      info.appendChild(el('div', 'jr-festive__meta', metaLine(item)));
      var line = (item.Taglines && item.Taglines[0]) || (phone ? item.Overview : '');
      if (phone && line) { info.appendChild(el('div', 'jr-festive__tagline', line)); }
      b.appendChild(info);
      b.addEventListener('click', function () { openDetails(item); });
      if (phone) {
        b.addEventListener('keydown', function (e) { if (e.key === 'Enter') { openDetails(item); } });
      }

      if (clipsOn() && !phone) {
        var wait = function () {
          var d = parseInt(state.config.previewPanelDelayMs, 10);
          return d >= 500 ? d : 2500;
        };
        var go = function () { Preview.schedule('festive', media, item.Id, wait(), null); };
        if (device === 'tv') {
          b.addEventListener('focus', go);
          b.addEventListener('blur', function () { Preview.stop('festive'); });
        } else {
          b.addEventListener('mouseenter', go);
          b.addEventListener('mouseleave', function () { Preview.stop('festive'); });
        }
      }
      return b;
    }

    function render(container, myVisit) {
      var a = api();
      if (!a || !a.getJSON) { return; }
      stopPhoneCards();
      removeAll('.jr-festive');
      remember('festive', function () { return a.getJSON(a.getUrl('JellyReel/Festive')); }).then(function (f) {
        if (myVisit !== visit || !running || !f || !f.id || !f.itemIds || !f.itemIds.length) { return; }
        var count = parseInt(state.config.festiveCount, 10);
        count = isNaN(count) ? 5 : Math.max(5, Math.min(10, count));
        var ids = f.itemIds.slice(0, 40);
        return remember('festive-titles|' + ids.join(','), function () { return a.getItems(a.getCurrentUserId(), {
          Ids: ids.join(','),
          Fields: 'Overview,Taglines,Genres,ProductionYear,EndDate,Status,OfficialRating,RunTimeTicks,ChildCount',
          EnableUserData: true,
          EnableTotalRecordCount: false
        }); }).then(function (res) {
          if (myVisit !== visit || !running || !document.body.contains(container)) { return; }
          // Keep the server's best-first order (Jellyfin returns them in its own order).
          var byId = {};
          ((res && res.Items) || []).forEach(function (i) { if (i && i.Id) { byId[String(i.Id).replace(/-/g, '').toLowerCase()] = i; } });
          var items = [];
          ids.forEach(function (id) {
            var it = byId[String(id).replace(/-/g, '').toLowerCase()];
            if (it && items.length < count) { items.push(it); }
          });
          if (items.length < 3) { log('festive: only ' + items.length + ' titles for this person'); return; }
          var device = state.device;
          var section = el('div', 'jr-festive verticalSection jr-festive--' + device);
          section.setAttribute('data-festival', f.id);
          var head = el('div', 'jr-festive__head padded-left padded-right');
          head.appendChild(el('h2', 'sectionTitle sectionTitle-cards jr-festive__title', f.name || 'Festive picks'));
          var row = el('div', 'jr-festive__row padded-left padded-right');
          items.forEach(function (i) { row.appendChild(card(i, device)); });
          if (device === 'tv') {
            watchTvKeys();
          }
          if (device === 'web') {
            var nav = el('div', 'jr-festive__nav');
            var prev = el('button', 'jr-festive__arrow jr-festive__arrow--prev', '\u2039');
            var next = el('button', 'jr-festive__arrow jr-festive__arrow--next', '\u203A');
            prev.type = next.type = 'button';
            prev.setAttribute('aria-label', 'Previous');
            next.setAttribute('aria-label', 'Next');
            prev.addEventListener('click', function () { scrollRow(row, -1); });
            next.addEventListener('click', function () { scrollRow(row, 1); });
            row.addEventListener('scroll', function () { paintArrows(row, prev, next); }, { passive: true });
            nav.appendChild(prev);
            nav.appendChild(next);
            head.appendChild(nav);
            setTimeout(function () { paintArrows(row, prev, next); }, 300);
          }
          section.appendChild(head);
          section.appendChild(row);
          placeAmongRows(section, container, 'festive');
          if (device === 'phone' && clipsOn()) { watchPhoneCards(row, myVisit); }
          if (stopKeeping) { stopKeeping(); }
          stopKeeping = keepAmongRows(section, container, function () { return myVisit === visit && running; }, 'festive');
        });
      }).then(null, function (err) { log('festive: could not load', err); });
    }

    function onView() {
      if (!running || !onHome()) { if (stopKeeping) { stopKeeping(); stopKeeping = null; } return; }
      var myVisit = ++visit;
      settled = settledHome();
      waitFor(function () { return settled(); }, 15000, function (container) {
        if (myVisit !== visit || !onHome() || !running) { return; }
        render(container, myVisit);
      });
    }

    onViewChange(function () { onView(); });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        if (stopKeeping) { stopKeeping(); stopKeeping = null; }
        Preview.stop('festive');
        stopPhoneCards();
        removeAll('.jr-festive');
      }
    };
  })();

  // ---- Title pages: full-screen picture behind the page (TV and web) ----------------
  // Netflix-style title page on the TV: the title's wide picture fills the screen on the right,
  // fading into the dark background on the left where the name, buttons and synopsis sit.
  // JellyReel draws this picture itself, so it shows even when Jellyfin's own backdrops are off,
  // and collections without a picture of their own borrow one from a title inside them.
  // ---- Phones: the title page's clip ------------------------------------------------
  // Netflix-style on phones: no clips on the home screen, only on the page of the title you
  // opened, in the picture at the top. Off unless "Play preview clips on phones" is ticked.
  var PhoneClip = (function () {
    var running = false;
    var visit = 0;
    var watcher = null;

    function host() {
      var pages = document.querySelectorAll('.itemDetailPage');
      for (var i = pages.length - 1; i >= 0; i--) {
        if (pages[i].classList.contains('hide')) { continue; }
        var b = pages[i].querySelector('.itemBackdrop');
        if (b && b.getBoundingClientRect().height > 40) { return b; }
      }
      return null;
    }

    function onView() {
      var myVisit = ++visit;
      if (watcher) { watcher.disconnect(); watcher = null; }
      var id = detailsId();
      if (!id || !Preview.enabled('details')) { return; }
      // The page and its picture are drawn a moment after the page change: look a few times.
      [300, 900, 1800].forEach(function (ms) {
        setTimeout(function () {
          if (myVisit !== visit || detailsId() !== id || Preview.busy()) { return; }
          var b = host();
          if (!b) { return; }
          b.classList.add('jr-clip-host');
          Preview.schedule('details', b, id, 1200, null);
          // Scrolled down past the picture: stop the clip (and its sound).
          if (typeof window.IntersectionObserver === 'function') {
            watcher = new window.IntersectionObserver(function (entries) {
              if (entries[entries.length - 1].intersectionRatio < 0.3) { Preview.stop('details'); }
            }, { threshold: [0, 0.3] });
            watcher.observe(b);
          }
        }, ms);
      });
    }

    onViewChange(function () { if (running) { onView(); } });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        Preview.stop('details');
      }
    };
  })();

  var DetailBg = (function () {
    var running = false;
    var picture = true;       // false: only the left-align pass runs (backdrop setting off)
    var visit = 0;
    var layer = null;
    var shownFor = null;

    function clear() {
      if (layer && layer.parentNode) { layer.parentNode.removeChild(layer); }
      layer = null;
      shownFor = null;
      document.documentElement.classList.remove('jr-detail-bg-on');
    }

    function show(id, src) {
      if (shownFor === id && layer) { return; }
      clear();
      var box = el('div', 'jr-detail-bg');
      var img = el('div', 'jr-detail-bg__img');
      box.appendChild(img);
      box.appendChild(el('div', 'jr-detail-bg__shade'));
      document.body.appendChild(box);
      layer = box;
      shownFor = id;
      document.documentElement.classList.add('jr-detail-bg-on');
      // Fade in only once the picture has arrived, so the page never flashes an empty box.
      var probe = new Image();
      probe.onload = function () {
        if (layer !== box) { return; }
        img.style.backgroundImage = 'url("' + src + '")';
        box.classList.add('is-in');
      };
      probe.src = src;
    }

    // Moves the name, buttons and synopsis to the left edge once the poster is hidden.
    // The CSS in theme-details.css does this for the web, but on the TV the text still sat on
    // the right (0.7.4 feedback): the TV page reserves the poster's space with other elements.
    // So this looks at the real page and pulls in any big left gap (over 15% of the screen)
    // above the rows of cards. Runs a few times per title page only, never while scrolling.
    // 0.8.3: two steps. First everything is measured (no changes in between, so the browser
    // works out the layout once); then the changes are made. Before, measuring and changing
    // took turns for up to 800 parts of the page, which made the TV work out the layout again
    // and again.
    function leftAlign() {
      if (!document.documentElement.classList.contains('jr-hide-poster')) { return; }
      if (state.device === 'phone') { return; }
      var page = visiblePage();
      if (!page) { return; }
      var tv = state.device === 'tv';
      var vw = window.innerWidth;
      var limit = vw * 0.15;
      var all = page.querySelectorAll('*');
      var n = Math.min(all.length, 800);
      var seen = [];
      for (var i = 0; i < n; i++) {
        var node = all[i];
        if (node.closest && node.closest('.itemsContainer, .emby-scroller, .jr-episodes, .card, .jr-ti')) { continue; }
        var cs = window.getComputedStyle(node);
        if (cs.position === 'fixed' || cs.position === 'absolute' || cs.display === 'none') { continue; }
        seen.push({
          node: node,
          pad: parseFloat(cs.paddingLeft) > limit,
          margin: parseFloat(cs.marginLeft) > limit,
          center: cs.textAlign === 'center' && /(^| )(itemName|nameContainer|infoWrapper|itemMiscInfo|parentName|overview)/.test(node.className || ''),
          rect: tv ? node.getBoundingClientRect() : null,
          big: tv && /^H[1-3]$/.test(node.tagName) && parseFloat(cs.fontSize) > vw * 0.036
        });
      }
      for (var j = 0; j < seen.length; j++) {
        var x = seen[j], el2 = x.node;
        var moved = el2.parentElement && el2.parentElement.closest ? el2.parentElement.closest('[data-jr-left]') : null;
        if (x.pad) {
          el2.style.setProperty('padding-left', moved ? '0' : '4.5vw', 'important');
          el2.setAttribute('data-jr-left', '');
        }
        if (x.margin) {
          el2.style.setProperty('margin-left', '0', 'important');
          el2.setAttribute('data-jr-left', '');
        }
        if (x.center) { el2.style.setProperty('text-align', 'left', 'important'); }
        if (!tv) { continue; }
        var inCol = el2.parentElement && el2.parentElement.closest ? el2.parentElement.closest('[data-jr-col]') : null;
        var r = inCol ? null : x.rect;
        if (r && r.height > 0 && r.width > vw * 0.55 && !el2.querySelector('.card, .itemsContainer, .emby-scroller, .jr-ti')) {
          el2.style.setProperty('max-width', '46vw', 'important');
          el2.style.setProperty('box-sizing', 'border-box', 'important');
          el2.setAttribute('data-jr-col', '');
        }
        if (x.big) {
          el2.style.setProperty('font-size', el2.tagName === 'H1' ? '3.2vw' : '1.8vw', 'important');
          el2.style.setProperty('line-height', '1.15', 'important');
        }
      }
    }

    function visiblePage() {
      var pages = document.querySelectorAll('.itemDetailPage');
      for (var i = pages.length - 1; i >= 0; i--) {
        if (!pages[i].classList.contains('hide') && pages[i].offsetParent !== null) { return pages[i]; }
      }
      return null;
    }

    // 0.8.3: the first pass runs as soon as Jellyfin has drawn the title (its name or Play
    // button is there, checked every 60 ms), then the cover is lifted; one more pass 1.5 s
    // later catches parts Jellyfin adds afterwards (it was 3 passes at fixed times).
    function drawn() {
      var page = visiblePage();
      if (!page) { return false; }
      var name = page.querySelector('.nameContainer, .itemName');
      return !!(page.querySelector('.btnPlay:not(.hide), .btnResume:not(.hide)') || (name && name.textContent.trim()));
    }
    function alignSoon(myVisit) {
      var tries = 0;
      var check = function () {
        if (myVisit !== visit) { return; }
        if (!drawn() && tries++ < 50) { setTimeout(check, 60); return; }
        try { leftAlign(); } catch (e) { log('left-align failed', e); }
        DetailGate.done('align');
        setTimeout(function () { if (myVisit === visit) { leftAlign(); } }, 1500);
      };
      setTimeout(check, 0);
    }

    function width() {
      var w = (window.screen && window.screen.width) || window.innerWidth || 1920;
      return Math.min(1920, Math.max(960, w));
    }

    function onView() {
      if (!running) { return; }
      var id = detailsId();
      if (!id) { clear(); return; }
      var myVisit = ++visit;
      alignSoon(myVisit);
      if (!picture) { clear(); return; }
      getItem(id).then(function (item) {
        if (myVisit !== visit || !item || detailsId() !== id) { return; }
        var src = imageUrl(item, 'Backdrop', width()) || imageUrl(item, 'Thumb', width());
        if (src) { show(id, src); return; }
        // A collection (or folder) without a wide picture: borrow one from a title inside it.
        if (item.IsFolder) {
          var a = api();
          a.getItems(a.getCurrentUserId(), {
            ParentId: item.Id,
            Recursive: true,
            SortBy: 'Random',
            Limit: 1,
            ImageTypes: 'Backdrop',
            EnableImageTypes: 'Backdrop',
            EnableUserData: false,
            EnableTotalRecordCount: false
          }).then(function (res) {
            if (myVisit !== visit || detailsId() !== id) { return; }
            var child = res && res.Items && res.Items[0];
            var childSrc = child && imageUrl(child, 'Backdrop', width());
            if (childSrc) { show(id, childSrc); } else { clear(); }
          }, function () { clear(); });
          return;
        }
        clear();
      }, function () { clear(); });
    }

    onViewChange(function () { onView(); });

    return {
      start: function (withPicture) {
        var want = withPicture !== false;
        if (running && picture === want) { return; }
        running = true;
        picture = want;
        shownFor = null;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        clear();
      }
    };
  })();

  // ---- Phase 3: series pages: episode list with a season picker ----------------------
  // Replaces Jellyfin's "Seasons" row (posters you click into) with the episodes of one season,
  // a row of season buttons above them, like Netflix. Choosing an episode plays it.
  // ---- 0.8.0: neat title pages and quality badges ------------------------------------
  // TV: Jellyfin's top block (name, details, buttons, synopsis, audio/subtitle box) is replaced
  // by one tidy block at the bottom left, in the style of big streaming apps: logo, type and
  // genres, synopsis, year and length with quality badges, a big Play button and round buttons.
  // JellyReel's buttons press Jellyfin's own (hidden) buttons, so play, resume, favourites,
  // trailers and the menu keep working exactly as before. The rows below stay Jellyfin's.
  // Web and phones: only the quality badges are added, under Jellyfin's details line.
  var TitleInfo = (function () {
    var running = false;
    var visit = 0;
    var mode = { layout: false, badges: false };

    // Quality badges from the file itself.
    function badges(item) {
      var src = item && item.MediaSources && item.MediaSources[0];
      var streams = (src && src.MediaStreams) || item.MediaStreams || [];
      var out = [];
      var video = null, audio = [], subs = [];
      for (var i = 0; i < streams.length; i++) {
        var s = streams[i];
        if (s.Type === 'Video' && !video) { video = s; }
        else if (s.Type === 'Audio') { audio.push(s); }
        else if (s.Type === 'Subtitle') { subs.push(s); }
      }
      if (video) {
        var hgt = video.Height || 0, wid = video.Width || 0;
        if (hgt >= 1600 || wid >= 3200) { out.push('4K'); }
        else if (hgt >= 700 || wid >= 1200) { out.push('HD'); }
        var rt = String(video.VideoRangeType || '');
        if (/^DOVI/i.test(rt)) { out.push('Dolby Vision'); }
        else if (/HDR10Plus/i.test(rt)) { out.push('HDR10+'); }
        else if (/HDR|HLG/i.test(rt) || video.VideoRange === 'HDR') { out.push('HDR'); }
      }
      var atmos = false, ch = 0, ad = false;
      for (var j = 0; j < audio.length; j++) {
        var t = (audio[j].Profile || '') + ' ' + (audio[j].DisplayTitle || '') + ' ' + (audio[j].Title || '');
        if (/atmos/i.test(t)) { atmos = true; }
        if (/descri|\bAD\b/i.test(audio[j].Title || '')) { ad = true; }
        ch = Math.max(ch, audio[j].Channels || 0);
      }
      if (atmos) { out.push('Dolby Atmos'); }
      else if (ch >= 8) { out.push('7.1'); }
      else if (ch >= 6) { out.push('5.1'); }
      if (subs.length) {
        out.push('CC');
        for (var k = 0; k < subs.length; k++) {
          var st = (subs[k].Title || '') + ' ' + (subs[k].DisplayTitle || '');
          if (subs[k].IsHearingImpaired || /\bSDH\b/i.test(st)) { out.push('SDH'); break; }
        }
      }
      if (ad) { out.push('AD'); }
      return out;
    }

    function badgeRow(list) {
      var row = el('span', 'jr-badges');
      list.forEach(function (b) { row.appendChild(el('span', 'jr-badge', b)); });
      return row;
    }

    // A series has no file of its own: its badges come from its first episode.
    // Badges for any title, worked out once per title and remembered (home banner, 0.8.0).
    // A movie from a list has no stream details, so it is asked for once on its own.
    var badgeCache = {};
    var badgeOrder = [];
    function badgesFor(item) {
      if (!item || !item.Id) { return Promise.resolve([]); }
      if (badgeCache[item.Id]) { return badgeCache[item.Id]; }
      var a = api();
      var full = (item.Type === 'Series' || item.Type === 'Season' || item.MediaSources || item.MediaStreams || !a)
        ? Promise.resolve(item)
        : getItem(item.Id).then(function (x) { return x || item; }, function () { return item; });
      var p = full.then(mediaItem).then(badges, function () { return []; });
      badgeCache[item.Id] = p;
      badgeOrder.push(item.Id);
      if (badgeOrder.length > 120) { delete badgeCache[badgeOrder.shift()]; }
      return p;
    }

    function mediaItem(item) {
      if (item.Type !== 'Series' && item.Type !== 'Season') { return Promise.resolve(item); }
      var a = api();
      var parent = item.Type === 'Season' ? item.Id : item.Id;
      return a.getItems(a.getCurrentUserId(), {
        ParentId: parent, IncludeItemTypes: 'Episode', Recursive: true, Limit: 1,
        SortBy: 'ParentIndexNumber,IndexNumber', Fields: 'MediaSources,MediaStreams', IsMissing: false
      }).then(function (r) { return (r.Items && r.Items[0]) || item; }, function () { return item; });
    }

    function nativeButton(page, sel) {
      var b = page.querySelector(sel);
      return b && !b.classList.contains('hide') ? b : null;
    }

    // Small line icons drawn in place (no icon font needed).
    var ICONS = {
      play_arrow: 'M8 5v14l11-7z',
      replay: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z',
      favorite: 'M12 21l-1.4-1.3C5.4 15 2 12 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.5-3.4 6.5-8.6 11.2z',
      favorite_border: 'M16.5 3c-1.7 0-3.4.8-4.5 2.1C10.9 3.8 9.2 3 7.5 3 4.4 3 2 5.4 2 8.5c0 3.8 3.4 6.9 8.6 11.5L12 21l1.4-1.3C18.6 15.4 22 12.3 22 8.5 22 5.4 19.6 3 16.5 3zm-4.4 15.6l-.1.1-.1-.1C7.1 14.2 4 11.4 4 8.5 4 6.5 5.5 5 7.5 5c1.5 0 3 1 3.6 2.4h1.9C13.5 6 15 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.9-3.1 5.7-7.9 10.1z',
      check: 'M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
      theaters: 'M18 3v2h-2V3H8v2H6V3H4v18h2v-2h2v2h8v-2h2v2h2V3h-2zM8 17H6v-2h2v2zm0-4H6v-2h2v2zm0-4H6V7h2v2zm10 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V7h2v2z',
      more_horiz: 'M6 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm12 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm-6 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
      headphones: 'M12 1a9 9 0 0 0-9 9v7c0 1.66 1.34 3 3 3h3v-8H5v-2c0-3.87 3.13-7 7-7s7 3.13 7 7v2h-4v8h3c1.66 0 3-1.34 3-3v-7a9 9 0 0 0-9-9z',
      subtitles: 'M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zM4 12h4v2H4v-2zm10 6H4v-2h10v2zm6 0h-4v-2h4v2zm0-4H10v-2h10v2z',
      video_library: 'M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8 12.5v-9l6 4.5-6 4.5z'
    };
    function drawIcon(name) {
      var ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(ns, 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('class', 'jr-ti__icon');
      svg.setAttribute('aria-hidden', 'true');
      var path = document.createElementNS(ns, 'path');
      path.setAttribute('d', ICONS[name] || '');
      path.setAttribute('fill', 'currentColor');
      svg.appendChild(path);
      return svg;
    }

    function roundButton(cls, label, icon, target) {
      var b = el('button', 'jr-ti__round ' + cls);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      b.title = label;
      b.appendChild(drawIcon(icon));
      b.setAttribute('data-icon', icon);
      b.addEventListener('click', function (e) { e.preventDefault(); target.click(); });
      return b;
    }

    // ---- 0.8.2/0.8.3: audio, subtitles and version on the TV title page ----------------------
    // 0.8.3: the choices come from the title's own file details (MediaSources), not from
    // Jellyfin's hidden drop-downs, which some apps leave empty or refill later (that undid the
    // choice). JellyReel remembers what you picked for each title while the app is open, and
    // writes it into Jellyfin's drop-downs (adding the entry if Jellyfin left it out) right
    // before Play, Resume and "play from the beginning", which read those drop-downs.
    var TRACKS = [
      { key: 'source', sel: '.selectSource', icon: 'video_library', label: 'Version' },
      { key: 'audio', sel: '.selectAudio', icon: 'headphones', label: 'Audio' },
      { key: 'subtitles', sel: '.selectSubtitles', icon: 'subtitles', label: 'Subtitles' }
    ];
    var picks = {};       // item id -> { source, audio, subtitles } (strings)
    var trackWatch = null;
    var menu = null;

    function playable(item) {
      return !!(item && item.MediaSources && item.MediaSources.length &&
        item.Type !== 'Series' && item.Type !== 'Season' && item.Type !== 'BoxSet');
    }
    function nativeValue(page, sel) {
      var s = page.querySelector(sel);
      return s && s.value !== '' && s.value != null ? String(s.value) : null;
    }
    function currentSource(page, item) {
      var list = item.MediaSources || [];
      var p = picks[item.Id] || {};
      var want = p.source != null ? p.source : nativeValue(page, '.selectSource');
      for (var i = 0; i < list.length; i++) { if (String(list[i].Id) === want) { return list[i]; } }
      return list[0] || null;
    }
    function streamsOf(src, type) {
      return ((src && src.MediaStreams) || []).filter(function (m) { return m.Type === type; })
        .sort(function (a, b) { return a.Index - b.Index; });
    }
    function trackName(m) {
      return m.DisplayTitle || m.Title || m.Language || ('Track ' + m.Index);
    }
    function choices(page, item, key) {
      var src = currentSource(page, item);
      if (!src) { return []; }
      if (key === 'source') {
        return (item.MediaSources || []).map(function (s, i) { return { value: String(s.Id), text: s.Name || ('Version ' + (i + 1)) }; });
      }
      if (key === 'audio') {
        return streamsOf(src, 'Audio').map(function (m) { return { value: String(m.Index), text: trackName(m) }; });
      }
      return [{ value: '-1', text: 'Off' }].concat(streamsOf(src, 'Subtitle').map(function (m) { return { value: String(m.Index), text: trackName(m) }; }));
    }
    // What will play: your pick, else what Jellyfin's drop-down says (if it is one of the
    // file's tracks), else the file's default.
    function currentValue(page, item, key) {
      var p = picks[item.Id] || {};
      if (p[key] != null) { return p[key]; }
      var src = currentSource(page, item);
      if (!src) { return null; }
      if (key === 'source') { return String(src.Id); }
      var list = choices(page, item, key);
      var nv = nativeValue(page, key === 'audio' ? '.selectAudio' : '.selectSubtitles');
      if (nv !== null && list.some(function (c) { return c.value === nv; })) { return nv; }
      if (key === 'audio') {
        if (src.DefaultAudioStreamIndex != null) { return String(src.DefaultAudioStreamIndex); }
        return list.length ? list[0].value : null;
      }
      return src.DefaultSubtitleStreamIndex != null ? String(src.DefaultSubtitleStreamIndex) : '-1';
    }
    function textFor(page, item, key, value) {
      var c = choices(page, item, key).filter(function (x) { return x.value === value; })[0];
      return c ? c.text : '';
    }
    function fireChange(s) {
      var ev;
      try { ev = new Event('change', { bubbles: true }); } catch (e) { ev = document.createEvent('Event'); ev.initEvent('change', true, false); }
      s.dispatchEvent(ev);
    }
    // Puts a value into one of Jellyfin's drop-downs, adding the entry if it is missing.
    function setNative(page, sel, value, text) {
      var s = page.querySelector(sel);
      if (!s || value == null) { return false; }
      var has = Array.prototype.some.call(s.options, function (o) { return o.value === value; });
      if (!has) {
        var o = document.createElement('option');
        o.value = value;
        o.textContent = text || value;
        o.setAttribute('data-jr-added', '1');
        s.appendChild(o);
      }
      if (s.value === value) { return false; }
      s.value = value;
      return true;
    }
    // Writes your picks into Jellyfin's drop-downs (called before every play, and whenever
    // Jellyfin redraws them).
    function applyPicks(page, item) {
      var p = picks[item.Id];
      if (!p) { return; }
      if (p.source != null && setNative(page, '.selectSource', p.source, textFor(page, item, 'source', p.source))) {
        fireChange(page.querySelector('.selectSource')); // Jellyfin redraws audio and subtitles
      }
      if (p.audio != null) { setNative(page, '.selectAudio', p.audio, textFor(page, item, 'audio', p.audio)); }
      if (p.subtitles != null) { setNative(page, '.selectSubtitles', p.subtitles, textFor(page, item, 'subtitles', p.subtitles)); }
    }

    // The line under the facts ("Audio: Chinese - AAC · Subtitles: Off") and the round buttons.
    // Audio and version show with 2 or more to choose from; subtitles with at least one.
    function paintTracks(page, block, item) {
      if (!block || !document.body.contains(block) || !playable(item)) { return; }
      var buttons = block.querySelector('.jr-ti__buttons');
      var line = block.querySelector('.jr-ti__tracks');
      var focusedKey = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-jr-track');
      Array.prototype.forEach.call(buttons.querySelectorAll('.jr-ti__track'), function (b) { b.parentNode.removeChild(b); });
      var before = buttons.querySelector('.jr-ti__more');
      var words = [];
      TRACKS.forEach(function (t) {
        var list = choices(page, item, t.key);
        var now = currentValue(page, item, t.key);
        var shown = t.key === 'subtitles' ? list.length > 1 : list.length > 1;
        if (t.key === 'audio' && list.length) { words.push('Audio: ' + textFor(page, item, 'audio', now)); }
        if (t.key === 'subtitles' && list.length > 1) { words.push('Subtitles: ' + textFor(page, item, 'subtitles', now)); }
        if (!shown) { return; }
        var b = el('button', 'jr-ti__round jr-ti__track jr-ti__track--' + (t.key === 'source' ? 'version' : t.key));
        b.type = 'button';
        b.setAttribute('aria-label', t.label + ': ' + textFor(page, item, t.key, now));
        b.title = t.label;
        b.setAttribute('data-jr-track', t.key);
        b.appendChild(drawIcon(t.icon));
        b.addEventListener('click', function (e) { e.preventDefault(); openMenu(page, block, item, t, b); });
        buttons.insertBefore(b, before || null);
        if (focusedKey === t.key) { try { b.focus(); } catch (e) { } }
      });
      line.textContent = words.join('  \u00B7  ');
      line.style.display = words.length ? '' : 'none';
    }

    function watchTracks(page, block, item) {
      if (trackWatch) { trackWatch.disconnect(); trackWatch = null; }
      paintTracks(page, block, item);
      var form = page.querySelector('.trackSelections');
      if (!form || typeof window.MutationObserver !== 'function') { return; }
      var soon = null;
      trackWatch = new MutationObserver(function () {
        if (soon) { return; }
        soon = setTimeout(function () {
          soon = null;
          applyPicks(page, item);   // Jellyfin redrew its drop-downs: put your picks back
          paintTracks(page, block, item);
        }, 120);
      });
      trackWatch.observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'disabled'] });
    }

    var BACK_KEYS = { Escape: 1, Backspace: 1, GoBack: 1, BrowserBack: 1 };
    function onMenuKey(e) {
      if (!menu) { return; }
      var code = e.keyCode || e.which;
      var items = Array.prototype.slice.call(menu.wrap.querySelectorAll('.jr-ti-menu__item'));
      var at = items.indexOf(document.activeElement);
      if (BACK_KEYS[e.key] || code === 27 || code === 8 || code === 461 || code === 10009) {
        e.preventDefault(); e.stopPropagation(); closeMenu(); return;
      }
      if (e.key === 'ArrowDown' || code === 40) { e.preventDefault(); e.stopPropagation(); (items[Math.min(items.length - 1, at + 1)] || items[0]).focus(); return; }
      if (e.key === 'ArrowUp' || code === 38) { e.preventDefault(); e.stopPropagation(); (items[Math.max(0, at - 1)] || items[0]).focus(); return; }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || code === 37 || code === 39) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.key === 'Enter' || code === 13) { e.stopPropagation(); } // the button's own click still runs
    }
    function closeMenu() {
      if (!menu) { return; }
      var m = menu;
      menu = null;
      window.removeEventListener('keydown', onMenuKey, true);
      if (m.wrap.parentNode) { m.wrap.parentNode.removeChild(m.wrap); }
      if (m.opener && document.body.contains(m.opener)) { try { m.opener.focus(); } catch (e) { } }
    }
    function openMenu(page, block, item, t, opener) {
      var list = choices(page, item, t.key);
      if (!list.length) { return; }
      closeMenu();
      var now = currentValue(page, item, t.key);
      var wrap = el('div', 'jr-ti-menu');
      var panel = el('div', 'jr-ti-menu__panel');
      panel.appendChild(el('div', 'jr-ti-menu__title', t.label));
      var box = el('div', 'jr-ti-menu__list');
      var focusMe = null;
      list.forEach(function (c) {
        var b = el('button', 'jr-ti-menu__item' + (c.value === now ? ' is-on' : ''));
        b.type = 'button';
        b.appendChild(drawIcon('check'));
        b.appendChild(el('span', 'jr-ti-menu__text', c.text));
        b.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          var p = picks[item.Id] || (picks[item.Id] = {});
          if (t.key === 'source') {
            p.source = c.value;
            delete p.audio;      // track numbers belong to a version
            delete p.subtitles;
          } else {
            p[t.key] = c.value;
          }
          applyPicks(page, item);
          closeMenu();
          paintTracks(page, block, item);
        });
        box.appendChild(b);
        if (c.value === now) { focusMe = b; }
      });
      panel.appendChild(box);
      wrap.appendChild(panel);
      wrap.addEventListener('click', function (e) { if (e.target === wrap) { closeMenu(); } });
      document.body.appendChild(wrap);
      menu = { wrap: wrap, opener: opener };
      window.addEventListener('keydown', onMenuKey, true);
      var f = focusMe || box.firstChild;
      if (f) { try { f.focus(); } catch (e) { } if (f.scrollIntoView) { f.scrollIntoView({ block: 'nearest' }); } }
    }

    function buildBlock(page, item, media) {
      var box = el('div', 'jr-ti');
      var left = el('div', 'jr-ti__main');
      var logo = imageUrl(item, 'Logo', 900);
      if (logo) {
        var img = el('img', 'jr-ti__logo');
        img.alt = item.Name || '';
        img.src = logo;
        left.appendChild(img);
      } else {
        left.appendChild(el('h1', 'jr-ti__name', item.Name || ''));
      }
      if (item.Type === 'Episode' && item.SeriesName) {
        left.appendChild(el('div', 'jr-ti__episode', (item.ParentIndexNumber != null ? 'Season ' + item.ParentIndexNumber + ' · ' : '') + (item.IndexNumber != null ? item.IndexNumber + '. ' : '') + (item.Name || '')));
      }
      var kind = item.Type === 'Series' ? 'TV Show' : item.Type === 'Episode' ? 'Episode' : item.Type === 'Season' ? 'Season' : 'Movie';
      var line = el('div', 'jr-ti__kind');
      line.appendChild(document.createTextNode([kind].concat((item.Genres || []).slice(0, 2)).join(' · ')));
      if (item.OfficialRating) { line.appendChild(el('span', 'jr-ti__rating', item.OfficialRating)); }
      left.appendChild(line);
      if (item.Overview) { left.appendChild(el('p', 'jr-ti__overview', item.Overview)); }
      var facts = el('div', 'jr-ti__facts');
      var bits = [];
      if (item.Type === 'Episode' && item.PremiereDate) {
        try { bits.push(new Date(item.PremiereDate).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })); } catch (e) { }
      } else if (item.ProductionYear) {
        bits.push(String(item.ProductionYear) + (item.Type === 'Series' && item.EndDate ? ' – ' + String(item.EndDate).slice(0, 4) : (item.Type === 'Series' && item.Status === 'Continuing' ? ' – Present' : '')));
      }
      if (item.Type === 'Series' && item.ChildCount) { bits.push(item.ChildCount + (item.ChildCount === 1 ? ' season' : ' seasons')); }
      else if (item.RunTimeTicks) { bits.push(runtimeText(item.RunTimeTicks)); }
      if (bits.length) { facts.appendChild(el('span', 'jr-ti__fact', bits.join(' · '))); }
      if (mode.badges) { facts.appendChild(badgeRow(badges(media))); }
      left.appendChild(facts);
      left.appendChild(el('div', 'jr-ti__tracks'));

      var buttons = el('div', 'jr-ti__buttons focuscontainer-x');
      var nPlay = nativeButton(page, '.btnPlay') || nativeButton(page, '.btnResume');
      if (nPlay) {
        var play = el('button', 'jr-ti__play');
        play.type = 'button';
        var label = (nPlay.getAttribute('title') || nPlay.textContent || '').trim();
        play.appendChild(drawIcon('play_arrow'));
        play.appendChild(el('span', 'jr-ti__play-label', label && label.length < 40 ? label : 'Play'));
        play.addEventListener('click', function (e) { e.preventDefault(); applyPicks(page, item); nPlay.click(); });
        buttons.appendChild(play);
      }
      var nReplay = nativeButton(page, '.btnReplay');
      if (nReplay) {
        var replay = roundButton('jr-ti__replay', 'Play from the beginning', 'replay', nReplay);
        // Your audio / subtitle picks go into Jellyfin's drop-downs first (capture: runs before the click above).
        replay.addEventListener('click', function () { applyPicks(page, item); }, true);
        buttons.appendChild(replay);
      }
      var nFav = nativeButton(page, '.btnUserRating, button[is="emby-ratingbutton"]');
      if (nFav) {
        var fav = roundButton('jr-ti__fav', 'Favourite', item.UserData && item.UserData.IsFavorite ? 'favorite' : 'favorite_border', nFav);
        fav.addEventListener('click', function () {
          setTimeout(function () {
            var on = nFav.classList.contains('ratingbutton-withrating') || nFav.getAttribute('data-isfavorite') === 'true';
            var old = fav.querySelector('.jr-ti__icon');
            fav.replaceChild(drawIcon(on ? 'favorite' : 'favorite_border'), old);
          }, 600);
        });
        buttons.appendChild(fav);
      }
      var nWatched = nativeButton(page, '.btnPlaystate, button[is="emby-playstatebutton"]');
      if (nWatched) { buttons.appendChild(roundButton('jr-ti__watched', 'Mark as watched', 'check', nWatched)); }
      var nTrailer = nativeButton(page, '.btnPlayTrailer');
      if (nTrailer) { buttons.appendChild(roundButton('jr-ti__trailer', 'Trailer', 'theaters', nTrailer)); }
      var nMore = nativeButton(page, '.btnMoreCommands');
      if (nMore) { buttons.appendChild(roundButton('jr-ti__more', 'More', 'more_horiz', nMore)); }
      left.appendChild(buttons);
      box.appendChild(left);

      var cast = (item.People || []).filter(function (x) { return x.Type === 'Actor'; }).slice(0, 3).map(function (x) { return x.Name; });
      if (cast.length) {
        var side = el('div', 'jr-ti__side');
        side.appendChild(el('span', 'jr-ti__label', 'Starring '));
        side.appendChild(document.createTextNode(cast.join(', ')));
        box.appendChild(side);
      }
      return box;
    }

    function clear(page) {
      closeMenu();
      if (trackWatch) { trackWatch.disconnect(); trackWatch = null; }
      var root = page || document;
      Array.prototype.forEach.call(root.querySelectorAll('.jr-ti, .jr-badges--native'), function (n) { n.parentNode.removeChild(n); });
      Array.prototype.forEach.call(root.querySelectorAll('.itemDetailPage.jr-ti-on'), function (n) { n.classList.remove('jr-ti-on'); });
    }

    // 0.8.3: the title's details are asked for the moment the page opens (in parallel with
    // Jellyfin drawing it), and Jellyfin's buttons are looked for every 60 ms (was 250 ms after
    // a 150 ms pause). The cover (DetailGate) is lifted once the block is in, or on failure.
    var fetched = null;
    function render(myVisit, id, tries) {
      if (myVisit !== visit || detailsId() !== id) { return; }
      var page = visiblePage();
      // Wait until Jellyfin has drawn its own buttons (they carry the play/resume logic).
      if (!page || (mode.layout && !nativeButton(page, '.btnPlay') && !nativeButton(page, '.btnResume') && tries < 60)) {
        setTimeout(function () { render(myVisit, id, tries + 1); }, 60);
        return;
      }
      (fetched && fetched.id === id ? fetched.p : load(id)).then(function (pair) {
        if (myVisit !== visit || detailsId() !== id) { return; }
        var item = pair[0], media = pair[1];
        clear(page);
        if (mode.layout) {
          var host = page.querySelector('.detailPageWrapperContainer') || page.querySelector('.detailPagePrimaryContainer') || page;
          var block = buildBlock(page, item, media);
          host.insertBefore(block, host.firstChild);
          page.classList.add('jr-ti-on');
          watchTracks(page, block, item);
          // Jellyfin focuses its own (now hidden) Play button: move focus to ours.
          var a = document.activeElement;
          if (!a || a === document.body || !a.offsetParent || (page.contains(a) && a.closest('.detailRibbon, .mainDetailButtons'))) {
            var first = block.querySelector('button');
            if (first) { try { first.focus(); } catch (e) { } }
          }
        } else if (mode.badges) {
          var list = badges(media);
          if (!list.length) { return; }
          var row = badgeRow(list);
          row.classList.add('jr-badges--native');
          var spot = page.querySelector('.itemMiscInfo-primary') || page.querySelector('.itemMiscInfo') || page.querySelector('.nameContainer');
          if (spot && spot.parentNode) { spot.parentNode.insertBefore(row, spot.nextSibling); }
        }
        DetailGate.done('ti');
      }).catch(function (e) { log('title page info failed', e); DetailGate.done('ti'); });
    }

    function load(id) {
      var p = getItem(id).then(function (item) {
        return mediaItem(item).then(function (media) { return [item, media]; });
      });
      fetched = { id: id, p: p };
      return p;
    }

    function onView() {
      var myVisit = ++visit;
      var id = detailsId();
      if (!id) { clear(); DetailGate.done('ti'); return; }
      load(id).then(null, function () { });
      render(myVisit, id, 0);
    }

    onViewChange(function () { if (running) { onView(); } });

    return {
      start: function (layout, showBadges) {
        var changed = mode.layout !== layout || mode.badges !== showBadges;
        mode = { layout: layout, badges: showBadges };
        if (running && !changed) { return; }
        running = true;
        clear();
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        clear();
      },
      badges: badges,
      badgesFor: badgesFor
    };
  })();

  var Episodes = (function () {
    var running = false;
    var visit = 0;
    var PAGE_SIZE = 30;

    function seasonLabel(season) {
      if (season.IndexNumber === 0) { return 'Specials'; }
      return season.Name || ('Season ' + season.IndexNumber);
    }

    function episodeRow(ep, device) {
      var row = el('button', 'jr-ep');
      row.type = 'button';
      if (ep.UserData && ep.UserData.Played) { row.classList.add('is-played'); }

      var thumb = el('div', 'jr-ep__thumb');
      var src = imageUrl(ep, 'Primary', device === 'phone' ? 320 : 400) || imageUrl(ep, 'Thumb', 400);
      if (src) {
        var img = el('img', 'jr-ep__img');
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.src = src;
        thumb.appendChild(img);
      }
      thumb.appendChild(el('span', 'jr-ep__playicon', '\u25B6\uFE0E'));
      var pct = ep.UserData && ep.UserData.PlayedPercentage;
      if (pct && pct > 0 && pct < 100) {
        var bar = el('div', 'jr-ep__progress');
        var fillBar = el('span');
        fillBar.style.width = Math.round(pct) + '%';
        bar.appendChild(fillBar);
        thumb.appendChild(bar);
      }
      row.appendChild(thumb);

      var text = el('div', 'jr-ep__text');
      var head = el('div', 'jr-ep__head');
      head.appendChild(el('span', 'jr-ep__num', ep.IndexNumber != null ? String(ep.IndexNumber) : ''));
      head.appendChild(el('span', 'jr-ep__name', ep.Name || ''));
      head.appendChild(el('span', 'jr-ep__time', runtimeText(ep.RunTimeTicks)));
      if (ep.UserData && ep.UserData.Played) { head.appendChild(el('span', 'jr-ep__check', '✓')); }
      text.appendChild(head);
      if (ep.Overview) { text.appendChild(el('p', 'jr-ep__overview', ep.Overview)); }
      row.appendChild(text);

      row.addEventListener('click', function () { play(ep); });
      return row;
    }

    function showSeason(section, series, season, device, myVisit) {
      var a = api();
      var list = section.querySelector('.jr-episodes__list');
      list.innerHTML = '';
      list.appendChild(el('div', 'jr-episodes__loading', 'Loading episodes...'));

      var buttons = section.querySelectorAll('.jr-season');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('is-active', buttons[i].getAttribute('data-id') === season.Id);
      }

      a.getEpisodes(series.Id, {
        seasonId: season.Id,
        userId: a.getCurrentUserId(),
        Fields: 'Overview,PrimaryImageAspectRatio',
        EnableUserData: true
      }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(section)) { return; }
        var eps = (res && res.Items) || [];
        list.innerHTML = '';
        if (!eps.length) { list.appendChild(el('div', 'jr-episodes__loading', 'No episodes in this season.')); return; }
        var shown = 0;
        var more = el('button', 'jr-btn jr-btn--secondary jr-episodes__more', 'Show more episodes');
        more.type = 'button';
        // Long seasons (anime can have hundreds of episodes) are shown 30 at a time.
        var showNext = function () {
          var end = Math.min(eps.length, shown + PAGE_SIZE);
          for (; shown < end; shown++) { list.insertBefore(episodeRow(eps[shown], device), more.parentNode ? more : null); }
          if (shown >= eps.length && more.parentNode) { more.parentNode.removeChild(more); }
        };
        more.addEventListener('click', showNext);
        showNext();
        if (shown < eps.length) { list.appendChild(more); }
      }, function (err) {
        log('episodes: could not load', err);
        list.innerHTML = '';
        list.appendChild(el('div', 'jr-episodes__loading', 'Could not load episodes.'));
      });
    }

    function render(page, series, myVisit) {
      var a = api();
      var device = state.device;
      removeAll('.jr-episodes');

      a.getSeasons(series.Id, { userId: a.getCurrentUserId(), Fields: 'ItemCounts' }).then(function (res) {
        if (myVisit !== visit) { return; }
        var seasons = (res && res.Items) || [];
        if (!seasons.length) { return; }

        var section = el('div', 'jr-episodes verticalSection jr-episodes--' + device);
        var head = el('div', 'jr-episodes__head');
        head.appendChild(el('h2', 'sectionTitle jr-episodes__title', 'Episodes'));
        var picker = el('div', 'jr-seasons');
        seasons.forEach(function (season) {
          var b = el('button', 'jr-season', seasonLabel(season));
          b.type = 'button';
          b.setAttribute('data-id', season.Id);
          b.addEventListener('click', function () { showSeason(section, series, season, device, myVisit); });
          picker.appendChild(b);
        });
        head.appendChild(picker);
        section.appendChild(head);
        section.appendChild(el('div', 'jr-episodes__list'));

        // Where to put it: in place of Jellyfin's "Seasons" row if we can find it,
        // otherwise at the top of the page's content.
        var seasonsRow = page.querySelector('#childrenCollapsible');
        var anchor = seasonsRow || page.querySelector('.detailPageContent') || page.querySelector('.detailPagePrimaryContainer');
        if (!anchor) { return; }
        if (seasonsRow) {
          seasonsRow.parentNode.insertBefore(section, seasonsRow);
          seasonsRow.classList.add('jr-replaced');
        } else if (anchor.classList.contains('detailPageContent')) {
          anchor.insertBefore(section, anchor.firstChild);
        } else {
          anchor.parentNode.insertBefore(section, anchor.nextSibling);
        }

        // Start on the season of the next episode to watch; otherwise the first real season.
        a.getNextUpEpisodes({ SeriesId: series.Id, UserId: a.getCurrentUserId(), Limit: 1 }).then(function (next) {
          var nextEp = next && next.Items && next.Items[0];
          var start = null;
          if (nextEp && nextEp.SeasonId) {
            start = seasons.filter(function (s) { return s.Id === nextEp.SeasonId; })[0] || null;
          }
          if (!start) { start = seasons.filter(function (s) { return s.IndexNumber !== 0; })[0] || seasons[0]; }
          showSeason(section, series, start, device, myVisit);
        }, function () {
          showSeason(section, series, seasons[0], device, myVisit);
        });
      }, function (err) {
        log('episodes: could not load seasons', err);
      });
    }

    function onView() {
      if (!running) { return; }
      var id = detailsId();
      if (!id) { return; }
      var myVisit = ++visit;
      getItem(id).then(function (item) {
        if (myVisit !== visit || !item || item.Type !== 'Series') { return; }
        waitFor(function () {
          var page = visiblePage();
          if (!page || detailsId() !== id) { return null; }
          return page.querySelector('#childrenCollapsible, .detailPageContent') ? page : null;
        }, 8000, function (page) {
          if (myVisit !== visit) { return; }
          render(page, item, myVisit);
        });
      }, function (err) {
        log('episodes: could not load item', err);
      });
    }

    onViewChange(function () { onView(); });

    return {
      start: function () {
        if (running) { return; }
        running = true;
        onView();
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        visit++;
        removeAll('.jr-episodes');
        var replaced = document.querySelectorAll('.jr-replaced');
        for (var i = 0; i < replaced.length; i++) { replaced[i].classList.remove('jr-replaced'); }
      }
    };
  })();

  // ---- Phase 4: wide focus panel (TV) and hover panel (web) ---------------------------
  // The real Jellyfin card is never resized or moved. A separate panel is placed on top of it, so
  // the page is never re-laid out and Jellyfin's own row scrolling stays smooth.
  var Panel = (function () {
    var running = false;
    var mode = null;          // 'tv' or 'web'
    var timer = null;
    var hideTimer = null;
    var panel = null;
    var current = null;       // card the panel belongs to
    var pending = null;       // TV: focused card whose panel is still waiting to open

    function cardFrom(node) {
      while (node && node !== document && node.nodeType === 1) {
        if (node.classList.contains('card') && node.getAttribute('data-id')) { return node; }
        node = node.parentNode;
      }
      return null;
    }

    // Only cards in horizontal rows (home rows, "More Like This"), not library grids.
    // Rows come from Jellyfin and from plugins such as Home Screen Sections, which do not all
    // use the same scroller, so a row is any items container that is not a grid or a list.
    function inRow(card) {
      if (!card.closest) { return false; }
      if (card.closest('.emby-scroller, .scrollX, .scrollSlider')) { return true; }
      var box = card.closest('.itemsContainer');
      return !!(box && !box.classList.contains('vertical-wrap') && !box.classList.contains('vertical-list'));
    }

    function supported(card) {
      var type = card.getAttribute('data-type');
      return type === 'Movie' || type === 'Series' || type === 'Episode' || type === 'Season';
    }

    function close() {
      Preview.stop('panel');
      if (timer) { clearTimeout(timer); timer = null; }
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      if (panel && panel.parentNode) { panel.parentNode.removeChild(panel); }
      panel = null;
      current = null;
      pending = null;
    }

    function ratio() {
      var r = parseFloat(state.config.panelRatio);
      return r >= 1.3 && r <= 2.6 ? r : 1.8;
    }

    function fillPanel(box, item, w, portrait) {
      if (!box.parentNode) { return; }
      box.classList.remove('jr-panel--loading');
      var media = box.querySelector('.jr-panel__media');
      var src = portrait
        ? (imageUrl(item, 'Primary', w * 1.5) || imageUrl(item, 'Backdrop', w * 1.5))
        : item.Type === 'Episode'
        ? (imageUrl(item, 'Primary', w * 1.25) || imageUrl(item, 'Backdrop', w * 1.25))
        : (imageUrl(item, 'Backdrop', w * 1.25) || imageUrl(item, 'Thumb', w * 1.25) || imageUrl(item, 'Primary', w * 1.25));
      if (src) {
        var img = el('img', 'jr-panel__img');
        img.alt = '';
        img.decoding = 'async';
        img.onload = function () { img.classList.add('is-loaded'); };
        img.src = src;
        media.appendChild(img);
      }
      media.appendChild(el('div', 'jr-panel__shade'));
      var logo = portrait ? null : imageUrl(item, 'Logo', Math.min(500, w * 0.6));
      if (portrait) {
        // The poster already shows the title.
      } else if (logo) {
        var l = el('img', 'jr-panel__logo');
        l.alt = '';
        l.src = logo;
        media.appendChild(l);
      } else {
        media.appendChild(el('div', 'jr-panel__name', item.Type === 'Episode' ? (item.SeriesName || item.Name) : item.Name));
      }

      var info = el('div', 'jr-panel__info');
      if (item.Type === 'Episode') { info.appendChild(el('div', 'jr-panel__epname', item.Name || '')); }
      info.appendChild(el('div', 'jr-panel__meta', metaLine(item)));
      if (state.config.panelShowSynopsis && item.Overview) {
        info.appendChild(el('p', 'jr-panel__overview', item.Overview));
      }
      if (mode === 'web') {
        var buttons = el('div', 'jr-panel__buttons');
        var p = el('button', 'jr-round jr-round--play', '\u25B6\uFE0E');
        p.type = 'button';
        p.title = 'Play';
        p.addEventListener('click', function (e) { e.stopPropagation(); close(); play(item); });
        var f = el('button', 'jr-round', item.UserData && item.UserData.IsFavorite ? '✓' : '+');
        f.type = 'button';
        f.title = 'My List';
        f.addEventListener('click', function (e) { e.stopPropagation(); toggleFavourite(item, f, ['+', '✓']); });
        var m = el('button', 'jr-round', '⌄');
        m.type = 'button';
        m.title = 'More Info';
        m.addEventListener('click', function (e) { e.stopPropagation(); close(); openDetails(item); });
        buttons.appendChild(p);
        buttons.appendChild(f);
        buttons.appendChild(m);
        info.appendChild(buttons);
        media.addEventListener('click', function () { close(); openDetails(item); });
      }
      if (mode === 'tv') {
        // TV: name, details and synopsis sit inside the picture over a dark fade, so the panel
        // never spills over the row below.
        var named = media.querySelector('.jr-panel__logo, .jr-panel__name');
        if (named) { info.insertBefore(named, info.firstChild); }
        media.appendChild(info);
      } else {
        box.appendChild(info);
      }
    }

    function open(card) {
      var imgBox = card.querySelector('.cardScalable') || card;
      var r = imgBox.getBoundingClientRect();
      if (r.width < 20 || r.height < 20 || r.bottom < 0 || r.top > window.innerHeight) { return; }
      var vw = window.innerWidth;
      var portrait = false;
      var w;
      var h;
      var left;
      var top;
      if (mode === 'tv') {
        // Portrait poster: same height, opens into a wide landscape panel (Netflix style).
        // Landscape card: grows about 35% so the focused title clearly stands out (Jellyfin's
        // own focus zoom is already about 5%, so 20% looked like no change in 0.7.4).
        var landscape = r.width >= r.height;
        h = Math.round(landscape ? r.height * 1.35 : r.height);
        w = Math.min(Math.round(h * ratio()), Math.round(vw * 0.62));
        if (landscape && w < r.width * 1.35) { w = Math.round(r.width * 1.35); }
        if (landscape) { h = Math.min(h, Math.round(window.innerHeight * 0.8)); }
        left = Math.max(8, Math.min(landscape ? r.left - (w - r.width) / 2 : r.left, vw - w - 8));
        top = Math.max(8, Math.min(r.top - (h - r.height) / 2, window.innerHeight - h - 8));
      } else if (r.height > r.width * 1.1 && Preview.enabled('panel') && deviceClip().panel) {
        // Web with preview clips: a portrait poster opens into a wide panel, like on the TV,
        // so the (landscape) clip is seen whole. (0.7.9: the tall poster panel showed only
        // about a third of the clip.)
        w = Math.min(Math.round(r.width * 2.3), Math.round(vw * 0.5));
        w = Math.max(w, 320);
        h = Math.round(w / 1.78);
        left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
        top = Math.max(8, Math.min(r.top + r.height / 2 - h / 2 - 60, window.innerHeight - h - 200));
      } else if (r.height > r.width * 1.1) {
        // Web, portrait poster: the same kind of enlarged panel as for landscape cards, but
        // with the portrait poster on top and the details below it.
        portrait = true;
        w = Math.round(r.width * 1.45);
        h = Math.round(w * r.height / r.width);
        var room = window.innerHeight - 16;
        var infoGuess = 190;
        if (h + infoGuess > room) {
          // Keep the whole panel on screen on short windows.
          h = Math.max(Math.round(r.height), room - infoGuess);
          w = Math.round(h * r.width / r.height);
        }
        left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
        top = Math.max(8, Math.min(r.top - (h - r.height) / 2, window.innerHeight - h - infoGuess - 8));
      } else {
        w = Math.max(320, Math.round(r.width * 1.6));
        h = Math.round(w / 1.78);
        left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, vw - w - 8));
        top = Math.max(8, r.top - (h - r.height) / 2);
      }

      var box = el('div', 'jr-panel jr-panel--' + mode + (portrait ? ' jr-panel--portrait' : '') + ' jr-panel--loading');
      box.style.left = Math.round(left) + 'px';
      box.style.top = Math.round(top) + 'px';
      box.style.width = w + 'px';
      var media = el('div', 'jr-panel__media');
      media.style.height = h + 'px';
      box.appendChild(media);
      document.body.appendChild(box);
      panel = box;
      current = card;

      if (mode === 'web') {
        box.addEventListener('mouseleave', function () { scheduleHide(); });
        box.addEventListener('mouseenter', function () { if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; } });
      }

      // TV: the panel simply lies over the next card or two. Until 0.7.5 those cards slid to the
      // right while it was open and slid back when focus moved on, at the same moment Jellyfin
      // scrolled the row: the row looked as if it was being dragged, and cards overlapped.
      // JellyReel no longer moves any real card.

      getItem(card.getAttribute('data-id')).then(function (item) {
        if (panel !== box) { return; }
        fillPanel(box, item, w, portrait);
        // TV: the preview clip starts about 2.5 s after focus landed on the card (counted from
        // the focus, so the panel's own wait is taken off), under the dark fade and the text.
        if ((mode === 'tv' || mode === 'web') && deviceClip().panel) {
          var total = parseInt(state.config.previewPanelDelayMs, 10);
          // Counted from when focus landed (TV) or the mouse came to rest (web).
          var waited = mode === 'tv' ? parseInt(state.config.panelFocusDelayMs, 10) : parseInt(state.config.panelHoverDelayMs, 10);
          waited = waited >= 100 ? waited : (mode === 'tv' ? 300 : 500);
          total = total >= 500 ? total : 2500;
          Preview.schedule('panel', box.querySelector('.jr-panel__media'), item.Id, total - waited, '.jr-panel__shade');
        }
      }, function (err) {
        log('panel: could not load item', err);
        if (panel === box) { close(); }
      });
    }

    function scheduleHide() {
      if (hideTimer) { clearTimeout(hideTimer); }
      hideTimer = setTimeout(close, 150);
    }

    // ---- TV: focus with the remote ----
    function onFocusIn(e) {
      var card = cardFrom(e.target);
      if (card && card === current && panel) { return; }
      close();
      if (!card || !inRow(card) || !supported(card)) { return; }
      pending = card;
      var delay = parseInt(state.config.panelFocusDelayMs, 10);
      timer = setTimeout(function () {
        timer = null;
        whenStill(card, 0, null);
      }, delay >= 100 ? delay : 300);
    }

    // On the TV, Jellyfin slides the row (and the page) into place after focus moves. Opening
    // during that slide put the panel in the wrong place or not at all (0.5.x: "mostly not
    // showing"). Wait until the card has stayed in the same spot for a moment, then open.
    function whenStill(card, tries, last) {
      if (cardFrom(document.activeElement) !== card) { pending = null; return; }
      var box = (card.querySelector('.cardScalable') || card).getBoundingClientRect();
      var now = Math.round(box.left) + ',' + Math.round(box.top);
      if (now === last || tries >= 10) { pending = null; open(card); return; }
      timer = setTimeout(function () {
        timer = null;
        whenStill(card, tries + 1, now);
      }, 90);
    }

    // ---- Web: mouse hover ----
    function onMouseOver(e) {
      if (panel && panel.contains(e.target)) { return; }
      var card = cardFrom(e.target);
      if (card && inRow(card) && supported(card)) {
        if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        if (card === current && panel) { return; }
        if (timer) { clearTimeout(timer); }
        var delay = parseInt(state.config.panelHoverDelayMs, 10);
        timer = setTimeout(function () {
          timer = null;
          close();
          open(card);
        }, delay >= 100 ? delay : 500);
      } else {
        if (timer) { clearTimeout(timer); timer = null; }
        if (panel) { scheduleHide(); }
      }
    }

    // The panel is placed by screen position, so any scrolling closes it. On the TV it opens
    // again once the scrolling has stopped and the card is still focused.
    // 0.7.4 bug: moving up/down scrolls the page, and moving left/right along a row of wide
    // cards scrolls the row, both while the panel was still waiting to open. That wait was
    // thrown away and never restarted, so those cards never opened.
    function onScroll() {
      if (!panel && !timer) { return; }
      var card = current || pending;
      close();
      if (mode === 'tv' && card && cardFrom(document.activeElement) === card) {
        pending = card;
        timer = setTimeout(function () {
          timer = null;
          whenStill(card, 0, null);
        }, 200);
      }
    }

    onViewChange(function () { close(); });

    return {
      start: function (device) {
        var wanted = device === 'tv' ? 'tv' : (device === 'web' ? 'web' : null);
        if (running && wanted === mode) { return; }
        this.stop();
        if (!wanted) { return; }
        mode = wanted;
        running = true;
        if (mode === 'tv') {
          document.addEventListener('focusin', onFocusIn, true);
        } else {
          document.addEventListener('mouseover', onMouseOver, true);
        }
        window.addEventListener('scroll', onScroll, { capture: true, passive: true });
      },
      stop: function () {
        if (!running) { return; }
        running = false;
        document.removeEventListener('focusin', onFocusIn, true);
        document.removeEventListener('mouseover', onMouseOver, true);
        window.removeEventListener('scroll', onScroll, { capture: true, passive: true });
        close();
        mode = null;
      }
    };
  })();

  // ---- Device detection -------------------------------------------------------------
  // tv:    LG webOS / Samsung Tizen apps, or anyone who picked Jellyfin's TV layout
  // phone: Jellyfin's mobile layout (phone apps, small touch screens)
  // web:   everything else (desktop browsers, Jellyfin Media Player)
  function detectDevice() {
    var ua = navigator.userAgent || '';
    var html = document.documentElement;
    if (/Web0S|webOS|Tizen|SMART-TV|SmartTV/i.test(ua) || html.classList.contains('layout-tv')) {
      return 'tv';
    }
    if (html.classList.contains('layout-mobile')) {
      return 'phone';
    }
    if (html.classList.contains('layout-desktop')) {
      return 'web';
    }
    // Jellyfin has not chosen a layout yet: guess from the screen.
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    return coarse && Math.min(window.innerWidth, window.innerHeight) < 600 ? 'phone' : 'web';
  }

  function deviceAllowed(device, c) {
    if (device === 'tv') { return c.tvEnabled; }
    if (device === 'phone') { return c.phoneEnabled; }
    return c.webEnabled;
  }

  // ---- Style sheets -----------------------------------------------------------------
  function setLink(id, href) {
    var link = document.getElementById(id);
    if (!href) {
      if (link) { link.parentNode.removeChild(link); }
      return;
    }
    if (!link) {
      link = document.createElement('link');
      link.id = id;
      link.rel = 'stylesheet';
      // Appended last in <head> so it wins over earlier themes with the same specificity.
      document.head.appendChild(link);
    }
    if (link.getAttribute('href') !== href) {
      link.setAttribute('href', href);
    }
  }

  function applyColours(c) {
    var root = document.documentElement.style;
    if (/^#[0-9a-fA-F]{3,8}$/.test(c.accentColor || '')) { root.setProperty('--jr-accent', c.accentColor); }
    if (/^#[0-9a-fA-F]{3,8}$/.test(c.accentColor2 || '')) { root.setProperty('--jr-accent-2', c.accentColor2); }
    var gap = parseInt(c.cardGapPx, 10);
    // One setting for the TV and the web (phones keep their own tighter spacing).
    if (gap >= 0 && gap <= 40) { root.setProperty('--jr-gap-tv', gap + 'px'); root.setProperty('--jr-gap', gap + 'px'); }
  }

  function setClass(name, on) {
    document.documentElement.classList.toggle(name, !!on);
  }

  function apply() {
    var c = state.config;
    var html = document.documentElement;
    var device = detectDevice();
    var on = c.enabled && !c.safeMode && deviceAllowed(device, c);

    if (device !== state.device) {
      log('device:', device);
    }
    state.device = device;

    if (!on) {
      html.removeAttribute('data-jellyreel');
      html.removeAttribute('data-jellyreel-theme');
      ['jellyreel-theme-base', 'jellyreel-theme-device', 'jellyreel-banner', 'jellyreel-genres', 'jellyreel-details', 'jellyreel-panel'].forEach(function (id) { setLink(id, null); });
      setClass('jr-hide-poster', false);
      setClass('jr-hide-card-titles', false);
      setClass('jr-tv-cards-large', false);
      setClass('jr-tv-cards-xlarge', false);
      Banner.stop();
      Genres.stop();
      Collections.stop();
      Festive.stop();
      Episodes.stop();
      DetailBg.stop();
      TitleInfo.stop();
      Panel.stop();
      Preview.stop();
      return;
    }

    html.setAttribute('data-jellyreel', device);
    var v = '?v=' + encodeURIComponent(state.version || '0');

    if (c.themeEnabled) {
      html.setAttribute('data-jellyreel-theme', 'on');
      setLink('jellyreel-theme-base', BASE + 'theme/base.css' + v);
      setLink('jellyreel-theme-device', BASE + 'theme/' + device + '.css' + v);
    } else {
      html.removeAttribute('data-jellyreel-theme');
      setLink('jellyreel-theme-base', null);
      setLink('jellyreel-theme-device', null);
    }

    if (c.bannerEnabled) {
      setLink('jellyreel-banner', BASE + 'theme/banner.css' + v);
      Banner.start();
    } else {
      setLink('jellyreel-banner', null);
      Banner.stop();
    }

    // genres.css styles both box rows (genres and collections) and the festive row.
    setLink('jellyreel-genres', (c.genresEnabled || c.collectionsEnabled || c.festiveEnabled) ? BASE + 'theme/genres.css' + v : null);
    if (c.genresEnabled) { Genres.start(); } else { Genres.stop(); }
    if (c.collectionsEnabled) { Collections.start(); } else { Collections.stop(); }
    if (c.festiveEnabled) { Festive.start(); } else { Festive.stop(); }

    // TV and web (phones keep Jellyfin's own header picture, which already works there).
    var detailBgOn = c.detailsBackdrop && device !== 'phone';
    var phoneClipOn = device === 'phone' && c.clipsEnabled && c.previewsPhone === true && c.previewPhoneDetails !== false;
    var detailsOn = c.episodesEnabled || c.hidePosterOnDetails || detailBgOn || phoneClipOn || (device === 'tv' && c.titleLayoutTv !== false) || c.qualityBadges !== false;
    setLink('jellyreel-details', detailsOn ? BASE + 'theme/details.css' + v : null);
    var leftOn = c.hidePosterOnDetails && device !== 'phone';
    if (phoneClipOn) { PhoneClip.start(); } else { PhoneClip.stop(); }
    // The class first: the left-align pass checks it (0.8.3).
    setClass('jr-hide-poster', c.hidePosterOnDetails && device !== 'phone');
    if (detailBgOn || leftOn) { DetailBg.start(detailBgOn); } else { DetailBg.stop(); }
    if (c.episodesEnabled) { Episodes.start(); } else { Episodes.stop(); }
    var tiLayout = device === 'tv' && c.titleLayoutTv !== false;
    var tiBadges = c.qualityBadges !== false;
    if (tiLayout || tiBadges) { TitleInfo.start(tiLayout, tiBadges); } else { TitleInfo.stop(); }

    var panelOn = c.panelEnabled && device !== 'phone';
    setLink('jellyreel-panel', panelOn ? BASE + 'theme/panel.css' + v : null);
    setClass('jr-hide-card-titles', panelOn && device === 'tv' && c.hideCardTitlesTv);
    var size = device === 'tv' && c.themeEnabled ? c.tvCardSize : 'default';
    setClass('jr-tv-cards-large', size === 'large');
    setClass('jr-tv-cards-xlarge', size === 'xlarge');
    if (panelOn) { Panel.start(device); } else { Panel.stop(); }
  }

  // Jellyfin sets layout-tv / layout-mobile / layout-desktop on <html> after start-up,
  // and changes it when the user picks another layout: follow those changes.
  function watchLayout() {
    if (!window.MutationObserver) { return; }
    var last = detectDevice();
    new MutationObserver(function () {
      var now = detectDevice();
      if (now !== last) {
        last = now;
        apply();
      }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  }

  function start(config) {
    state.config = config;
    state.version = config.version;
    applyColours(config);
    apply();
    watchLayout();
    log('started, version', config.version);
  }

  if (skippedByUrl()) {
    return;
  }

  var xhr = new XMLHttpRequest();
  xhr.open('GET', BASE + 'ClientConfig', true);
  xhr.timeout = 8000;
  xhr.onload = function () {
    if (xhr.status !== 200) { return; }
    try {
      start(JSON.parse(xhr.responseText));
    } catch (e) {
      if (window.console) { console.warn('[JellyReel] could not start:', e); }
    }
  };
  xhr.send();
})();
