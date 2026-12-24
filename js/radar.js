// RADAR: the last hour as it was, and the next 6 hours as the HRRR model of NOAA sees them. Outside the lower 48 states: the last 2 hours by RainViewer.
import { $, HOUR, clock, local, weekday } from './core.js';
import { get, lower48, toAlert, warningShapes } from './api.js';
import { details } from './alerts.js';
import { icon } from './icons.js';

const IEM = 'https://mesonet.agron.iastate.edu', MIN = 6e4, BASE = 'https://tiles.openfreemap.org/styles/dark';
const PLAIN = { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#10161f' } }] };   // when the map itself does not load, the rain still shows
const SHAPES = ['match', ['get', 'event'], 'Tornado Warning', '#ff3b4e', 'Severe Thunderstorm Warning', '#ffc02e', 'Flash Flood Warning', '#3ddc84', '#ff9d4d'];
let v, map, pin, frames = [], cur = 0, timer = 0, made = 0, first, shapes = [], shapesAt = 0, where = '';

const stamp = t => new Date(t).toISOString().replace(/[-:T]/g, '').slice(0, 12), down = (t, step) => Math.floor(t / step) * step;
// The newest run of the model that is all there. Runs are hourly and come 2 to 4 hours late, so the server is asked. With no answer, a guess.
const newestRun = now => get(`${IEM}/data/gis/images/4326/hrrr/refd_1080.json`, 6000).then(d => Date.parse(d.model_init_utc)).catch(() => NaN).then(t => (now - t < 10 * HOUR ? t : down(now - 3 * HOUR, HOUR)));
const usFrames = async now => {
  const last = down(now - 4 * MIN, 5 * MIN), list = [];
  for (let k = 6; k > 0; k--) list.push({ at: last - k * 10 * MIN, url: `${IEM}/c/tile.py/1.0.0/ridge::USCOMP-N0Q-${stamp(last - k * 10 * MIN)}/{z}/{x}/{y}.png` });
  list.push({ at: last, now: true, url: `${IEM}/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png?${last / MIN}` });
  const run = await newestRun(now), half = down(now, 30 * MIN) + 30 * MIN;
  for (const t of [0, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5].map(h => half + h * HOUR)) list.push({ at: t, ahead: true, url: `${IEM}/cache/tile.py/1.0.0/hrrr::REFD-F${String((t - run) / MIN).padStart(4, '0')}-${stamp(run)}/{z}/{x}/{y}.png` });
  return { list, zoom: 8, credit: `Radar: NWS, by <a href="${IEM}/">Iowa State</a>. Ahead: NOAA HRRR.` };
};
const worldFrames = async () => {
  const d = await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json(), past = d.radar.past;
  return { list: past.map((f, i) => ({ at: f.time * 1000, now: i === past.length - 1, url: `${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` })), zoom: 7, credit: '<a href="https://www.rainviewer.com/">Weather data by RainViewer</a>.' };
};

const library = () => (window.maplibregl ? Promise.resolve() : new Promise((yes, no) => {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/maplibre-gl.css' }), Object.assign(document.createElement('script'), { src: 'vendor/maplibre-gl.js', onload: yes, onerror: () => no(new Error('The map did not load.')) }));
}));
const make = async () => {
  await library();
  const style = await fetch(BASE).then(r => (r.ok ? r.json() : PLAIN)).catch(() => PLAIN);
  map = new maplibregl.Map({ container: 'map', style, center: [v.p.lon, v.p.lat], zoom: 6.4, minZoom: 3, maxZoom: 11, attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false });
  map.touchZoomRotate.disableRotation();
  await new Promise(done => { map.once('load', done); setTimeout(done, 6000); });
  // The rain goes over the roads and under the names of the places, which are made light enough to read on it.
  const layers = map.getStyle().layers, names = layers.slice(layers.findLastIndex(l => l.type !== 'symbol') + 1); first = names[0]?.id;
  for (const { id } of names) { map.setPaintProperty(id, 'text-color', '#dbe3ee'); map.setPaintProperty(id, 'text-halo-color', '#0b0f16d9'); map.setPaintProperty(id, 'text-halo-width', 1.4); }
  map.addSource('warnings', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'warn', type: 'fill', source: 'warnings', paint: { 'fill-color': SHAPES, 'fill-opacity': 0.12 } }, first);
  map.addLayer({ id: 'warn-line', type: 'line', source: 'warnings', paint: { 'line-color': SHAPES, 'line-width': 2.4 } }, first);
  map.on('click', 'warn', e => details([...new Set(e.features.map(f => f.properties.i))].map(i => shapes[i]), v.tz));
  map.on('movestart', () => { if (!timer) frames.forEach((f, i) => i !== cur && f.on && look(i, false)); });   // no tiles for hours that nobody looks at
  const dot = Object.assign(document.createElement('div'), { className: 'here' }); pin = new maplibregl.Marker({ element: dot }).setLngLat([v.p.lon, v.p.lat]).addTo(map);
};

const look = (i, on) => { const f = frames[i]; if (f.on === on) return; f.on = on; map.setLayoutProperty('f' + i, 'visibility', on ? 'visible' : 'none'); };
const show = i => {
  look(i, true); map.setPaintProperty('f' + i, 'raster-opacity', 0.82); if (i !== cur && frames[cur]) map.setPaintProperty('f' + cur, 'raster-opacity', 0);
  cur = i; const f = frames[i], day = local(f.at, v.tz).key === local(v.now, v.tz).key ? '' : weekday(f.at, v.tz) + ' ';
  $('#when').innerHTML = `<b>${f.now ? 'Now' : day + clock(f.at, v.tz)}</b> ${f.ahead ? 'Forecast' : f.now ? clock(f.at, v.tz) : 'Radar'}`; $('#time').value = i; $('#time').setAttribute('aria-valuetext', $('#when').textContent);
  if (frames[i + 1] && !map.isMoving()) look(i + 1, true);
};
const stop = () => { clearTimeout(timer); timer = 0; $('#play').innerHTML = icon('play-fill', 24, 'Play'); };
const play = () => {
  $('#play').innerHTML = icon('pause-fill', 24, 'Pause');
  const step = async () => {
    const next = (cur + 1) % frames.length; look(next, true);
    for (let i = 0; i < 12 && timer && !map.isSourceLoaded('f' + next); i++) await new Promise(r => setTimeout(r, 120));   // wait for its rain, 1.5 s at most
    if (!timer) return; show(next); timer = setTimeout(step, frames[next].now || next === frames.length - 1 ? 1200 : 420);
  };
  timer = setTimeout(step, 10);
};

const fill = async () => {
  const { list, zoom, credit } = await (lower48(v.p) ? usFrames(Date.now()) : worldFrames());
  frames.forEach((f, i) => { map.removeLayer('f' + i); map.removeSource('f' + i); });
  frames = list; made = Date.now(); cur = Math.max(0, list.findIndex(f => f.now));
  list.forEach((f, i) => { map.addSource('f' + i, { type: 'raster', tiles: [f.url], tileSize: 256, maxzoom: zoom }); map.addLayer({ id: 'f' + i, type: 'raster', source: 'f' + i, layout: { visibility: 'none' }, paint: { 'raster-opacity': 0, 'raster-fade-duration': 0, 'raster-opacity-transition': { duration: 0 } } }, 'warn'); });
  const range = $('#time'), now = ((cur / (list.length - 1)) * 100).toFixed(1); range.max = list.length - 1; $('#ends').innerHTML = `<span>${clock(list[0].at, v.tz)}</span><i style="left:${now}%;transform:translateX(-${now}%)">Now</i><span>${list.at(-1).now ? '' : clock(list.at(-1).at, v.tz)}</span>`;
  $('#credit').innerHTML = `${credit} Map: <a href="https://openfreemap.org/">OpenFreeMap</a> <a href="https://www.openmaptiles.org/">© OpenMapTiles</a>, data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>.`;
  show(cur);
};
const warnings = async () => {
  if (!lower48(v.p) || Date.now() - shapesAt < 2 * MIN) return;
  const found = await warningShapes().catch(() => null); if (!found) { $('#keys').textContent = 'Could not load the warning areas.'; return; }
  shapesAt = Date.now(); shapes = found.map(toAlert);
  map.getSource('warnings').setData({ type: 'FeatureCollection', features: found.map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: { i, event: f.properties.event } })) });
  $('#keys').innerHTML = [['Tornado Warning', '#ff3b4e'], ['Severe Thunderstorm Warning', '#ffc02e'], ['Flash Flood Warning', '#3ddc84']].map(([name, color]) => `<span><i style="background:${color}"></i>${name.replace('Severe Thunderstorm', 'Severe storm').replace(' Warning', ' warning').replace('Flood', 'flood')}</span>`).join('');
};

export const open = async view => {
  v = view; const box = $('#radar');
  if (!$('#map')) {
    box.innerHTML = `<div id="map"></div><p class="load">Loading the map</p><div class="player" hidden><p id="when" aria-live="polite"></p><div class="ramp" aria-hidden="true"><span>Light</span><i></i><span>Heavy</span></div><button id="play">${icon('play-fill', 24, 'Play')}</button><div class="time"><input id="time" type="range" min="0" value="0" aria-label="Time of the radar"><p id="ends"></p></div><p id="keys"></p><p id="credit"></p></div><button id="center" aria-label="Back to ${v.p.name.replace(/"/g, '')}">${icon('crosshair', 24)}</button>`;
    $('#time').addEventListener('input', e => { stop(); show(+e.target.value); });
    $('#play').addEventListener('click', () => (timer ? stop() : play()));
    $('#center').addEventListener('click', () => map?.flyTo({ center: [v.p.lon, v.p.lat], zoom: 6.8, duration: 900 }));
    try { await make(); await fill(); $('.load').remove(); $('.player').hidden = false; } catch (e) { map = null; box.innerHTML = `<div class="empty"><h1>The map did not load</h1><p>${navigator.onLine ? 'Something on the way to it failed.' : 'You are offline.'} Your forecast still works.</p><p><button class="main" data-retry>Try again</button> <a class="button" href="https://radar.weather.gov/">weather.gov radar</a></p></div>`; return; }
  } else if (map) {
    map.resize();
    if (where !== v.p.id + v.p.lat) { map.jumpTo({ center: [v.p.lon, v.p.lat], zoom: 6.4 }); pin.setLngLat([v.p.lon, v.p.lat]); stop(); await fill().catch(() => {}); } else if (Date.now() - made > 5 * MIN && !timer) await fill().catch(() => {});
  }
  where = v.p.id + v.p.lat; warnings();
};
export const pause = () => { if (timer) stop(); };
