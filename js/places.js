// PLACES: search, saved cities, and the few settings there are.
import { $, S, deg, drop, esc, hourText, metric, save } from './core.js';
import { glance, search } from './api.js';
import { glyph, skyOf, sunUp } from './sky.js';
import { airOf, wash } from './air.js';
import { icon } from './icons.js';
import { sheet } from './sheet.js';

let seen = {}, seenAt = 0, found = [], edit = false, waits = 0, asked = 0;
const all = () => [S.here, ...S.places].filter(Boolean);
const row = p => {
  const g = seen[p.id], c = g ? wash(airOf({ kind: skyOf(g.code).kind, elev: sunUp(p.lat, p.lon, Date.now()) })) : '';
  return `<li><button class="place ${p.id === S.sel ? 'on' : ''}" data-place="${esc(p.id)}" style="${c ? `background:${c}` : ''}"><span><b>${esc(p.name)}</b><small>${p.id === 'here' ? 'My location' : esc(p.region)}${g ? `, ${hourText(Date.now(), g.tz)}` : ''}</small></span>${g ? `${glyph(skyOf(g.code), g.day, 36)}<strong>${deg(g.t)}</strong>` : ''}</button>${edit && p.id !== 'here' ? `<button class="kill" data-drop="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">${icon('trash', 22)}</button>` : ''}</li>`;
};
const results = () => { const text = $('#city')?.value.trim() ?? ''; return text.length < 2 ? '' : found === null ? '<p class="note">Search needs a connection. Try again in a moment.</p>' : found.length ? `<ul class="found">${found.map((p, i) => `<li><button data-add="${i}">${icon('map-pin', 22)}<span><b>${esc(p.name)}</b><small>${esc(p.region)}</small></span></button></li>`).join('')}</ul>` : asked ? '<p class="note">No city by that name.</p>' : ''; };
export const field = () => `<label class="search">${icon('magnifying-glass', 22)}<input id="city" type="search" placeholder="Search for a city" autocomplete="off" autocapitalize="words" enterkeyhint="search" aria-label="Search for a city"></label><div id="found"></div>`;

export const render = () => {
  const list = all();
  $('#places').innerHTML = `<header><h1>Places</h1>${S.places.length ? `<button class="link" data-edit>${edit ? 'Done' : 'Edit'}</button>` : ''}</header>${field()}<ul class="cities">${list.map(row).join('')}</ul>
    <p><button class="wide" data-locate>${icon('navigation-arrow-fill', 20)}${S.here ? 'Update my location' : 'Use my location'}</button></p><p id="where" class="note" role="status"></p>
    <section class="card settings"><h2>Settings</h2>
      <div class="set"><span>Units</span><div class="chips"><button data-metric-units="0" aria-pressed="${!metric()}">°F, mph</button><button data-metric-units="1" aria-pressed="${metric()}">°C, km/h</button></div></div>
      <div class="set"><span>Work clothes<small>Polo, chinos, dress shoes</small></span><label class="switch"><input id="work" type="checkbox" ${S.work.on ? 'checked' : ''}><i></i><span class="vh">Work clothes</span></label></div>
      <div class="set work" ${S.work.on ? '' : 'hidden'}><div class="week">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => `<button data-wd="${i}" aria-pressed="${S.work.days.includes(i)}" aria-label="${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i]}">${d}</button>`).join('')}</div><label>From <input id="workfrom" type="date" value="${esc(S.work.from)}"></label></div>
      <button class="link" data-about>Where the weather comes from</button></section>`;
  if (list.length && Date.now() - seenAt > 10 * 6e4) refresh();
};
export const refresh = async () => { const list = all(); seenAt = Date.now(); try { seen = Object.fromEntries((await glance(list)).map(g => [g.id, g])); const box = $('#places .cities'); if (box) box.innerHTML = all().map(row).join(''); } catch { seenAt = 0; } };

const about = () => sheet('Where the weather comes from', `<p>Nothing here needs an account, and there is no tracking. Your places and settings stay on this device.</p>
  <dl class="about"><dt>Forecast and air quality</dt><dd><a href="https://open-meteo.com/">Open-Meteo</a>, CC BY 4.0. In the US the <a href="https://www.weather.gov/">National Weather Service</a> steps in when it does not answer.</dd><dt>Alerts</dt><dd><a href="https://www.weather.gov/">National Weather Service</a>. United States only.</dd>
  <dt>Radar</dt><dd>NWS radar by the <a href="https://mesonet.agron.iastate.edu/">Iowa Environmental Mesonet</a>, and the HRRR model of NOAA for the hours ahead. Outside the lower 48 states: <a href="https://www.rainviewer.com/">RainViewer</a>.</dd><dt>Map</dt><dd><a href="https://openfreemap.org/">OpenFreeMap</a>, <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.</dd>
  <dt>Past years</dt><dd>Measured by the National Weather Service at the nearest good station, from <a href="https://www.rcc-acis.org/">NOAA's Regional Climate Centers</a>. Outside the US: <a href="https://open-meteo.com/">Open-Meteo</a>, from ERA5 of Copernicus.</dd><dt>City names</dt><dd>GeoNames by Open-Meteo, and <a href="https://www.bigdatacloud.com/">BigDataCloud</a> for your location, which gets it rounded to about 1 km.</dd><dt>Sun and moon</dt><dd>Worked out on this device.</dd></dl>`);

// Typing, from the page of places and from the first screen. pick(place) adds a city and opens it.
export const typed = async () => {
  const text = $('#city').value.trim(), mine = ++waits;
  if (text.length < 2) { found = []; asked = 0; $('#found').innerHTML = ''; return; }
  await new Promise(r => setTimeout(r, 260)); if (mine !== waits) return;
  const list = await search(text).catch(() => null); if (mine !== waits) return;
  found = list; asked = 1; $('#found').innerHTML = results();
};
export const clicks = (e, { pick, redraw }) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.add) { const p = found[+d.add]; if (!S.places.some(x => x.id === p.id)) S.places.push(p); found = []; seenAt = 0; pick(p.id); }
  if (d.place) pick(d.place);
  if (d.drop) { S.places = S.places.filter(p => p.id !== d.drop); drop(d.drop); if (S.sel === d.drop) S.sel = all()[0]?.id ?? null; if (!S.places.length) edit = false; save(); render(); redraw(); }
  if ('edit' in d) { edit = !edit; render(); }
  if (d.metricUnits) { S.metric = d.metricUnits === '1'; save(); render(); redraw(); }
  if (d.wd) { const n = +d.wd; S.work.days = S.work.days.includes(n) ? S.work.days.filter(x => x !== n) : [...S.work.days, n].sort(); save(); render(); redraw(); }
  if ('about' in d) about();
};
export const changes = (e, redraw) => {
  if (e.target.id === 'work') { S.work.on = e.target.checked; save(); render(); redraw(); $('#work').focus(); }
  if (e.target.id === 'workfrom' && e.target.value) { S.work.from = e.target.value; save(); redraw(); }
};
