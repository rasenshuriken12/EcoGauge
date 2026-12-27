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


  var savedKey='eg.savedStations';
  function savedNames(){try{return JSON.parse(localStorage.getItem(savedKey)||'[]')}catch(e){return[]}}
  function starBtn(name){var on=savedNames().indexOf(name)>-1;return '<button type="button" class="star-btn" data-save="'+EG.esc(name)+'" aria-label="Save '+EG.esc(name)+'" style="background:none;border:0;cursor:pointer"><svg width="22" height="22" viewBox="0 0 24 24"><path d="M12 3.6c.55 0 1.05.32 1.28.82l1.72 3.72c.16.35.48.6.86.68l4.02.78c1.02.2 1.4 1.42.64 2.1l-2.98 2.68c-.3.27-.44.67-.39 1.06l.55 4.02c.14 1.02-.92 1.79-1.82 1.3l-3.55-1.94a1.42 1.42 0 0 0-1.36 0l-3.55 1.94c-.9.49-1.96-.28-1.82-1.3l.55-4.02c.05-.39-.09-.79-.39-1.06L2.78 11.9c-.76-.68-.38-1.9.64-2.1l4.02-.78c.38-.08.7-.33.86-.68l1.72-3.72c.23-.5.73-.82 1.28-.82Z" fill="'+(on?'#F2C94C':'none')+'" stroke="#B7791F" stroke-width="1.6" stroke-linejoin="round"/></svg></button>'}
  function rowWithStar(s){return '<li class="list-row"><span style="flex:1"><span class="name">'+EG.esc(s.stationName)+'</span></span><b>'+Math.round(s.aqiValue)+'</b>'+starBtn(s.stationName)+'</li>'}
  function renderOverview(){
    if(!stations.length)return;
    var byAqi=stations.slice().sort(function(a,b){return a.aqiValue-b.aqiValue});
    var mode=($('top3Mode')||{}).value||'high';
    var top=mode==='high'?byAqi.slice(-3).reverse():byAqi.slice(0,3);
    if($('top3List'))$('top3List').innerHTML=top.map(rowWithStar).join('');
    var saved=stations.filter(function(s){return savedNames().indexOf(s.stationName)>-1});
    if($('savedList'))$('savedList').innerHTML=saved.length?saved.map(rowWithStar).join(''):'<li class="empty">Tap the cute star beside a station to save it.</li>';
    var origin=current&&current.lat!=null?{lat:current.lat,lon:current.lon}:null;
    var nearest=stations.slice();
    if(origin)nearest.sort(function(a,b){return EG.haversine(origin,{lat:a.lat,lon:a.lon})-EG.haversine(origin,{lat:b.lat,lon:b.lon})});
    if($('nearestList'))$('nearestList').innerHTML=nearest.slice(0,5).map(rowWithStar).join('');
    EG.$$('[data-save]').forEach(function(b){b.onclick=function(){var n=b.getAttribute('data-save'),a=savedNames(),i=a.indexOf(n);if(i>-1)a.splice(i,1);else a.push(n);localStorage.setItem(savedKey,JSON.stringify(a));renderOverview();}});
    var c=$('aqiGraph'); if(c&&c.getContext){var x=c.getContext('2d');c.width=c.clientWidth*2;c.height=440;var data=byAqi.slice(-10),max=300;x.clearRect(0,0,c.width,c.height);data.forEach(function(s,i){var h=s.aqiValue/max*340,w=c.width/data.length;x.fillStyle=EG.aqiBand(s.aqiValue).solid||'#2E8B62';x.fillRect(i*w+8,380-h,w-16,h);x.fillStyle='#243229';x.font='20px sans-serif';x.fillText(Math.round(s.aqiValue),i*w+10,370-h);});}
    if(window.L&&$('overviewMap')&&!$('overviewMap')._egMap){var map=L.map('overviewMap').setView([19.076,72.877],11);$('overviewMap')._egMap=map;L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);stations.filter(function(s){return s.lat!=null&&s.lon!=null}).forEach(function(s){var icon=L.divIcon({className:'',html:'<div class="aqi-dot" style="--c:'+(EG.aqiBand(s.aqiValue).solid||'#2E8B62')+';width:34px;height:34px">'+Math.round(s.aqiValue)+'</div>',iconSize:[34,34]});L.marker([s.lat,s.lon],{icon:icon}).addTo(map).bindTooltip(EG.esc(s.stationName)+' · AQI '+Math.round(s.aqiValue)).on('click',function(){renderStation(s);renderOverview();});});}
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
      renderSnapshots(); renderOverview();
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
    EG.initUser(); EG.initLogout();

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

    if($('top3Mode'))$('top3Mode').addEventListener('change',renderOverview);
    load();
  });
})();
