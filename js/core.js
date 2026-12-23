// Small helpers, what the app remembers, and how it writes times and units.

export const HOUR = 3600e3, DAY = 24 * HOUR;
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const clamp = (x, low, high) => Math.min(Math.max(x, low), high);
export const mix = (a, b, k) => a + (b - a) * k;
export const lower = s => (/^(T-shirt|UV|AQI)/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
// Everything that comes from the network goes through this before it joins HTML.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// WHAT THE APP REMEMBERS, on this device only.
const KEY = 'weather.1';
const FIRST = {
  here: null,            // where the person was last: {id: 'here', name, region, cc, lat, lon, at}
  places: [],            // saved cities: {id, name, region, cc, lat, lon}
  sel: null,             // the id of the one on screen
  metric: null,          // true: °C and km/h. null: as the phone's region says
  // Work clothes (polo, chinos, dress shoes) on these weekdays (0 is Sunday), from this date on.
  work: { on: true, days: [1, 2, 3, 4], from: '2027-01-04' },
  bias: 0,               // how many degrees F to dress warmer (below 0) or cooler
  undo: null,
  hint: true,            // show how to add the app to the Home Screen
};
const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
export const S = { ...FIRST, ...read(KEY, {}) };
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode, or full: the app works without it */ } };
export const cached = id => read(`${KEY}.fc.${id}`, null);
export const keep = (id, model) => { try { localStorage.setItem(`${KEY}.fc.${id}`, JSON.stringify(model)); } catch { /* see save() */ } };
export const drop = id => { try { for (const x of ['', 'past.']) localStorage.removeItem(`${KEY}.fc.${x}${id}`); } catch { /* see save() */ } };
export const place = () => (S.sel === 'here' ? S.here : S.places.find(p => p.id === S.sel)) ?? S.here ?? S.places[0] ?? null;

// TIMES, always by the clock of the place on screen.
const LANG = /^en/i.test(navigator.language || '') ? navigator.language : 'en-US';
const FORMATS = new Map();
const format = (options, tz, lang = LANG) => {
  const key = lang + tz + JSON.stringify(options);
  if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(lang, { ...options, timeZone: tz }));
  return FORMATS.get(key);
};
const H12 = new Intl.DateTimeFormat(LANG, { hour: 'numeric' }).resolvedOptions().hour12 ?? true;
const plain = s => s.replace(/\u202f/g, '\u00a0');
export const clock = (at, tz) => plain(format(H12 ? { hour: 'numeric', minute: '2-digit', hour12: true } : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, tz).format(at));
export const hourText = (at, tz) => (H12 ? plain(format({ hour: 'numeric', hour12: true }, tz).format(at)) : clock(at, tz));
// The same in a sentence: 12 AM is midnight, 12 PM is noon.
export const said = (at, tz, how = hourText) => ({ '00:00': 'midnight', '12:00': 'noon' })[format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, tz, 'en-US').format(at)] ?? how(at, tz);
export const weekday = (at, tz, style = 'short') => format({ weekday: style }, tz).format(at);
export const dateText = (at, tz) => format({ month: 'short', day: 'numeric' }, tz).format(at);
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const local = (at, tz) => {   // {h: 0 to 23, key: '2026-12-22', wd: 0 to 6}
  const p = {};
  for (const x of format({ hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', weekday: 'short' }, tz, 'en-US').formatToParts(at)) p[x.type] = x.value;
  return { h: +p.hour, key: `${p.year}-${p.month}-${p.day}`, wd: WEEK.indexOf(p.weekday) };
};
export const span = ms => { const m = Math.round(ms / 6e4), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };

// UNITS. The model holds °F, mph, mm, km, hPa. These turn a value into what the person reads.
const AMERICAN = /^(US|LR|MM)$/i, REGION = /-([a-z]{2})\b/i.exec(navigator.language || '')?.[1];
export const metric = () => S.metric ?? !AMERICAN.test(REGION ?? S.here?.cc ?? 'US');
const round = (x, digits = 0) => { const k = 10 ** digits, r = Math.round(x * k) / k; return Object.is(r, -0) ? 0 : r; };
export const degNumber = f => round(metric() ? (f - 32) / 1.8 : f);
export const deg = f => (f == null ? '–' : degNumber(f) + '°');
export const degGap = f => Math.abs(round(metric() ? f / 1.8 : f)) + '°';
export const wind = mph => (mph == null ? '–' : round(metric() ? mph * 1.609 : mph));
export const windUnit = () => (metric() ? 'km/h' : 'mph');
export const rainText = mm => (mm == null ? '–' : metric() ? round(mm, mm < 10 ? 1 : 0) + ' mm' : (mm > 0 && mm < 0.254 ? '<0.01' : round(mm / 25.4, 2)) + ' in');
export const snowText = cm => (metric() ? round(cm, 1) + ' cm' : round(cm / 2.54, 1) + ' in');
export const farText = km => (km == null ? '–' : metric() ? round(km, km < 10 ? 1 : 0) + ' km' : round(km / 1.609, km < 16 ? 1 : 0) + ' mi');
export const pressText = hPa => (metric() ? round(hPa) + ' hPa' : (hPa * 0.02953).toFixed(2) + ' inHg');
export const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
export const from = dir => COMPASS[Math.round(((dir % 360) + 360) / 22.5) % 16];
