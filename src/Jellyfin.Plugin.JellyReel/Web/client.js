/*
 * JellyReel client loader (phase 1: device detection + theme).
 * Loaded into Jellyfin's web screens by the JellyReel server plugin through File Transformation.
 * Written in plain ES2017 so older TV browsers (Tizen, older webOS) can run it.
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

  // ---- Device detection -------------------------------------------------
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

  // ---- Theme ------------------------------------------------------------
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
    if (gap >= 0 && gap <= 40) { root.setProperty('--jr-gap-tv', gap + 'px'); }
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
      setLink('jellyreel-theme-base', null);
      setLink('jellyreel-theme-device', null);
      return;
    }

    html.setAttribute('data-jellyreel', device);
    if (c.themeEnabled) {
      html.setAttribute('data-jellyreel-theme', 'on');
      var v = '?v=' + encodeURIComponent(state.version || '0');
      setLink('jellyreel-theme-base', BASE + 'theme/base.css' + v);
      setLink('jellyreel-theme-device', BASE + 'theme/' + device + '.css' + v);
    } else {
      html.removeAttribute('data-jellyreel-theme');
      setLink('jellyreel-theme-base', null);
      setLink('jellyreel-theme-device', null);
    }
  }

  // Jellyfin sets layout-tv / layout-mobile / layout-desktop on <html> after start-up,
  // and changes it when the user picks another layout: follow those changes.
  function watchLayout() {
    if (!window.MutationObserver) { return; }
    var last = document.documentElement.className;
    new MutationObserver(function () {
      var now = document.documentElement.className;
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
