/* EcoGauge — home page: live AQI + noise cards, snapshots, search, alerts */
(function () {
  'use strict';
  var $ = EG.$;

  var stations = [];          // latest reading per station name
  var current = null;         // selected station
  var STORE_KEY = 'eg.station';

  var FACTS = [
    'AQI is a 0\u2013500 scale \u2014 higher means more pollution.',
    'PM2.5 particles are roughly 30 times thinner than a human hair.',
    'Sound above 85 dB can damage hearing with prolonged exposure.',
    'Planting trees along a road can cut traffic noise by 5\u201310 dB.',
    'One city-wide number can hide large differences between neighbourhoods.',
    'A station reading is only useful with its timestamp attached.'
  ];
  var factIndex = 0;

  function setBadge(el, band) {
    if (!el) return;
    el.textContent = band.label;
    el.style.color = band.color;
    el.style.background = band.bg;
    el.style.borderColor = band.border;
  }

  function renderStation(st) {
    current = st;
    if (!st) return;

    /* ---- AQI card ---- */
    var aqi = Number(st.aqiValue);
    var ab = EG.aqiBand(aqi);
    $('aqi-city-name').textContent = st.stationName;
    $('aqi-live-value').textContent = isFinite(aqi) ? Math.round(aqi) : '--';
    $('aqi-live-value').style.color = ab.color;
    setBadge($('aqi-live-status'), ab);
    $('aqi-updated').textContent = 'Updated ' + EG.dateTime(st.timestamp) + ' \u00b7 ' + (st.line || '\u2014') + ' line';
    $('aqi-recommendation').textContent = ab.advice;
    $('aqi-recommendation').style.borderLeftColor = ab.solid || '#2E8B62';
    $('aqi-pointer').style.left = Math.min(100, Math.max(0, aqi / 500 * 100)) + '%';
    $('aqi-pointer').style.background = ab.color;
    $('pm25-value').textContent = EG.num(st.pm25, 1);
    $('pm10-value').textContent = EG.num(st.pm10, 1);
    $('no2-value').textContent = EG.num(st.no2, 1);
    $('o3-value').textContent = EG.num(st.o3, 1);
    $('aqi-dominant').textContent = st.dominantPollutant || '\u2014';
    $('aqi-line').textContent = st.line || '\u2014';

    /* ---- Noise card ---- */
    var db = Number(st.noiseLevel);
    var nb = EG.noiseBand(db);
    $('npi-city-name').textContent = st.stationName;
    $('npi-live-value').innerHTML = (isFinite(db) ? db.toFixed(1) : '--') + '<small> dB</small>';
    $('npi-live-value').style.color = nb.color;
    setBadge($('npi-live-status'), nb);
    $('npi-updated').textContent = 'Updated ' + EG.dateTime(st.timestamp) + ' \u00b7 ' + (st.line || '\u2014') + ' line';
    $('npi-recommendation').textContent = nb.advice;
    $('npi-recommendation').style.borderLeftColor = nb.solid || '#2E8B62';
    $('npi-pointer').style.left = Math.min(100, Math.max(0, db / 140 * 100)) + '%';
    $('npi-pointer').style.background = nb.color;
    $('npi-reading').textContent = isFinite(db) ? db.toFixed(1) + ' dB' : '--';
    $('npi-band').textContent = nb.label;
    $('npi-line').textContent = st.line || '\u2014';
    $('npi-station').textContent = st.stationName;

    try { localStorage.setItem(STORE_KEY, st.stationName); } catch (e) {}
  }

  function listRows(items, mode) {
    return items.map(function (s, i) {
      var band = mode === 'aqi' ? EG.aqiBand(s.aqiValue) : EG.noiseBand(s.noiseLevel);
      var value = mode === 'aqi' ? Math.round(s.aqiValue) : Number(s.noiseLevel).toFixed(1) + ' dB';
      return '<li class="list-row' + (current && current.stationName === s.stationName ? ' selected' : '') + '">' +
        '<span class="rank-badge">' + (i + 1) + '</span>' +
        '<span style="flex:1;min-width:0"><span class="name">' + EG.esc(s.stationName) + '</span>' +
        '<span class="sub" style="display:block">' + EG.esc(s.line || '') + '</span></span>' +
        '<span class="value" style="color:' + band.color + '">' + value + '</span></li>';
    }).join('');
  }

  function renderSnapshots() {
    if (!stations.length) return;
    var byAqi = stations.slice().sort(function (a, b) { return a.aqiValue - b.aqiValue; });
    $('aqi-best-list').innerHTML = listRows(byAqi.slice(0, 3), 'aqi');
    $('aqi-worst-list').innerHTML = listRows(byAqi.slice(-3).reverse(), 'aqi');

    var byNoise = stations.slice().sort(function (a, b) { return a.noiseLevel - b.noiseLevel; });
    $('noise-best-list').innerHTML = listRows(byNoise.slice(0, 3), 'noise');
    $('noise-worst-list').innerHTML = listRows(byNoise.slice(-3).reverse(), 'noise');

    /* click a snapshot row to load that station */
    EG.$$('#aqi-best-list .list-row, #aqi-worst-list .list-row, #noise-best-list .list-row, #noise-worst-list .list-row')
      .forEach(function (row) {
        row.style.cursor = 'pointer';
        row.addEventListener('click', function () {
          var name = row.querySelector('.name').textContent;
          var st = stations.find(function (s) { return s.stationName === name; });
          if (st) { renderStation(st); renderSnapshots(); }
        });
      });
  }

  function pickDefaultStation() {
    var saved = null;
    try { saved = localStorage.getItem(STORE_KEY); } catch (e) {}
    var match = saved && stations.find(function (s) { return s.stationName === saved; });
    return match || stations[0];
  }

  function load() {
    EG.api('/api/stations').then(function (rows) {
      stations = EG.latestByStation(rows);
      if (!stations.length) {
        $('lastUpdated').textContent = 'No station readings yet.';
        EG.$$('.list').forEach(function (l) { l.innerHTML = '<li class="empty">No station readings yet.</li>'; });
        return;
      }
      $('lastUpdated').textContent = stations.length + ' stations \u00b7 updated ' + EG.time(stations[0].timestamp);
      renderStation(pickDefaultStation());
      renderSnapshots();
      raiseAlerts();
    }).catch(function (err) {
      $('lastUpdated').textContent = 'Could not load station data.';
      $('aqi-recommendation').textContent = 'Could not load station data (' + err.message + '). Refresh to try again.';
      $('npi-recommendation').textContent = 'Could not load station data (' + err.message + '). Refresh to try again.';
    });
  }

  /* one summary alert per session for stations above AQI 95 */
  function raiseAlerts() {
    var high = stations.filter(function (s) { return Number(s.aqiValue) > 95; });
    if (!high.length) return;
    try { if (sessionStorage.getItem('eg.alerted')) return; sessionStorage.setItem('eg.alerted', '1'); } catch (e) {}
    var top = high.slice().sort(function (a, b) { return b.aqiValue - a.aqiValue; })[0];
    EG.toast(high.length + ' station' + (high.length > 1 ? 's are' : ' is') + ' above AQI 95 \u2014 highest: ' +
      top.stationName + ' (' + Math.round(top.aqiValue) + ')', 'warn');
  }

  EG.ready(function () {
    EG.initNav();
    EG.initTabs(document);
    EG.initUser();

    /* education tabs (separate from the page tabs) */
    EG.$$('[data-edu-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-edu-tab');
        var prefix = key.split('-')[0];
        EG.$$('[data-edu-tab]').forEach(function (b) {
          if (b.getAttribute('data-edu-tab').indexOf(prefix + '-') === 0) {
            var on = b === btn;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', on ? 'true' : 'false');
          }
        });
        EG.$$('[data-edu-panel]').forEach(function (p) {
          if (p.getAttribute('data-edu-panel').indexOf(prefix + '-') === 0) {
            p.classList.toggle('active', p.getAttribute('data-edu-panel') === key);
          }
        });
      });
    });

    /* page tabs: also mirror to the URL hash so /home#noise opens noise */
    var tabs = EG.$$('[data-tab]');
    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-tab');
        try { history.replaceState(null, '', key === 'noise' ? '#noise' : '#air'); } catch (e) {}
      });
    });
    if (window.location.hash === '#noise') {
      var noiseBtn = document.querySelector('[data-tab="noise"]');
      if (noiseBtn) noiseBtn.click();
    }

    /* search */
    $('searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var q = $('citySearch').value.trim().toLowerCase();
      if (!q) return;
      var hit = stations.find(function (s) { return s.stationName.toLowerCase().indexOf(q) > -1; });
      if (!hit) { EG.toast('No station matches \u201c' + $('citySearch').value.trim() + '\u201d.', 'warn'); return; }
      renderStation(hit);
      renderSnapshots();
      $('citySearch').value = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    /* detect my location */
    $('locateBtn').addEventListener('click', function () {
      if (!navigator.geolocation) { EG.toast('This browser cannot detect your location.', 'warn'); return; }
      EG.toast('Looking for your location\u2026');
      navigator.geolocation.getCurrentPosition(function (pos) {
        if (!stations.length) return;
        var here = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        var best = null, bestD = Infinity;
        stations.forEach(function (s) {
          if (s.lat == null || s.lon == null) return;
          var d = EG.haversine(here, { lat: s.lat, lon: s.lon });
          if (d < bestD) { bestD = d; best = s; }
        });
        if (!best) { EG.toast('No station with coordinates was found.', 'warn'); return; }
        renderStation(best);
        renderSnapshots();
        EG.toast('Nearest station: ' + best.stationName + ' \u00b7 ' + bestD.toFixed(1) + ' km away', 'ok');
      }, function () {
        EG.toast('Could not get your location. Allow location access and try again.', 'warn');
      }, { timeout: 10000 });
    });

    /* did you know */
    $('fact-next').addEventListener('click', function () {
      factIndex = (factIndex + 1) % FACTS.length;
      $('fact-text').textContent = FACTS[factIndex];
    });

    load();
  });
})();
