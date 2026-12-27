/* ==========================================================================
   EcoGauge — shared front-end helpers (v2.0)
   Used by every page. No build step: plain ES2017.
   ========================================================================== */
(function (global) {
  'use strict';

  var EG = {};
  EG.version = '2.0.0';

  EG.$ = function (id) { return document.getElementById(id); };
  EG.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  EG.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  /* ---------------- bands ---------------- */

  EG.aqiBand = function (aqi) {
    aqi = Number(aqi);
    if (!isFinite(aqi)) return { label: 'No data', color: '#63746A', bg: '#F2F4F1', border: '#DDE3DB', advice: 'No reading available for this station yet.' };
    if (aqi <= 50) return { label: 'Good', color: '#2F7A4C', solid: '#5CA873', bg: '#EDF5EE', border: '#CFE3D2',
      advice: 'Air quality is good. Enjoy outdoor activities.' };
    if (aqi <= 100) return { label: 'Moderate', color: '#8A6D14', solid: '#D9BF55', bg: '#FAF4DD', border: '#EADFAE',
      advice: 'Unusually sensitive people should consider limiting prolonged outdoor exertion.' };
    if (aqi <= 150) return { label: 'Poor', color: '#9A5A1E', solid: '#DC914B', bg: '#FBF0E2', border: '#F0D9BC',
      advice: 'Sensitive groups should reduce prolonged or heavy exertion.' };
    if (aqi <= 200) return { label: 'Unhealthy', color: '#A03A34', solid: '#D7655F', bg: '#FAEAE8', border: '#EFC9C5',
      advice: 'Everyone may begin to experience health effects; sensitive groups should avoid outdoor activities.' };
    if (aqi <= 300) return { label: 'Severe', color: '#5F4A86', solid: '#927BB9', bg: '#F0EBF7', border: '#D9CDEE',
      advice: 'Health warnings of emergency conditions. Everyone is more likely to be affected.' };
    return { label: 'Hazardous', color: '#5E3247', solid: '#78475E', bg: '#F5E9EE', border: '#E0C6D2',
      advice: 'Health alert: everyone should avoid all outdoor exertion.' };
  };

  EG.noiseBand = function (db) {
    db = Number(db);
    if (!isFinite(db)) return { label: 'No data', color: '#63746A', bg: '#F2F4F1', border: '#DDE3DB', advice: 'No reading available for this station yet.' };
    if (db <= 50) return { label: 'Quiet', color: '#2A7A66', solid: '#3E9E86', bg: '#EAF5F2', border: '#C9E5DE',
      advice: 'Noise levels are quiet. Ideal for all activities.' };
    if (db <= 70) return { label: 'Moderate', color: '#56752F', solid: '#7EA85C', bg: '#F1F6E8', border: '#D8E5C4',
      advice: 'Levels are typical for city areas. Noise is noticeable.' };
    if (db <= 85) return { label: 'Loud', color: '#8A6318', solid: '#D9A03F', bg: '#FBF3E1', border: '#EDDCB8',
      advice: 'Prolonged exposure may cause annoyance. Consider limiting time.' };
    if (db <= 110) return { label: 'Very Loud', color: '#9A4E22', solid: '#DC7C4C', bg: '#FBEEE4', border: '#F0D2BC',
      advice: 'Risk of hearing damage. Hearing protection is recommended.' };
    return { label: 'Harmful', color: '#8E3A42', solid: '#B4515A', bg: '#F8E9EB', border: '#E6C3C7',
      advice: 'Serious risk of hearing damage. Avoid all exposure.' };
  };

  /* ---------------- time / numbers ---------------- */

  EG.time = function (iso) {
    if (!iso) return '--';
    var d = new Date(iso);
    if (isNaN(d)) return '--';
    return d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true });
  };

  EG.dateTime = function (iso) {
    if (!iso) return '--';
    var d = new Date(iso);
    if (isNaN(d)) return '--';
    return d.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true });
  };

  EG.ago = function (iso) {
    if (!iso) return '--';
    var ms = Date.now() - new Date(iso).getTime();
    if (!isFinite(ms)) return '--';
    var m = Math.round(ms / 60000);
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    var h = Math.round(m / 60);
    if (h < 24) return h + ' h ago';
    return Math.round(h / 24) + ' d ago';
  };

  EG.num = function (v, digits) {
    if (v == null || isNaN(v)) return '--';
    return Number(v).toFixed(digits == null ? 0 : digits);
  };

  /* ---------------- api ---------------- */

  EG.api = async function (path, options) {
    var res = await fetch(path, Object.assign({
      headers: { 'Accept': 'application/json' },
      credentials: 'same-origin'
    }, options || {}));
    if (!res.ok) {
      var msg = 'Request failed (' + res.status + ')';
      try { var body = await res.json(); if (body && (body.error || body.message)) msg = body.error || body.message; } catch (e) {}
      var err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    var ct = res.headers.get('content-type') || '';
    /* Spring Security redirects a signed-out request to the sign-in page HTML */
    if (res.redirected && ct.indexOf('application/json') === -1) {
      window.location.href = res.url;
      throw new Error('Your session has expired \u2014 redirecting to sign in.');
    }
    if (res.status === 204) return null;
    var text = await res.text();
    return text ? JSON.parse(text) : null;
  };

  /* latest reading per station name (API returns newest first) */
  EG.latestByStation = function (rows) {
    var map = new Map();
    (rows || []).forEach(function (row) {
      var prev = map.get(row.stationName);
      if (!prev || new Date(row.timestamp) > new Date(prev.timestamp)) map.set(row.stationName, row);
    });
    return Array.from(map.values());
  };

  EG.haversine = function (a, b) {
    function rad(x) { return x * Math.PI / 180; }
    var R = 6371, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(rad(a.lat)) * Math.cos(rad(b.lat));
    return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  };

  /* ---------------- toast ---------------- */

  EG.toast = function (message, kind) {
    var stack = document.querySelector('.toast-stack');
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      document.body.appendChild(stack);
    }
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.setAttribute('role', 'status');
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3800);
    setTimeout(function () { el.remove(); }, 4200);
  };

  /* ---------------- nav ---------------- */

  EG.initNav = function () {
    var btn = document.querySelector('.nav-toggle');
    var nav = document.querySelector('.nav');
    if (!btn || !nav || btn.dataset.navBound) return;
    btn.dataset.navBound = '1';
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    document.addEventListener('click', function (e) {
      if (!nav.classList.contains('open')) return;
      if (nav.contains(e.target) || btn.contains(e.target)) return;
      nav.classList.remove('open');
      btn.setAttribute('aria-expanded', 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        nav.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
      }
    });
  };

  /* ---------------- user chip ---------------- */

  EG.initUser = async function () {
    var slot = document.querySelector('[data-user-slot]');
    if (!slot) return;
    try {
      var me = await EG.api('/api/user/me');
      if (!me || !me.name) throw new Error('no user');
      var initials = me.name.trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
      slot.innerHTML = '<span class="user-chip" title="' + EG.esc(me.email || '') + '">' +
        '<span class="avatar">' + EG.esc(initials) + '</span>' + EG.esc(me.name) + '</span>';
    } catch (e) {
      slot.innerHTML = '';
    }
  };

  /* ---------------- tabs ---------------- */

  EG.initTabs = function (root) {
    var buttons = EG.$$('[data-tab]', root || document);
    if (!buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var target = btn.getAttribute('data-tab');
        buttons.forEach(function (b) { b.setAttribute('aria-selected', b === btn ? 'true' : 'false'); b.classList.toggle('active', b === btn); });
        EG.$$('[data-tab-panel]', root || document).forEach(function (p) {
          p.classList.toggle('active', p.getAttribute('data-tab-panel') === target);
        });
      });
    });
  };

  EG.initLogout = function () {
    EG.$$('a[href="/logout"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var f = document.createElement('form'); f.method = 'POST'; f.action = '/logout';
        document.body.appendChild(f); f.submit();
      });
    });
  };

  EG.ready = function (fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  };


  /* ---------------- AQI / NPI mode dropdown ---------------- */
  EG.initModeDropdown = function () {
    if (document.querySelector('.mode-dropdown')) return;
    var isMap = /_MAP\.html/i.test(window.location.pathname);
    var current = window.location.hash === '#noise' || /NOISE_MAP/i.test(window.location.pathname) ? 'noise' : 'air';
    var icons = {
      air: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h9a3 3 0 1 0-3-3"/><path d="M2 12h13a3 3 0 1 1-3 3"/><path d="M3 16h6"/></svg>',
      noise: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 6a9 9 0 0 1 0 12"/></svg>'
    };
    var labels = { air: ['AQI', 'Air Quality'], noise: ['NPI', 'Noise Pollution'] };
    function item(mode) {
      return '<button type="button" class="mode-option" data-mode="' + mode + '" role="option" aria-selected="' + (mode === current) + '">' +
        '<span class="mode-icon">' + icons[mode] + '</span><span class="mode-text"><strong>' + labels[mode][0] + '</strong><small>' + labels[mode][1] + '</small></span></button>';
    }
    var wrap = document.createElement('div');
    wrap.className = 'mode-dropdown';
    wrap.innerHTML = '<button type="button" class="mode-toggle" aria-haspopup="listbox" aria-expanded="false">' +
      '<span class="mode-icon">' + icons[current] + '</span><span class="mode-text"><strong>' + labels[current][0] + '</strong><small>' + labels[current][1] + '</small></span>' +
      '<span class="mode-chevron" aria-hidden="true">▾</span></button>' +
      '<div class="mode-menu" role="listbox" hidden>' + item('air') + item('noise') + '</div>';
    var tabs = document.querySelector('.tabs [data-tab="air"]');
    var host = tabs ? tabs.closest('.tabs') : document.querySelector('.page-head');
    if (!host) return;
    if (tabs) host.replaceWith(wrap); else host.appendChild(wrap);
    document.querySelectorAll('[data-tab-panel]').forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-tab-panel') === current); });
    var btn = wrap.querySelector('.mode-toggle'), menu = wrap.querySelector('.mode-menu');
    function close() { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); wrap.classList.remove('open'); }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = menu.hidden;
      menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); wrap.classList.toggle('open', open);
    });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    wrap.querySelectorAll('.mode-option').forEach(function (opt) {
      opt.addEventListener('click', function () {
        var mode = opt.getAttribute('data-mode'); close();
        var panels = document.querySelectorAll('[data-tab-panel]');
        if (panels.length) {
          panels.forEach(function (p) { p.classList.toggle('active', p.getAttribute('data-tab-panel') === mode); });
          current = mode;
          btn.querySelector('.mode-icon').innerHTML = icons[mode];
          btn.querySelector('strong').textContent = labels[mode][0];
          btn.querySelector('small').textContent = labels[mode][1];
          wrap.querySelectorAll('.mode-option').forEach(function (o) { o.setAttribute('aria-selected', String(o === opt)); });
          try { history.replaceState(null, '', mode === 'noise' ? '#noise' : '#air'); } catch (e) {}
        } else if (isMap) {
          window.location.href = mode === 'noise' ? '/maps/NOISE_MAP.html' : '/maps/AQI_MAP.html';
        } else {
          window.location.href = mode === 'noise' ? '/home#noise' : '/home#air';
        }
      });
    });
  };

  EG.ready(function () { EG.initNav(); EG.initModeDropdown(); });

  global.EG = EG;
})(window);
