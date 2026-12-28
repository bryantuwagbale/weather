// Puts the screens together: which tab is open, when to ask for new weather, and where the person is.
import { $, $$, S, cached, clock, deg, esc, keep, place, save } from './core.js';
import { alertsFor, load, locate, nameOf } from './api.js';
import { view } from './view.js';
import { icon } from './icons.js';
import { close } from './sheet.js';
import { banner, details } from './alerts.js';
import { CASUAL } from './clothes.js';
import { COLORS, dye } from './wear.js';
import { inRobes, worn } from './robes.js';
import * as glide from './glide.js';
import { back } from './backdrop.js';
import { airOf } from './air.js';
import * as today from './today.js';
import * as radar from './radar.js';
import * as year from './year.js';
import * as places from './places.js';

const TABS = [['today', 'Today', 't-shirt'], ['radar', 'Radar', 'broadcast'], ['year', 'Year', 'calendar-dots'], ['places', 'Places', 'map-pin']];
const MIN = 6e4;
let model = null, busy = false, began = 0, tries = 0, failed = '', tab = 'today', turn = 0, brief = '';

const bar = () => {
  const p = place(), old = model && Date.now() - model.got > 40 * MIN;
  $('#bar').innerHTML = p ? `<button data-go="places"><b>${esc(p.name)}</b>${p.id === 'here' ? icon('navigation-arrow-fill', 14, 'My location') : icon('caret-down', 15)}</button><span class="brief" aria-hidden="true">${brief}</span><span class="note ${failed ? 'long' : ''}" role="status">${failed && model ? `${failed} From ${clock(model.got, model.tz)}.` : old ? `From ${clock(model.got, model.tz)}` : ''}</span><button data-refresh aria-label="Refresh" class="${busy ? 'busy' : ''}">${icon('arrow-clockwise', 22)}</button>` : '';
  // Next to a long name there may be room for the temperature only, or for nothing.
  const b = $('#bar .brief'), fits = () => b.scrollWidth <= b.clientWidth; if (b && !fits()) { b.textContent = b.textContent.split(' ')[0]; if (!fits()) b.textContent = ''; }
};
const hint = () => {   // iPhone and iPad only: other browsers offer to install by themselves
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('#hint').innerHTML = ios && !inRobes && S.hint && model && !document.documentElement.classList.contains('app') ? `<p>Keep it as an app: tap ${icon('export', 20, 'Share')} then <b>Add to Home Screen</b>.</p><button data-hint aria-label="Close">${icon('x', 20)}</button>` : '';
};
const alerts = v => $$('.alerts').forEach(box => { box.innerHTML = v ? banner(v) : ''; });
const draw = () => {
  const p = place(), v = p && model ? view(model, p) : null; brief = v ? `${deg(v.cur.t)} ${esc(v.head)}` : ''; bar(); hint();
  if (!p) return welcome();
  if (!v) { const none = `<div class="empty">${busy ? '<p class="wait">Getting the weather</p>' : `<h1>No weather yet</h1><p>${esc(failed) || 'The saved forecast is too old.'}</p><p><button class="main" data-refresh>Try again</button></p>`}</div>`; $('#today').innerHTML = none; if (!$('#map')) $('#radar').innerHTML = none; alerts(null); if (tab === 'year') year.show(busy); return; }
  today.render(v, draw, year.set(v, today.usual)); alerts(v); if (tab === 'year') year.show(); back.measure(); if (tab === 'radar') radar.open(v); else radar.pause();
};
const welcome = () => {
  document.documentElement.classList.add('first'); back.set(airOf({ kind: 'partly', elev: 34, cloud: 46, wind: 9, dir: 260 }), 0);
  $('#today').innerHTML = `<div class="empty first"><div class="hello" aria-hidden="true">${[[2, false], [4, true], [6, false]].map(([n, wet]) => worn(CASUAL[n], 158, wet)).join('')}</div><h1>The weather, and what to wear in it</h1><p><button class="main" data-locate>${icon('navigation-arrow-fill', 20)}Use my location</button></p><p id="where" class="note" role="status"></p>${places.field()}</div>`;
};

// NEW WEATHER. The saved one is on screen at once, the new one takes its place.
const asking = () => busy && Date.now() - began < MIN;   // after a minute it hangs: iOS may have put the app to sleep in the middle of it
const blank = p => !model || !view(model, p);           // nothing to show: no forecast, or one from days ago
const refresh = async (force = false) => {
  const p = place(); if (!p || (asking() && !force) || (!force && model && Date.now() - model.got < 10 * MIN)) return;
  const mine = ++turn; busy = true; began = Date.now(); failed = ''; if (blank(p)) draw(); else bar();
  try { const m = await load(p, quick => { if (mine === turn && blank(p)) { model = quick; keep(p.id, quick); draw(); } }); if (mine !== turn) return; model = m; keep(p.id, m); failed = ''; tries = 0; }
  catch (e) { if (mine !== turn) return; failed = navigator.onLine === false ? 'Offline.' : /limit/i.test(e.message) ? 'The weather service is busy.' : 'No answer from the weather service.'; console.warn('weather', e); }
  finally { if (mine === turn) { busy = false; draw(); if (failed && blank(p) && tries < 4) setTimeout(() => { if (mine === turn && !document.hidden) refresh(); }, 4000 * 2 ** tries++); } }
};
// Alerts are looked up far more often than the forecast, and do not wait for it.
const watch = async () => {
  const p = place(); if (!p || !model || document.hidden || Date.now() - (model.alertsAt || 0) < 2 * MIN) return;
  try { model.alerts = await alertsFor(p); model.alertsAt = Date.now(); } catch { if (Date.now() - (model.alertsAt || 0) > 10 * MIN) model.alerts = null; }
  keep(p.id, model); const v = view(model, p); if (v) { alerts(v); back.measure(); }
};
const pick = id => { S.sel = id; save(); document.documentElement.classList.remove('first'); model = cached(id); failed = ''; go('today'); draw(); refresh(true); };

const find = async (asked = true) => {
  const say = text => { const box = $('#where'); if (box) box.textContent = text; };
  if (asked) say('Finding you');
  try {
    const at = await locate(), old = S.here, near = old && Math.abs(old.lat - at.lat) < 0.02 && Math.abs(old.lon - at.lon) < 0.02;
    const name = near ? old : await nameOf(at).catch(() => ({ name: 'My location', region: '', cc: '' }));
    S.here = { id: 'here', name: name.name, region: name.region, cc: name.cc, lat: at.lat, lon: at.lon, at: Date.now() };
    if (asked) pick('here'); else { save(); if (!near && place().id === 'here') { model = null; refresh(true); } }
  } catch (e) { if (asked) say(e.code === 1 ? 'Location is off for this page. Allow it in Settings, or search for a city.' : 'Could not find you. Search for a city instead.'); }
};
// Moves with the person, but never asks for the location by itself: only where it is allowed already.
const follow = async () => { if (!S.here || Date.now() - S.here.at < 15 * MIN) return; const state = await navigator.permissions?.query({ name: 'geolocation' }).then(x => x.state).catch(() => ''); if (state === 'granted') find(false); };

// The screens are #/today and so on, not #today: the browser would scroll to the part of the page by that name.
const wanted = () => location.hash.replace(/^#\/?/, '');
const go = id => { if (wanted() !== id) location.hash = '/' + id; else route(); };
const route = () => {
  const was = TABS.findIndex(([id]) => id === tab), first = !document.documentElement.dataset.tab;
  tab = TABS.some(([id]) => id === wanted()) ? wanted() : 'today'; glide.show(tab); document.documentElement.dataset.tab = tab; bar();
  for (const [id] of TABS) $('#' + id).hidden = id !== tab;
  if (!first) glide.enter($('#' + tab), Math.sign(TABS.findIndex(([id]) => id === tab) - was));
  scrollTo(0, 0); if (tab === 'places') places.render(); if (tab === 'year') year.show(busy); if (tab === 'radar') { draw(); back.pause(); } else { radar.pause(); back.play(); } back.measure();
};

addEventListener('hashchange', route);
addEventListener('click', e => {
  if (e.target.closest('#today') && !e.target.closest('[data-add]') && model) today.clicks(e);
  const b = e.target.closest('button, a'); if (!b) { if (e.target.id === 'sheet') close(); return; } const d = b.dataset;
  if ('close' in d) close();
  if (d.go) go(d.go);
  if ('refresh' in d && !asking()) { refresh(true); places.refresh(); }   // a second tap must not start the wait over
  if ('retry' in d) { $('#radar').innerHTML = ''; draw(); }
  if ('locate' in d) find();
  if ('hint' in d) { S.hint = false; save(); hint(); }
  if (d.alert) details(model.alerts.filter(a => a.until > Date.now()), model.tz);
  if (b.closest('#year')) year.clicks(e);
  if (b.closest('#places') || d.add) places.clicks(e, { pick, redraw: draw });
});
addEventListener('keydown', e => { if (model) { today.keys(e); year.keys(e); } });
addEventListener('scroll', () => document.documentElement.classList.toggle('down', scrollY > 170), { passive: true });
addEventListener('input', e => { if (e.target.id === 'city') places.typed(); });
addEventListener('change', e => { if (e.target.closest('#places')) places.changes(e, draw); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { follow(); refresh(); watch(); if (model && Date.now() - model.got < 10 * MIN) draw(); } else radar.pause(); });
addEventListener('online', () => refresh(true));
setInterval(() => { if (!document.hidden) { refresh(); watch(); } }, MIN);
let width = innerWidth; addEventListener('resize', () => { if (Math.abs(innerWidth - width) > 40) { width = innerWidth; draw(); } });

dye(COLORS); glide.start($('nav'), TABS, go, on => { if (on) back.pause(); else if (tab !== 'radar') back.play(); }); year.wire($('#year')); back.start(); S.sel ??= place()?.id ?? null; model = S.sel ? cached(S.sel) : null;
busy = !!place() && !model; route(); draw(); busy = false; refresh(!model); watch(); follow();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
export { $$ };
