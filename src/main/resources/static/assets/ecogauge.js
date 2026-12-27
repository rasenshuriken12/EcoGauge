(function(){
const admin=/dashboard|ranking\.html/.test(location.pathname)&&!/user_ranking/.test(location.pathname);
const userLinks=[['Home','/AQI_NPI_Home.html'],['AQI','/AQI_Home.html'],['Noise','/NPI_Home.html'],['AQI Map','/maps/AQI_MAP.html'],['Noise Map','/maps/NOISE_MAP.html'],['Ranking','/user_ranking.html'],['About','/About_Us.html'],['Contact','/Contact_Us.html'],['Feedback','/feedback.html'],['Sign In','/sign-in.html']];
const adminLinks=[['Admin Dashboard','/dashboard.html'],['Ranking','/ranking.html'],['AQI Map','/maps/AQI_MAP.html'],['Noise Map','/maps/NOISE_MAP.html'],['User Site','/AQI_NPI_Home.html'],['Sign In','/sign-in.html']];
const links=admin?adminLinks:userLinks;
document.querySelectorAll('nav,header,.navbar,.top-nav').forEach(e=>{if(!e.classList.contains('eg-nav'))e.style.display='none'});
const nav=document.createElement('nav');nav.className='eg-nav';
nav.innerHTML=`<a class="eg-logo" href="${admin?'/dashboard.html':'/Landing_Page.html'}">EcoGauge${admin?' Admin':''}</a><button class="eg-burger" aria-label="Menu">☰</button><div class="eg-links">${links.map(l=>`<a href="${l[1]}" class="${location.pathname===l[1]?'eg-active':''}">${l[0]}</a>`).join('')}</div>`;
document.body.prepend(nav);
nav.querySelector('.eg-burger').onclick=()=>nav.querySelector('.eg-links').classList.toggle('open');
const D=window.ECOGAUGE_DATA; if(!D)return;
const mainPages=/Landing|AQI|NPI|dashboard|ranking|maps/i.test(location.pathname);
if(!mainPages)return;
const s=D.stations, cleanest=s[0];
const panel=document.createElement('section');panel.className='eg-panel';
panel.innerHTML=`<h2 style="color:#29B6F6">EcoGauge Insights</h2><p class="eg-muted">Dataset: AeroSense processed Mumbai AQI + noise (${D.records} records, ${s.length} stations). Prediction is a dataset trend estimate, not a live sensor reading.</p>
<div class="eg-grid">
<div class="eg-box"><h3>AQI Prediction</h3><label>Station <select id="eg-station">${s.map((x,i)=>`<option value="${i}">${x.name}</option>`).join('')}</select></label><div id="eg-pred"></div></div>
<div class="eg-box"><h3>Personal Health Alert</h3><label>Profile <select id="eg-profile"><option>General</option><option>Asthma</option><option>Child</option><option>Senior</option><option>Runner</option></select></label><div id="eg-health"></div></div>
<div class="eg-box"><h3>Compare / Cleanest Nearby</h3><p>Cleanest combined: <b>${cleanest.name}</b> (score ${cleanest.combined}/100)</p><label>Compare with <select id="eg-compare">${s.map((x,i)=>`<option value="${i}"${i===1?' selected':''}>${x.name}</option>`).join('')}</select></label><div id="eg-cmp"></div></div>
<div class="eg-box"><h3>Combined AQI + Noise Score</h3><div id="eg-score"></div></div>
<div class="eg-box"><h3>Report Pollution</h3><form id="eg-report"><label>Location<input required id="eg-loc" placeholder="Area / landmark"></label><label>Type<select id="eg-type"><option>Smoke</option><option>Dust</option><option>Garbage burning</option><option>Noise</option><option>Other</option></select></label><label>Details<textarea id="eg-details"></textarea></label><label>Photo<input type="file" accept="image/*" id="eg-photo"></label><button>Submit report</button><div id="eg-ref"></div></form></div>
</div>`;
nav.after(panel);
function render(){
 const x=s[+document.getElementById('eg-station').value], y=s[+document.getElementById('eg-compare').value], p=document.getElementById('eg-profile').value;
 document.getElementById('eg-pred').innerHTML=`<div class="eg-big">${x.prediction[0]}</div>Next 24h AQI estimate<br>48h: <b>${x.prediction[1]}</b> · 72h: <b>${x.prediction[2]}</b><br><span class="eg-muted">Latest dataset AQI ${x.aqi} (${x.category}), ${x.date}</span>`;
 const sensitive=p!=='General', risk=x.aqi>150?'High':x.aqi>100?(sensitive?'High for you':'Moderate'):'Lower';
 document.getElementById('eg-health').innerHTML=`<b>${risk} risk</b> for ${p} at ${x.name}. ${x.aqi>100?'Use a mask outdoors, avoid heavy exercise near traffic.':'Outdoor activity is comparatively safer; still avoid peak traffic.'}`;
 document.getElementById('eg-cmp').innerHTML=`${x.name}: AQI ${x.aqi}, noise ${x.noise} dBA, score ${x.combined}<br>${y.name}: AQI ${y.aqi}, noise ${y.noise} dBA, score ${y.combined}<br><b>${x.combined>=y.combined?x.name:y.name} is cleaner/quieter overall.</b>`;
 document.getElementById('eg-score').innerHTML=`<div class="eg-big">${x.combined}/100</div>${x.name}<br>AQI ${x.aqi} · Noise ${x.noise} dBA (${x.noiseCategory})`;
}
['eg-station','eg-compare','eg-profile'].forEach(id=>document.getElementById(id).onchange=render);render();
document.getElementById('eg-report').onsubmit=e=>{e.preventDefault();const ref='EG-'+Date.now().toString(36).toUpperCase();const reports=JSON.parse(localStorage.getItem('eg-reports')||'[]');reports.push({ref,loc:document.getElementById('eg-loc').value,type:document.getElementById('eg-type').value,details:document.getElementById('eg-details').value,at:new Date().toISOString()});localStorage.setItem('eg-reports',JSON.stringify(reports));document.getElementById('eg-ref').innerHTML=`<p>Report saved. Reference: <b>${ref}</b></p>`;};
})();
