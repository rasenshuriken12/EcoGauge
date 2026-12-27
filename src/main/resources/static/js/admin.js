/* EcoGauge — admin dashboard: station CRUD, stats, feedback */
(function () {
  'use strict';
  var $ = EG.$;

  var state = { stations: [], feedback: [], q: '', line: 'all', editId: null, deleteId: null };

  function bandChip(band) {
    return '<span class="chip-band" style="color:' + band.color + ';background:' + band.bg + ';border-color:' + band.border + '">' + band.label + '</span>';
  }

  function avg(list, key) {
    if (!list.length) return null;
    return list.reduce(function (s, r) { return s + Number(r[key] || 0); }, 0) / list.length;
  }

  function renderStats() {
    var s = state.stations;
    $('statStations').textContent = s.length;
    var a = avg(s, 'aqiValue');
    var n = avg(s, 'noiseLevel');
    $('statAqi').textContent = a == null ? '--' : Math.round(a);
    $('statAqi').style.color = a == null ? '' : EG.aqiBand(a).color;
    $('statAqiSub').textContent = a == null ? '\u2014' : EG.aqiBand(a).label + ' on average';
    $('statNoise').textContent = n == null ? '--' : n.toFixed(1) + ' dB';
    $('statNoise').style.color = n == null ? '' : EG.noiseBand(n).color;
    $('statNoiseSub').textContent = n == null ? '\u2014' : EG.noiseBand(n).label + ' on average';
    var high = s.filter(function (r) { return Number(r.aqiValue) > 130; }).length;
    $('statAlerts').textContent = high;
    $('statAlerts').style.color = high ? '#A03A34' : '#2F7A4C';
  }

  function renderTop() {
    var byAqi = state.stations.slice().sort(function (a, b) { return b.aqiValue - a.aqiValue; }).slice(0, 5);
    var byNoise = state.stations.slice().sort(function (a, b) { return b.noiseLevel - a.noiseLevel; }).slice(0, 5);
    function rows(list, key, fn, fmt) {
      return list.map(function (s, i) {
        var b = fn(s[key]);
        return '<li class="list-row"><span class="rank-badge">' + (i + 1) + '</span>' +
          '<span style="flex:1;min-width:0"><span class="name">' + EG.esc(s.stationName) + '</span>' +
          '<span class="sub" style="display:block">' + EG.esc(s.line) + '</span></span>' +
          '<span class="value" style="color:' + b.color + '">' + fmt(s[key]) + '</span></li>';
      }).join('') || '<li class="empty">No stations yet.</li>';
    }
    $('topAqiList').innerHTML = rows(byAqi, 'aqiValue', EG.aqiBand, function (v) { return Math.round(v); });
    $('topNoiseList').innerHTML = rows(byNoise, 'noiseLevel', EG.noiseBand, function (v) { return Number(v).toFixed(1) + ' dB'; });
  }

  function renderTable() {
    var q = state.q.toLowerCase();
    var rows = state.stations.filter(function (r) {
      return (state.line === 'all' || r.line === state.line) &&
        (!q || String(r.stationName).toLowerCase().indexOf(q) > -1);
    }).sort(function (a, b) { return a.stationName.localeCompare(b.stationName); });

    if (!rows.length) {
      $('stationBody').innerHTML = '<tr><td colspan="12"><div class="empty">No stations match this filter.</div></td></tr>';
      return;
    }
    $('stationBody').innerHTML = rows.map(function (r) {
      var ab = EG.aqiBand(r.aqiValue), nb = EG.noiseBand(r.noiseLevel);
      return '<tr>' +
        '<td><b>' + EG.esc(r.stationName) + '</b></td>' +
        '<td>' + EG.esc(r.line) + '</td>' +
        '<td><b class="mono" style="color:' + ab.color + '">' + Math.round(r.aqiValue) + '</b></td>' +
        '<td>' + bandChip(ab) + '</td>' +
        '<td class="mono">' + Number(r.noiseLevel).toFixed(1) + '</td>' +
        '<td>' + bandChip(nb) + '</td>' +
        '<td class="mono">' + EG.num(r.pm25, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.pm10, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.no2, 1) + '</td>' +
        '<td class="mono">' + EG.num(r.o3, 1) + '</td>' +
        '<td class="mono tiny">' + EG.num(r.lat, 4) + ' / ' + EG.num(r.lon, 4) + '</td>' +
        '<td class="nowrap">' +
          '<button type="button" class="btn btn-soft btn-sm" data-edit="' + r.id + '">Edit</button> ' +
          '<button type="button" class="btn btn-danger btn-sm" data-del="' + r.id + '">Delete</button>' +
        '</td></tr>';
    }).join('');
  }

  function renderFeedback() {
    var rows = state.feedback;
    if (!rows.length) {
      $('feedbackBody').innerHTML = '<tr><td colspan="6"><div class="empty">No feedback yet.</div></td></tr>';
      return;
    }
    $('feedbackBody').innerHTML = rows.map(function (f) {
      return '<tr>' +
        '<td><b>' + EG.esc(f.name || '\u2014') + '</b></td>' +
        '<td>' + EG.esc(f.email || '\u2014') + '</td>' +
        '<td>' + EG.esc(f.region || '\u2014') + '</td>' +
        '<td>' + EG.esc(f.location || '\u2014') + '</td>' +
        '<td style="max-width:320px">' + EG.esc(f.message || '') + '</td>' +
        '<td class="small nowrap">' + EG.dateTime(f.timestamp) + '</td>' +
        '</tr>';
    }).join('');
  }

  function loadStations() {
    return EG.api('/api/stations').then(function (rows) {
      state.stations = EG.latestByStation(rows);
      renderStats(); renderTop(); renderTable();
    }).catch(function (err) {
      $('stationBody').innerHTML = '<tr><td colspan="12"><div class="empty">Could not load stations (' +
        EG.esc(err.message) + ').</div></td></tr>';
      EG.toast('Could not load stations: ' + err.message, 'err');
    });
  }

  function loadFeedback() {
    return EG.api('/api/feedback').then(function (rows) {
      state.feedback = rows || [];
      renderFeedback();
    }).catch(function (err) {
      $('feedbackBody').innerHTML = '<tr><td colspan="6"><div class="empty">Could not load feedback (' +
        EG.esc(err.message) + ').</div></td></tr>';
    });
  }

  /* ---------------- modal helpers ---------------- */

  function openStationModal(station) {
    var modal = $('stationModal');
    var form = $('stationForm');
    form.reset();
    $('stationFormError').classList.remove('show');
    state.editId = station ? station.id : null;
    $('stationModalTitle').textContent = station ? 'Edit station' : 'Add station';
    $('stationSave').textContent = station ? 'Save changes' : 'Add station';
    if (station) {
      $('f-name').value = station.stationName;
      $('f-line').value = station.line;
      $('f-aqi').value = station.aqiValue;
      $('f-noise').value = station.noiseLevel;
      $('f-pm25').value = station.pm25;
      $('f-pm10').value = station.pm10;
      $('f-no2').value = station.no2;
      $('f-o3').value = station.o3;
      $('f-lat').value = station.lat;
      $('f-lon').value = station.lon;
    }
    modal.classList.add('open');
    $('f-name').focus();
  }

  function closeStationModal() { $('stationModal').classList.remove('open'); state.editId = null; }

  function stationPayload() {
    return {
      stationName: $('f-name').value.trim(),
      line: $('f-line').value,
      aqiValue: parseInt($('f-aqi').value, 10),
      noiseLevel: parseFloat($('f-noise').value),
      pm25: parseFloat($('f-pm25').value),
      pm10: parseFloat($('f-pm10').value),
      no2: parseFloat($('f-no2').value),
      o3: parseFloat($('f-o3').value),
      lat: parseFloat($('f-lat').value),
      lon: parseFloat($('f-lon').value)
    };
  }

  function validPayload(p) {
    if (!p.stationName) return 'Station name is required.';
    if (!isFinite(p.aqiValue) || p.aqiValue < 0 || p.aqiValue > 500) return 'AQI must be a number between 0 and 500.';
    ['noiseLevel', 'pm25', 'pm10', 'no2', 'o3'].forEach(function (k) {
      if (!isFinite(p[k]) || p[k] < 0) throw new Error(k + ' must be a non-negative number.');
    });
    if (!isFinite(p.lat) || p.lat < -90 || p.lat > 90) return 'Latitude must be between -90 and 90.';
    if (!isFinite(p.lon) || p.lon < -180 || p.lon > 180) return 'Longitude must be between -180 and 180.';
    return '';
  }

  EG.ready(function () {
    EG.initNav();
    EG.initUser();

    $('addStationBtn').addEventListener('click', function () { openStationModal(null); });
    $('stationCancel').addEventListener('click', closeStationModal);
    $('stationModal').addEventListener('click', function (e) { if (e.target === $('stationModal')) closeStationModal(); });

    $('stationForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errBox = $('stationFormError');
      errBox.classList.remove('show');
      var payload = stationPayload();
      var msg;
      try { msg = validPayload(payload); } catch (ex) { msg = ex.message; }
      if (msg) { errBox.textContent = msg; errBox.classList.add('show'); return; }

      var saveBtn = $('stationSave');
      saveBtn.disabled = true;
      try {
        if (state.editId != null) {
          await EG.api('/api/stations/' + state.editId, {
            method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          });
          EG.toast('Station \u201c' + payload.stationName + '\u201d updated.', 'ok');
        } else {
          await EG.api('/api/stations', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
          });
          EG.toast('Station \u201c' + payload.stationName + '\u201d added.', 'ok');
        }
        closeStationModal();
        await loadStations();
      } catch (error) {
        errBox.textContent = error.message || 'Could not save the station.';
        errBox.classList.add('show');
      } finally {
        saveBtn.disabled = false;
      }
    });

    $('stationBody').addEventListener('click', function (e) {
      var edit = e.target.closest('[data-edit]');
      var del = e.target.closest('[data-del]');
      if (edit) {
        var st = state.stations.find(function (s) { return String(s.id) === edit.getAttribute('data-edit'); });
        if (st) openStationModal(st);
      }
      if (del) {
        var target = state.stations.find(function (s) { return String(s.id) === del.getAttribute('data-del'); });
        if (!target) return;
        state.deleteId = target.id;
        $('deleteText').textContent = 'This removes \u201c' + target.stationName + '\u201d (its latest reading) from the database.';
        $('deleteModal').classList.add('open');
      }
    });

    $('deleteCancel').addEventListener('click', function () { $('deleteModal').classList.remove('open'); state.deleteId = null; });
    $('deleteModal').addEventListener('click', function (e) { if (e.target === $('deleteModal')) { $('deleteModal').classList.remove('open'); state.deleteId = null; } });
    $('deleteConfirm').addEventListener('click', async function () {
      if (state.deleteId == null) return;
      var btn = $('deleteConfirm');
      btn.disabled = true;
      try {
        await EG.api('/api/stations/' + state.deleteId, { method: 'DELETE' });
        EG.toast('Station deleted.', 'ok');
        $('deleteModal').classList.remove('open');
        state.deleteId = null;
        await loadStations();
      } catch (error) {
        EG.toast('Could not delete: ' + error.message, 'err');
      } finally { btn.disabled = false; }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeStationModal(); $('deleteModal').classList.remove('open'); }
    });

    $('stationSearch').addEventListener('input', function (e) { state.q = e.target.value.trim(); renderTable(); });
    $('lineFilter').addEventListener('change', function (e) { state.line = e.target.value; renderTable(); });
    $('reloadFeedback').addEventListener('click', loadFeedback);

    loadStations();
    loadFeedback();
  });
})();
