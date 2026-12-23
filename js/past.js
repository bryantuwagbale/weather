// THE PAST: each day of the last years near a place, with what is usual on that date and its records.
//   US       NOAA's Regional Climate Centers (ACIS): measured at the nearest good station. Usual means 1991 to 2020.
//   abroad   Open-Meteo's archive: worked out from the measurements around. No usual and no records there.
import { DAY, HOUR, cached, keep, local } from './core.js';
import { get, inUS } from './api.js';

// A date by its place in a leap year, so that it is the same number in every year: 0 is Jan 1, 59 is Feb 29, 365 is Dec 31.
export const MONTHS = [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335, 366];
export const spot = key => MONTHS[+key.slice(5, 7) - 1] + +key.slice(8, 10) - 1;
export const keyOf = (year, i) => { const m = MONTHS.findLastIndex(s => s <= i); return `${year}-${String(m + 1).padStart(2, '0')}-${String(i - MONTHS[m] + 1).padStart(2, '0')}`; };
export const leap = y => new Date(Date.UTC(y, 1, 29)).getUTCMonth() === 1;
const blank = () => ({ hi: Array(366).fill(null), lo: Array(366).fill(null), rain: Array(366).fill(null), snow: Array(366).fill(null) });
const ago = (key, days) => new Date(Date.parse(key) - days * DAY).toISOString().slice(0, 10);

// T is a trace: too little to measure. M is missing.
const num = s => (s === 'T' ? 0 : Number.isFinite(parseFloat(s)) ? parseFloat(s) : null), inch = (s, k) => { const x = num(s); return x == null ? null : +(x * k).toFixed(2); };
const ask = (call, o) => get(`https://data.rcc-acis.org/${call}?` + new URLSearchParams({ params: JSON.stringify(o) }), 20000);
const RAD = Math.PI / 180, far = (p, [lon, lat]) => 12742 * Math.asin(Math.sqrt(Math.sin(((lat - p.lat) * RAD) / 2) ** 2 + Math.cos(p.lat * RAD) * Math.cos(lat * RAD) * Math.sin(((lon - p.lon) * RAD) / 2) ** 2));
const WORDS = { AP: 'Airport', INTL: 'International', MEM: 'Memorial', MUNI: 'Municipal', RGNL: 'Regional', CO: 'County', FLD: 'Field', ST: 'St.', MT: 'Mt.', FT: 'Fort' };
export const nice = name => name.split(/\s+/).map(w => WORDS[w] ?? (/^(NY|AFB|ANGB|NAS|AAF|JFK|NWS\w*|WFO|[NSEW]{2,3})$/.test(w) ? w : w[0] + w.slice(1).toLowerCase())).join(' ');

// The nearest station, but one with few years, or whose day ends in the morning (not at an airport), has to be a lot nearer.
const stations = async (p, today) => {
  for (const half of [0.5, 1.4]) {
    const wide = half / Math.max(0.2, Math.cos(p.lat * RAD)), box = [p.lon - wide, p.lat - half, p.lon + wide, p.lat + half].map(x => x.toFixed(2)).join();
    const list = (await ask('StnMeta', { bbox: box, meta: 'name,ll,sids,valid_daterange', elems: 'maxt', sdate: ago(today, 12), edate: today })).meta
      .filter(m => m.valid_daterange[0]?.[1] >= ago(today, 5)).map(m => { const away = far(p, m.ll), since = +m.valid_daterange[0][0].slice(0, 4); return { sid: m.sids.find(s => / 6$/.test(s)) ?? m.sids[0], name: nice(m.name), away: Math.round(away), since, cost: away + (m.sids.some(s => / 5$/.test(s)) ? 0 : 40) + (+today.slice(0, 4) - since < 30 ? 30 : 0) }; }).sort((a, b) => a.cost - b.cost);
    if (list.length) return list.slice(0, 3);
  }
  throw new Error('no station near');
};
const best = (name, reduce) => ({ name, interval: 'dly', duration: 'dly', smry: { reduce, add: 'date' }, smry_only: 1, groupby: 'year' });
const measured = async (p, from, today) => {
  for (const s of await stations(p, today)) {
    const [days, tops] = await Promise.all([ask('StnData', { sid: s.sid, sdate: from + '-01-01', edate: today.slice(0, 4) + '-12-31', meta: 'name', elems: [{ name: 'maxt' }, { name: 'mint' }, { name: 'pcpn' }, { name: 'snow' }, { name: 'maxt', normal: '1' }, { name: 'mint', normal: '1' }] }), ask('StnData', { sid: s.sid, sdate: 'por', edate: 'por', meta: 'name', elems: [best('maxt', 'max'), best('mint', 'min')] })]);
    const years = {}, usual = { hi: Array(366).fill(null), lo: Array(366).fill(null) }, before = days.data.filter(r => r[0] < today);
    if (before.filter(r => num(r[1]) != null && num(r[2]) != null).length < before.length * 0.85) continue;   // too many gaps
    for (const [key, hi, lo, rain, snow, uhi, ulo] of days.data) { const y = (years[key.slice(0, 4)] ??= blank()), i = spot(key); y.hi[i] = num(hi); y.lo[i] = num(lo); y.rain[i] = inch(rain, 25.4); y.snow[i] = inch(snow, 2.54); usual.hi[i] ??= num(uhi); usual.lo[i] ??= num(ulo); }
    for (const k of ['hi', 'lo']) usual[k][59] ??= usual[k][58];
    const tidy = list => { const out = Array(366).fill(null); for (const [x, date] of list) if (num(x) != null && /^\d{4}-/.test(date)) out[spot(date)] = [num(x), +date.slice(0, 4)]; return out; }, records = { hi: tidy(tops.smry[0]), lo: tidy(tops.smry[1]) };
    return { station: s.name, away: s.away, years, usual: usual.hi.some(x => x == null) || usual.lo.some(x => x == null) ? null : usual, records: records.hi.some(x => !x) || records.lo.some(x => !x) ? null : records };
  }
  throw new Error('no station without gaps');
};
const archive = async (p, from, today) => {
  const d = (await get('https://archive-api.open-meteo.com/v1/archive?' + new URLSearchParams({ latitude: p.lat.toFixed(2), longitude: p.lon.toFixed(2), start_date: from + '-01-01', end_date: ago(today, 1), daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,snowfall_sum', temperature_unit: 'fahrenheit', timezone: 'auto' }), 20000)).daily, years = {};
  d.time.forEach((key, n) => { const y = (years[key.slice(0, 4)] ??= blank()), i = spot(key); y.hi[i] = d.temperature_2m_max[n]; y.lo[i] = d.temperature_2m_min[n]; y.rain[i] = d.precipitation_sum[n]; y.snow[i] = d.snowfall_sum[n]; });
  return { station: '', away: 0, years, usual: null, records: null };
};

// Kept on the device. New once a day, and every 6 hours until yesterday is in.
export const savedPast = p => { const a = cached('past.' + p.id); return a && far(p, [a.lon, a.lat]) < 12 ? a : null; };
const waiting = new Map();
export const pastOf = async (p, tz) => {
  const today = local(Date.now(), tz).key, old = savedPast(p), y = +today.slice(0, 4);
  if (old && (old.today === today || Date.now() - old.got < 6 * HOUR) && (Date.now() - old.got < 6 * HOUR || old.years[y]?.hi[spot(ago(today, 1))] != null)) return old;
  if (!waiting.has(p.id)) waiting.set(p.id, (async () => {
    const from = spot(today) < 60 ? y - 2 : y - 1, a = await (inUS(p) ? measured(p, from, today).catch(e => { console.warn('station', e); return archive(p, from, today); }) : archive(p, from, today));
    const mine = { ...a, today, got: Date.now(), lat: p.lat, lon: p.lon }; keep('past.' + p.id, mine); return mine;
  })().finally(() => waiting.delete(p.id)));
  return waiting.get(p.id);
};
