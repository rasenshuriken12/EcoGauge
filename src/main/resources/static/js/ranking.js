/* EcoGauge — rankings table: sort, filter, search, auto-refresh, CSV export */
(function () {
  'use strict';
  var $ = EG.$;

  var state = { rows: [], sortKey: 'aqiValue', sortDir: 'desc', q: '', line: 'all', countdown: 60 };
  var tick = null;

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = state.rows.filter(function (r) {
      return (state.line === 'all' || r.line === state.line) &&
        (!q || String(r.stationName).toLowerCase().indexOf(q) > -1);
    });
    var key = state.sortKey, dir = state.sortDir === 'asc' ? 1 : -1;
    rows.sort(function (a, b) {
      var av = a[key], bv = b[key];
      if (key === 'timestamp') { av = new Date(av).getTime(); bv = new Date(bv).getTime(); }
      if (typeof av === 'string' || typeof bv === 'string') {
        return String(av == null ? '' : av).localeCompare(String(bv == null ? '' : bv)) * dir;
      }
      return ((Number(av) || 0) - (Number(bv) || 0)) * dir;
    });
    return rows;
  }

  function cellBand(v, fn) {
    var b = fn(v);
    return '<span class="chip-band" style="color:' + b.color + ';background:' + b.bg + ';border-color:' + b.border + '">' + b.label + '</span>';
  }

  function render() {
    var body = $('rankBody');
    var rows = filtered();
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="12"><div class="empty">No station matches this filter.</div></td></tr>';
      return;
    }
    body.innerHTML = rows.map(function (r) {
      var ab = EG.aqiBand(r.aqiValue);
      return '<tr>' +
        '<td><b>' + EG.esc(r.stationName) + '</b></td>' +
        '<td>' + EG.esc(r.line) + '</td>' +
        '<td><b class="mono" style="color:' + ab.color + '">' + Math.round(r.aqiValue) + '</b></td>' +
        '<td>' + cellBand(r.aqiValue, EG.aqiBand) + '</td>' +
        '<td class="mono">' + Number(r.noiseLevel).toFixed(1) + '</td>' +
        '<td>' + cellBand(r.noiseLevel, EG.noiseBand) + '</td>' +
        '<td class="mono">' + EG.num(r.pm25, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.pm10, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.no2, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.o3, 1) + '</td>' +
        '<td>' + EG.esc(r.dominantPollutant || '\u2014') + '</td>' +
        '<td class="nowrap small">' + EG.time(r.timestamp) + '</td>' +
        '</tr>';
    }).join('');
  }

  function markHeader() {
    EG.$$('#rankTable th.sortable').forEach(function (th) {
      var on = th.getAttribute('data-key') === state.sortKey;
      th.setAttribute('aria-sort', on ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none');
      var arrow = th.querySelector('.arrow');
      if (arrow) arrow.textContent = on ? (state.sortDir === 'asc' ? '\u25b2' : '\u25bc') : '\u25b2';
    });
  }

  function load() {
    EG.api('/api/stations').then(function (rows) {
      state.rows = EG.latestByStation(rows);
      $('lastUpdated').textContent = state.rows.length + ' stations \u00b7 updated ' + EG.time(state.rows[0] && state.rows[0].timestamp);
      render();
      markHeader();
      state.countdown = 60;
    }).catch(function (err) {
      $('lastUpdated').textContent = 'Could not load data';
      $('rankBody').innerHTML = '<tr><td colspan="12"><div class="empty">Could not load station data (' +
        EG.esc(err.message) + '). Use Refresh to try again.</div></td></tr>';
    });
  }

  function startCountdown() {
    if (tick) clearInterval(tick);
    tick = setInterval(function () {
      state.countdown -= 1;
      if (state.countdown <= 0) { state.countdown = 60; load(); }
      var m = String(Math.floor(state.countdown / 60)).padStart(2, '0');
      var s = String(state.countdown % 60).padStart(2, '0');
      $('countdown').textContent = 'Next refresh in ' + m + ':' + s;
    }, 1000);
  }

  function exportCsv() {
    var rows = filtered();
    var head = ['Station', 'Line', 'AQI', 'AQI category', 'Noise dB', 'Noise band', 'PM2.5', 'PM10', 'NO2', 'O3', 'Dominant', 'Timestamp'];
    var lines = [head.join(',')].concat(rows.map(function (r) {
      return [r.stationName, r.line, r.aqiValue, r.aqiCategory, r.noiseLevel, r.noiseCategory,
        r.pm25, r.pm10, r.no2, r.o3, r.dominantPollutant, r.timestamp]
        .map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    }));
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'ecogauge-station-ranking.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  EG.ready(function () {
    EG.initNav();
    EG.initUser();

    EG.$$('#rankTable th.sortable').forEach(function (th) {
      th.addEventListener('click', function () {
        var key = th.getAttribute('data-key');
        if (state.sortKey === key) state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        else { state.sortKey = key; state.sortDir = th.getAttribute('data-first') || 'asc'; }
        markHeader(); render();
      });
    });

    $('searchBox').addEventListener('input', function (e) { state.q = e.target.value.trim(); render(); });
    $('lineFilter').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-line]');
      if (!btn) return;
      state.line = btn.getAttribute('data-line');
      EG.$$('#lineFilter .tab').forEach(function (b) { b.classList.toggle('active', b === btn); });
      render();
    });
    $('refreshBtn').addEventListener('click', function () { load(); });
    $('exportBtn').addEventListener('click', exportCsv);

    load();
    startCountdown();
  });
})();
