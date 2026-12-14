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
      return { sound: c.previewPhoneSound !== false, panel: false, banner: false, details: c.previewPhoneDetails !== false };
    }
    return { sound: c.previewSound !== false, panel: c.previewPanel !== false, banner: c.previewBanner !== false };
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (text != null) { e.textContent = text; }
    return e;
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
  function getItem(id) {
    if (itemCache[id]) { return Promise.resolve(itemCache[id]); }
    var a = api();
    if (!a) { return Promise.reject(new Error('no ApiClient')); }
    return a.getItem(a.getCurrentUserId(), id).then(function (item) {
      itemCache[id] = item;
      itemCacheOrder.push(id);
      if (itemCacheOrder.length > 150) { delete itemCache[itemCacheOrder.shift()]; }
      return item;
    });
  }

  // One listener for page changes, shared by all modules.
  var viewHandlers = [];
  var viewListening = false;
  function onViewChange(fn) {
    viewHandlers.push(fn);
    if (!viewListening) {
      viewListening = true;
      var fire = function () {
        for (var i = 0; i < viewHandlers.length; i++) {
          try { viewHandlers[i](); } catch (e) { log('view handler failed', e); }
        }
      };
      // Jellyfin fires "viewshow" each time a page is shown; hashchange covers older versions.
      document.addEventListener('viewshow', fire);
      window.addEventListener('hashchange', fire);
    }
  }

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
      if (state.device === 'phone') { return owner === 'details' && c.previewsPhone === true && c.previewPhoneDetails !== false; }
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
      var box = v && v.parentNode && v.parentNode.closest ? v.parentNode.closest('.jr-panel, .jr-banner') : null;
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

    function start(token, holder, id, before) {
      var v = document.createElement('video');
      v.className = 'jr-preview';
      v.setAttribute('playsinline', '');
      v.setAttribute('preload', 'auto');
      v.muted = !deviceClip().sound;
      v.addEventListener('playing', function () { v.classList.add('is-playing'); mark(v, true); });
      v.addEventListener('ended', function () {
        // Fade back to the picture, then free the video.
        v.classList.remove('is-playing');
        mark(v, false);
        setTimeout(function () { if (current === token) { stop(); } }, 500);
      });
      v.addEventListener('error', function () { if (current === token) { stop(); } });
      v.src = clipUrl(id);
      token.video = v;
      // Phones: a small sound button on the picture (phones usually start clips silently).
      if (token.owner === 'details') {
        var b = el('button', 'jr-clip-sound');
        b.type = 'button';
        b.setAttribute('aria-label', 'Sound on or off');
        var paint = function () { b.textContent = v.muted ? '\uD83D\uDD07' : '\uD83D\uDD0A'; };
        b.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          v.muted = !v.muted;
          paint();
        });
        v.addEventListener('volumechange', paint);
        v.addEventListener('playing', paint);
        paint();
        holder.appendChild(b);
        token.button = b;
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
            if (again && again.catch) { again.catch(function () { if (current === token) { stop(); } }); }
          } else {
            stop();
          }
        });
      }
    }

    // Plays the clip of item `id` inside `holder` after `delay` ms, unless something else
    // happens first. `owner` is "panel" or "banner"; `before` is the element the video goes
    // under (the dark fade), so the text stays on top.
    function schedule(owner, holder, id, delay, beforeSelector) {
      stop();
      if (!enabled(owner) || !holder || !id) { return; }
      var token = { owner: owner, timer: null, video: null };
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

    function busy() { return !!current; } // a clip is playing or waiting to start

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

    function homeContainer() {
      var page = visiblePage();
      return page ? page.querySelector('.homeSectionsContainer') : null;
    }

    function fill(box, item, device) {
      Preview.stop('banner');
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
        info.appendChild(el('h2', 'jr-banner__title', item.Name || ''));
      }
      info.appendChild(el('div', 'jr-banner__meta', metaLine(item)));
      if (device !== 'phone' && item.Overview) {
        info.appendChild(el('p', 'jr-banner__overview', item.Overview));
      }

      var buttons = el('div', 'jr-banner__buttons');
      var playBtn = el('button', 'jr-btn jr-btn--play', '\u25B6\uFE0E Play');
      playBtn.type = 'button';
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
      buttons.appendChild(second);
      info.appendChild(buttons);
      box.appendChild(info);

      // Tapping the picture on a phone opens the title, like Netflix.
      if (device === 'phone') {
        media.addEventListener('click', function () { openDetails(item); });
      }

      // TV: the title's preview clip starts after a few seconds, under the dark fade.
      if (device === 'tv' && !box._jrTopWatch) {
        box._jrTopWatch = true;
        box.addEventListener('focusin', function () { keepBannerTop(box); });
      }
      if ((device === 'tv' || device === 'web') && deviceClip().banner) {
        box._jrClip = { media: media, id: item.Id };
        watchVisible(box);
        watchFocus();
        if (bannerVisible(box) && focusAllowsClip(box)) { scheduleClip(box); }
      }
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
      Preview.schedule('banner', c.media, c.id, wait >= 500 ? wait : 3000, null);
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
        Limit: 15,
        ImageTypes: 'Backdrop',
        Fields: 'Overview,Genres,ProductionYear,EndDate,Status,OfficialRating,RunTimeTicks,ChildCount',
        EnableUserData: true,
        EnableTotalRecordCount: false
      };
      if (ids.length) { q.ParentId = ids[Math.floor(Math.random() * ids.length)].trim(); }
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
      if (old) { old.parentNode.removeChild(old); }
      if (rotateTimer) { clearInterval(rotateTimer); rotateTimer = null; }

      var device = state.device;
      var box = el('div', 'jr-banner jr-banner--' + device + ' jr-banner--loading');
      // Space is reserved straight away so the rows below don't jump when the picture arrives.
      // The banner always sits above the genre boxes.
      var boxRow = page.querySelector(':scope > .jr-genres, :scope > .jr-collections');
      page.insertBefore(box, boxRow || container);

      a.getItems(a.getCurrentUserId(), query()).then(function (res) {
        if (myVisit !== visit || !document.body.contains(box)) { return; }
        var items = order((res && res.Items) || []);
        if (!items.length) { box.parentNode.removeChild(box); log('banner: no titles found'); return; }
        var index = 0;
        fill(box, items[0], device);
        var secs = parseInt(state.config.bannerRotateSeconds, 10);
        if (secs >= 5 && items.length > 1) {
          rotateTimer = setInterval(function () {
            if (!document.body.contains(box)) { clearInterval(rotateTimer); rotateTimer = null; return; }
            // Don't swap the title while a banner button has focus or its clip is playing.
            if (box.contains(document.activeElement) || Preview.playing('banner')) { return; }
            index = (index + 1) % items.length;
            fill(box, items[index], device);
          }, secs * 1000);
        }
      }, function (err) {
        log('banner: could not load titles', err);
        if (box.parentNode) { box.parentNode.removeChild(box); }
      });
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
        if (rotateTimer) { clearInterval(rotateTimer); rotateTimer = null; }
        Preview.stop('banner');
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

    function shuffle(list) {
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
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
      a.getItems(a.getCurrentUserId(), {
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        SortBy: 'Random',
        Limit: 200,
        ImageTypes: 'Backdrop',
        Fields: 'Genres',
        EnableImageTypes: 'Backdrop',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }).then(function (res) {
        if (myVisit !== visit) { return; }
        var items = (res && res.Items) || [];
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
          // Rare genre not in the sample: one small request for this box only.
          a.getItems(a.getCurrentUserId(), {
            GenreIds: entry.genre.Id,
            IncludeItemTypes: 'Movie,Series',
            Recursive: true,
            SortBy: 'Random',
            Limit: 1,
            ImageTypes: 'Backdrop',
            EnableImageTypes: 'Backdrop',
            EnableUserData: false,
            EnableTotalRecordCount: false
          }).then(function (r) {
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
      a.getGenres(a.getCurrentUserId(), {
        IncludeItemTypes: 'Movie,Series',
        Recursive: true,
        SortBy: 'SortName',
        EnableImageTypes: 'None',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(container)) { return; }
        var all = ((res && res.Items) || []).filter(function (g) { return g && g.Id && g.Name; });
        if (!all.length) { return; }
        var picked = shuffle(all.slice()).slice(0, count);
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
        var fixedCollections = page.querySelector(':scope > .jr-collections');
        page.insertBefore(section, fixedCollections || container);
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

  // ---- Home collection boxes ----------------------------------------------------
  // A second row, separate from the genre boxes: random collections (box sets) from
  // this server. Hidden when the server has no collections. By default the row lands
  // at a random place among Jellyfin's own Home rows on each visit.
  var Collections = (function () {
    var running = false;
    var visit = 0;
    var watcher = null;

    function shuffle(list) {
      for (var i = list.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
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
          a.getItems(a.getCurrentUserId(), {
            ParentId: item.Id,
            SortBy: 'Random',
            Limit: 1,
            ImageTypes: 'Backdrop',
            EnableImageTypes: 'Backdrop',
            EnableUserData: false,
            EnableTotalRecordCount: false
          }).then(function (res) {
            var child = res && res.Items && res.Items[0];
            addPicture(b, child && imageUrl(child, 'Backdrop', width));
          }, function () {});
        }
      }
      return b;
    }

    // Jellyfin's Home rows: every visible element directly inside the rows container
    // (Jellyfin's own rows and those added by plugins such as Home Screen Sections).
    // Plugins such as Home Screen Sections can wrap their rows in an extra box, so the rows are
    // found at any depth: every row section that is not inside another row (0.5.x-0.7.0 only
    // looked at direct children, saw one wrapper and kept placing the row at the top).
    function rows(container) {
      var all = container.querySelectorAll('.verticalSection, .homeSection, [class*="section"]');
      var list = [];
      for (var i = 0; i < all.length; i++) {
        var n = all[i];
        if (n.classList.contains('jr-collections') || n.closest('.jr-collections')) { continue; }
        if (!/(^|\s)(verticalSection|homeSection|section\d+)(\s|$)/.test(n.className)) { continue; }
        if (n.hidden || n.id === 'hssLoadingIndicator' || n.classList.contains('hide')) { continue; }
        var parentRow = n.parentNode && n.parentNode.closest ? n.parentNode.closest('.verticalSection, .homeSection') : null;
        if (parentRow && container.contains(parentRow)) { continue; } // a row inside a row
        list.push(n);
      }
      // Only rows you can see: Home Screen Sections keeps a loading spinner and hidden rows
      // (0 px tall) at the top; counting them kept the collection row at the top (0.7.1).
      var visible = list.filter(function (n) { return n.offsetHeight > 0; });
      var anyLayout = list.some(function (n) { return n.offsetHeight > 0; }) || container.offsetHeight > 0;
      if (anyLayout) { list = visible; }
      // Home Screen Sections arranges its rows on screen with the CSS "order" property, not by
      // their place in the page code. Sort by that, so "row 2" means the second row you see.
      var withPos = list.map(function (n, i) { return { n: n, o: orderOf(n), i: i }; });
      withPos.sort(function (a, b) { return a.o - b.o || a.i - b.i; });
      return withPos.map(function (x) { return x.n; });
    }

    function orderOf(n) {
      var o = parseInt(window.getComputedStyle ? window.getComputedStyle(n).order : '0', 10);
      return isNaN(o) ? 0 : o;
    }

    function place(section, container) {
      var page = container.parentNode;
      if (state.config.collectionPosition === 'top') {
        // Fixed: under the genre boxes, above Jellyfin's rows.
        page.insertBefore(section, container);
        return;
      }
      var list = rows(container);
      if (!list.length) { container.appendChild(section); return; }
      // A random place among the rows, but never straight under the genre boxes (that is what
      // the "Always under the genre boxes" option is for): before row 2, 3, ... or after the last.
      var at = list.length === 1 ? 1 : 1 + Math.floor(Math.random() * list.length);
      // Take the screen position of the chosen row as well as its place in the code: without an
      // "order" of its own the row was always drawn first, right under the genre boxes
      // (0.5.1-0.7.4), wherever it sat in the code.
      if (at >= list.length) {
        var last = list[list.length - 1];
        section.style.order = String(orderOf(last) + 1);
        last.parentNode.insertBefore(section, last.nextSibling);
      } else {
        var target = list[at];
        var before = list[at - 1];
        // Between the row before and the chosen row; equal numbers keep the code order.
        section.style.order = String(before ? Math.max(orderOf(before), orderOf(target) - 1) : orderOf(target));
        target.parentNode.insertBefore(section, target);
      }
      log('collections: placed at row ' + at + ' of ' + list.length);
    }

    function stopWatching() {
      if (watcher) { watcher.disconnect(); watcher = null; }
    }

    function render(container, myVisit) {
      var a = api();
      if (!a) { return; }
      removeAll('.jr-collections');
      stopWatching();
      var count = parseInt(state.config.collectionCount, 10);
      if (!(count >= 1 && count <= 10)) { count = 6; }
      a.getItems(a.getCurrentUserId(), {
        IncludeItemTypes: 'BoxSet',
        Recursive: true,
        SortBy: 'Random',
        Limit: count,
        EnableImageTypes: 'Backdrop,Primary',
        EnableUserData: false,
        EnableTotalRecordCount: false
      }).then(function (res) {
        if (myVisit !== visit || !document.body.contains(container)) { return; }
        var all = ((res && res.Items) || []).filter(function (i) { return i && i.Id && i.Name; });
        if (!all.length) { log('collections: none on this server'); return; }
        var picked = shuffle(all).slice(0, count);
        var device = state.device;
        var section = el('div', 'jr-collections verticalSection jr-collections--' + device);
        section.appendChild(el('h2', 'sectionTitle sectionTitle-cards padded-left jr-genres__title', 'Collections'));
        var row = el('div', 'jr-genres__row padded-left padded-right');
        picked.forEach(function (i) { row.appendChild(box(i, device)); });
        section.appendChild(row);
        place(section, container);
        // Home Screen Sections keeps adding and showing rows for a few seconds. Check the place
        // again as the rows settle, and move the row if it is still above the second visible
        // row (0.5.x-0.7.3: it stayed right under the genre boxes).
        [1500, 4000, 8000].forEach(function (ms) {
          setTimeout(function () {
            if (myVisit !== visit || !running || state.config.collectionPosition === 'top') { return; }
            if (!document.body.contains(section)) { return; }
            var list = rows(container);
            if (list.length < 2) { return; }
            // Compare where they are drawn on screen, not their place in the code.
            var top = section.getBoundingClientRect().top;
            var second = list[1].getBoundingClientRect().top;
            if (top > 0 || second > 0) {
              if (top < second) { place(section, container); } // still above row 2: move it down
            }
          }, ms);
        });
        // Jellyfin sometimes redraws its rows (for example after playback). Watch only the
        // direct children of this one container, and put the row back once if it was wiped.
        if (state.config.collectionPosition !== 'top' && window.MutationObserver) {
          var again = null;
          watcher = new MutationObserver(function () {
            if (myVisit !== visit || !running) { stopWatching(); return; }
            if (!document.body.contains(container)) { stopWatching(); return; }
            if (container.contains(section)) { return; }
            // Wiped by a redraw: put it back (at a new random place) once the rows settle.
            if (again) { clearTimeout(again); }
            again = setTimeout(function () {
              again = null;
              if (myVisit === visit && running && !container.contains(section) && rows(container).length) {
                place(section, container);
              }
            }, 1000);
          });
          watcher.observe(container, { childList: true });
          // Also watch the box the row was put in, when that is a wrapper inside the container.
          if (section.parentNode && section.parentNode !== container) {
            watcher.observe(section.parentNode, { childList: true });
          }
        }
      }, function (err) {
        log('collections: could not load', err);
      });
    }

    // For the random place, wait until Jellyfin has finished adding its rows: the number of
    // rows must stay the same for about a second (rows arrive one by one as they load).
    var lastCount = -1;
    var sameFor = 0;
    function homeContainer() {
      var page = visiblePage();
      var c = page ? page.querySelector('.homeSectionsContainer') : null;
      if (!c) { lastCount = -1; sameFor = 0; return null; }
      if (state.config.collectionPosition === 'top') { return c; }
      var n = rows(c).length;
      if (n > 0 && n === lastCount) { sameFor++; } else { sameFor = 0; }
      lastCount = n;
      if (sameFor >= 4) { lastCount = -1; sameFor = 0; return c; }
      return null;
    }

    function onView() {
      if (!running) { return; }
      if (!onHome()) { stopWatching(); return; }
      var myVisit = ++visit;
      lastCount = -1;
      sameFor = 0;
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
      for (var i = 0; i < n; i++) {
        var node = all[i];
        if (node.closest && node.closest('.itemsContainer, .emby-scroller, .jr-episodes, .card')) { continue; }
        var cs = window.getComputedStyle(node);
        if (cs.position === 'fixed' || cs.position === 'absolute' || cs.display === 'none') { continue; }
        // A big left gap: the outermost element gets the normal page margin, anything inside
        // it none (0.7.5 had the margin twice, so the details line sat further right).
        var moved = node.parentElement && node.parentElement.closest ? node.parentElement.closest('[data-jr-left]') : null;
        if (parseFloat(cs.paddingLeft) > limit) {
          node.style.setProperty('padding-left', moved ? '0' : '4.5vw', 'important');
          node.setAttribute('data-jr-left', '');
        }
        if (parseFloat(cs.marginLeft) > limit) {
          node.style.setProperty('margin-left', '0', 'important');
          node.setAttribute('data-jr-left', '');
        }
        if (cs.textAlign === 'center' && /(^| )(itemName|nameContainer|infoWrapper|itemMiscInfo|parentName|overview)/.test(node.className || '')) {
          node.style.setProperty('text-align', 'left', 'important');
        }
        if (!tv) { continue; }
        // TV, Netflix style: the name, details, buttons, synopsis and sound/subtitle boxes stay
        // in the left half of the screen, over the picture's dark side. Any wide block above the
        // rows of cards (one that holds no cards) is kept to 46% of the screen width.
        var inCol = node.parentElement && node.parentElement.closest ? node.parentElement.closest('[data-jr-col]') : null;
        var r = inCol ? null : node.getBoundingClientRect();
        if (r && r.height > 0 && r.width > vw * 0.55 && !node.querySelector('.card, .itemsContainer, .emby-scroller')) {
          node.style.setProperty('max-width', '46vw', 'important');
          node.style.setProperty('box-sizing', 'border-box', 'important');
          node.setAttribute('data-jr-col', '');
        }
        // Text that is too big for that column (a long series name in large letters).
        if (/^H[1-3]$/.test(node.tagName) && parseFloat(cs.fontSize) > vw * 0.036) {
          node.style.setProperty('font-size', node.tagName === 'H1' ? '3.2vw' : '1.8vw', 'important');
          node.style.setProperty('line-height', '1.15', 'important');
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

    function alignSoon(myVisit) {
      [0, 700, 1800].forEach(function (ms) {
        setTimeout(function () { if (myVisit === visit) { leftAlign(); } }, ms);
      });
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
      Episodes.stop();
      DetailBg.stop();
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

    // genres.css styles both box rows (genres and collections).
    setLink('jellyreel-genres', (c.genresEnabled || c.collectionsEnabled) ? BASE + 'theme/genres.css' + v : null);
    if (c.genresEnabled) { Genres.start(); } else { Genres.stop(); }
    if (c.collectionsEnabled) { Collections.start(); } else { Collections.stop(); }

    // TV and web (phones keep Jellyfin's own header picture, which already works there).
    var detailBgOn = c.detailsBackdrop && device !== 'phone';
    var phoneClipOn = device === 'phone' && c.clipsEnabled && c.previewsPhone === true && c.previewPhoneDetails !== false;
    var detailsOn = c.episodesEnabled || c.hidePosterOnDetails || detailBgOn || phoneClipOn;
    setLink('jellyreel-details', detailsOn ? BASE + 'theme/details.css' + v : null);
    var leftOn = c.hidePosterOnDetails && device !== 'phone';
    if (phoneClipOn) { PhoneClip.start(); } else { PhoneClip.stop(); }
    if (detailBgOn || leftOn) { DetailBg.start(detailBgOn); } else { DetailBg.stop(); }
    setClass('jr-hide-poster', c.hidePosterOnDetails && device !== 'phone');
    if (c.episodesEnabled) { Episodes.start(); } else { Episodes.stop(); }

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
