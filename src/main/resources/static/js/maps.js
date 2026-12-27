/* EcoGauge — AQI / noise map (Leaflet). Mode comes from window.EG_MAP_MODE. */
(function () {
  'use strict';
  var $ = EG.$;
  var MODE = window.EG_MAP_MODE === 'noise' ? 'noise' : 'aqi';
  var IS_AQI = MODE === 'aqi';
  var CENTER = [19.0760, 72.8777];

  var stations = [];
  var map, markerLayer, clickMarker;
  var markersByName = {};
  var selected = null;

  function bandOf(st) { return IS_AQI ? EG.aqiBand(st.aqiValue) : EG.noiseBand(st.noiseLevel); }
  function valueOf(st) { return IS_AQI ? Number(st.aqiValue) : Number(st.noiseLevel); }
  function valueLabel(st) {
    return IS_AQI ? String(Math.round(Number(st.aqiValue))) : Number(st.noiseLevel).toFixed(1) + ' dB';
  }

  function initMap() {
    map = L.map('map', { zoomControl: true }).setView(CENTER, 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      minZoom: 9, maxZoom: 18
    }).addTo(map);
    markerLayer = L.layerGroup().addTo(map);
    map.on('click', function (e) {
      handlePoint(e.latlng.lat, e.latlng.lng, 'Point you clicked');
    });
  }

  function markerIcon(st) {
    var b = bandOf(st);
    return L.divIcon({
      className: '',
      html: '<div class="map-marker" style="background:' + (b.solid || b.color) + '">' +
        (IS_AQI ? Math.round(Number(st.aqiValue)) : Math.round(Number(st.noiseLevel))) + '</div>',
      iconSize: [38, 38], iconAnchor: [19, 19], popupAnchor: [0, -20]
    });
  }

  function addMarkers() {
    markerLayer.clearLayers();
    markersByName = {};
    stations.forEach(function (st) {
      if (st.lat == null || st.lon == null) return;
      var m = L.marker([st.lat, st.lon], { icon: markerIcon(st), title: st.stationName, keyboard: true }).addTo(markerLayer);
      m.bindPopup('<b>' + EG.esc(st.stationName) + '</b> (' + EG.esc(st.line) + ')<br>' +
        (IS_AQI ? 'AQI: ' : 'Noise: ') + '<b>' + valueLabel(st) + '</b> \u00b7 ' + bandOf(st).label +
        '<br>Dominant pollutant: ' + EG.esc(st.dominantPollutant || '\u2014'));
      m.on('click', function () { selectStation(st); });
      markersByName[st.stationName] = m;
    });
  }

  function nearest(lat, lon) {
    var best = null, bestD = Infinity;
    stations.forEach(function (st) {
      if (st.lat == null || st.lon == null) return;
      var d = EG.haversine({ lat: lat, lon: lon }, { lat: st.lat, lon: st.lon });
      if (d < bestD) { bestD = d; best = st; }
    });
    return best ? { station: best, km: bestD } : null;
  }

  function selectStation(st) {
    selected = st;
    var b = bandOf(st);
    $('st-name').textContent = st.stationName;
    $('st-meta').textContent = st.line + ' line \u00b7 updated ' + EG.dateTime(st.timestamp);
    $('st-value').textContent = valueLabel(st);
    $('st-value').style.color = b.color;
    var badge = $('st-badge');
    badge.textContent = b.label;
    badge.style.color = b.color; badge.style.background = b.bg; badge.style.borderColor = b.border;
    $('st-advice').textContent = b.advice;
    $('st-advice').style.borderLeftColor = b.solid || '#2E8B62';

    $('st-metrics').innerHTML = IS_AQI
      ? metric('PM2.5', EG.num(st.pm25, 1)) + metric('PM10', EG.num(st.pm10, 1)) +
        metric('NO\u2082', EG.num(st.no2, 1)) + metric('O\u2083', EG.num(st.o3, 1)) +
        metric('Noise', Number(st.noiseLevel).toFixed(1) + ' dB') + metric('Dominant', EG.esc(st.dominantPollutant || '\u2014'))
      : metric('Noise', Number(st.noiseLevel).toFixed(1) + ' dB') + metric('Band', b.label) +
        metric('AQI', String(Math.round(Number(st.aqiValue)))) + metric('AQI band', EG.aqiBand(st.aqiValue).label) +
        metric('PM2.5', EG.num(st.pm25, 1)) + metric('PM10', EG.num(st.pm10, 1));

    renderNearby(st.lat, st.lon, st.stationName);
  }

  function metric(label, value) {
    return '<div class="metric"><span>' + label + '</span><b>' + value + '</b></div>';
  }

  function renderNearby(lat, lon, excludeName) {
    var list = stations.filter(function (s) { return s.lat != null && s.lon != null; })
      .map(function (s) { return { s: s, km: EG.haversine({ lat: lat, lon: lon }, { lat: s.lat, lon: s.lon }) }; })
      .sort(function (a, b) { return a.km - b.km; })
      .slice(0, 6);
    $('nearbyList').innerHTML = list.map(function (item) {
      var s = item.s, b = bandOf(s);
      return '<li class="list-row' + (excludeName === s.stationName ? ' selected' : '') + '" style="cursor:pointer">' +
        '<span style="flex:1;min-width:0"><span class="name">' + EG.esc(s.stationName) + '</span>' +
        '<span class="sub" style="display:block">' + item.km.toFixed(1) + ' km away \u00b7 ' + EG.esc(s.line) + '</span></span>' +
        '<span class="value" style="color:' + b.color + '">' + valueLabel(s) + '</span></li>';
    }).join('');
    EG.$$('#nearbyList .list-row').forEach(function (row) {
      row.addEventListener('click', function () {
        var name = row.querySelector('.name').textContent;
        var st = stations.find(function (s) { return s.stationName === name; });
        if (st) { selectStation(st); if (markersByName[name]) { map.flyTo([st.lat, st.lon], 13); markersByName[name].openPopup(); } }
      });
    });
  }

  function handlePoint(lat, lon, label) {
    if (clickMarker) clickMarker.setLatLng([lat, lon]);
    else {
      clickMarker = L.circleMarker([lat, lon], { radius: 7, color: '#124A33', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(map);
    }
    clickMarker.bindTooltip(label || 'Selected point');
    var near = nearest(lat, lon);
    if (!near) { EG.toast('No station with coordinates found.', 'warn'); return; }
    selectStation(near.station);
    $('near-title').textContent = 'Closest stations to ' + (label || 'your point');
  }

  function load() {
    return EG.api('/api/stations').then(function (rows) {
      stations = EG.latestByStation(rows);
      addMarkers();
      var located = stations.filter(function (s) { return s.lat != null && s.lon != null; });
      if (located.length) {
        map.fitBounds(L.latLngBounds(located.map(function (s) { return [s.lat, s.lon]; })), { padding: [40, 40] });
      }
      if (stations.length && !selected) selectStation(located[0] || stations[0]);
      return stations;
    }).catch(function (err) {
      EG.toast('Could not load station data: ' + err.message, 'err');
    });
  }

  function geocode(q) {
    var url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + encodeURIComponent(q);
    return fetch(url, { headers: { 'Accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('Search service returned ' + r.status); return r.json(); })
      .then(function (hits) {
        if (!hits.length) throw new Error('No place found for \u201c' + q + '\u201d');
        return { lat: parseFloat(hits[0].lat), lon: parseFloat(hits[0].lon), name: hits[0].display_name };
      });
  }

  EG.ready(function () {
    EG.initNav();
    EG.initUser();
    initMap();
    load();

    $('searchBtn').addEventListener('click', function () {
      var q = $('searchInput').value.trim();
      if (!q) return;
      geocode(q).then(function (place) {
        map.flyTo([place.lat, place.lon], 13);
        handlePoint(place.lat, place.lon, place.name.split(',')[0]);
      }).catch(function (err) { EG.toast(err.message, 'warn'); });
    });
    $('searchInput').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('searchBtn').click(); });

    $('coordBtn').addEventListener('click', function () {
      var lat = parseFloat($('latInput').value), lon = parseFloat($('lonInput').value);
      if (!isFinite(lat) || !isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        EG.toast('Enter a latitude (-90 to 90) and longitude (-180 to 180).', 'warn');
        return;
      }
      map.flyTo([lat, lon], 13);
      handlePoint(lat, lon, lat.toFixed(3) + ', ' + lon.toFixed(3));
    });

    $('locateBtn').addEventListener('click', function () {
      if (!navigator.geolocation) { EG.toast('This browser cannot detect your location.', 'warn'); return; }
      navigator.geolocation.getCurrentPosition(function (pos) {
        map.flyTo([pos.coords.latitude, pos.coords.longitude], 13);
        handlePoint(pos.coords.latitude, pos.coords.longitude, 'Your location');
      }, function () {
        EG.toast('Could not get your location. Allow location access and try again.', 'warn');
      }, { timeout: 10000 });
    });
  });
})();
