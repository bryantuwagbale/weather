// Where the weather comes from. None of these needs a key or an account.
//   Open-Meteo             forecast, air quality, city search
//   National Weather Service   alerts, and the forecast when Open-Meteo is down (US)
//   BigDataCloud           the name of the city for a location
import { COMPASS, DAY, HOUR, local } from './core.js';
import { codeOf, skyOf, sunTimes } from './sky.js';

export const get = async (url, ms = 12000) => {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const reply = await fetch(url, { signal: stop.signal }), data = await reply.json().catch(() => null);
    if (!reply.ok || !data || data.error) throw new Error(data?.reason || data?.detail || `HTTP ${reply.status}`);
    return data;
  } finally { clearTimeout(timer); }
};
const at2 = p => ({ latitude: p.lat.toFixed(2), longitude: p.lon.toFixed(2) });   // about 1 km: enough for weather
const tidy = (x, digits = 1) => (Number.isFinite(x) ? +x.toFixed(digits) : null);

// FORECAST. The model: {src, tz, now, hours, days, soon}. °F, mph, mm, cm of snow, km, hPa.
// An hour stands for the 60 minutes that begin at its time.
const HOURLY = 'temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,precipitation_probability,precipitation,snowfall,weather_code,cloud_cover,visibility,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day';
const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,snowfall_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant';
const CURRENT = 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';

const openMeteo = async p => {
  const d = await get('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ ...at2(p), current: CURRENT, minutely_15: 'precipitation', forecast_minutely_15: 14, hourly: HOURLY, daily: DAILY, past_days: 1, forecast_days: 10, timezone: 'auto', timeformat: 'unixtime', temperature_unit: 'fahrenheit', wind_speed_unit: 'mph' }), 25000);
  const tz = d.timezone, H = d.hourly, D = d.daily, C = d.current;
  // Open-Meteo stamps sums, chances, gusts and UV with the END of their hour, so those come from the next one. So does the code of an hour in which something falls: it is made from that sum.
  const hours = H.time.map((s, i) => {
    const at = s * 1000, after = name => H[name]?.[i + 1] ?? null, code = H.weather_code[i], next = after('weather_code') ?? code;
    return { at, ...local(at, tz), t: H.temperature_2m[i], feels: H.apparent_temperature[i], rh: H.relative_humidity_2m[i], dew: H.dew_point_2m[i], code: skyOf(code).falls || skyOf(next).falls ? next : code, cloud: H.cloud_cover[i], press: H.pressure_msl[i], wind: H.wind_speed_10m[i], dir: H.wind_direction_10m[i], day: H.is_day[i],
      vis: H.visibility?.[i] == null ? null : tidy(H.visibility[i] / 1000), pop: after('precipitation_probability'), rain: after('precipitation'), snow: after('snowfall'), gust: after('wind_gusts_10m'), uv: after('uv_index') };
  }).filter(h => h.t != null);
  const days = D.time.map((s, i) => ({ at: s * 1000, ...local(s * 1000 + 12 * HOUR, tz), code: D.weather_code[i], hi: D.temperature_2m_max[i], lo: D.temperature_2m_min[i], rise: D.sunrise[i] * 1000, set: D.sunset[i] * 1000, uv: D.uv_index_max[i], rain: D.precipitation_sum[i], snow: D.snowfall_sum[i], pop: D.precipitation_probability_max[i], wind: D.wind_speed_10m_max[i], gust: D.wind_gusts_10m_max[i], dir: D.wind_direction_10m_dominant[i] })).filter(x => x.hi != null);
  const now = { at: C.time * 1000, t: C.temperature_2m, feels: C.apparent_temperature, rh: C.relative_humidity_2m, code: C.weather_code, day: C.is_day, rain: C.precipitation ?? 0, cloud: C.cloud_cover, press: C.pressure_msl, wind: C.wind_speed_10m, dir: C.wind_direction_10m, gust: C.wind_gusts_10m };
  const soon = (d.minutely_15?.time ?? []).map((s, i) => ({ to: s * 1000, mm: d.minutely_15.precipitation[i] ?? 0 }));   // the rain of the 15 minutes that end at `to`
  return { src: 'Open-Meteo', tz, now, hours, days, soon };
};

// The second source. It has no rain amounts, UV, pressure or visibility: the app leaves those out.
const feelsLike = (t, rh, mph) => {
  if (t >= 80 && rh != null) { const h = 0.5 * (t + 61 + (t - 68) * 1.2 + rh * 0.094); return h < 80 ? h : -42.379 + 2.04901523 * t + 10.14333127 * rh - 0.22475541 * t * rh - 6.83783e-3 * t * t - 5.481717e-2 * rh * rh + 1.22874e-3 * t * t * rh + 8.5282e-4 * t * rh * rh - 1.99e-6 * t * t * rh * rh; }
  return t <= 50 && mph >= 3 ? 35.74 + 0.6215 * t - 35.75 * mph ** 0.16 + 0.4275 * t * mph ** 0.16 : t;
};
const weatherService = async p => {
  const point = (await get(`https://api.weather.gov/points/${p.lat.toFixed(4)},${p.lon.toFixed(4)}`)).properties, tz = point.timeZone;
  const list = (await get(point.forecastHourly.replace(/^http:/, 'https:'))).properties.periods;
  const hours = list.map(x => {
    const at = Date.parse(x.startTime), t = x.temperatureUnit === 'C' ? x.temperature * 1.8 + 32 : x.temperature, rh = x.relativeHumidity?.value ?? null, mph = +(/(\d+)\s*mph/.exec(x.windSpeed ?? '')?.[1] ?? 0), dew = x.dewpoint?.value;
    return { at, ...local(at, tz), t, feels: tidy(feelsLike(t, rh, mph)), rh, dew: dew == null ? null : tidy(dew * 1.8 + 32), code: codeOf(x.shortForecast), cloud: null, press: null, wind: mph, dir: Math.max(0, COMPASS.indexOf(x.windDirection)) * 22.5, day: x.isDaytime ? 1 : 0, vis: null, pop: x.probabilityOfPrecipitation?.value ?? 0, rain: null, snow: null, gust: null, uv: null };
  }).filter(h => h.at > Date.now() - HOUR);
  if (!hours.length) throw new Error('no hours in the forecast');
  const keys = [...new Set(hours.map(h => h.key))].slice(0, 8);
  const days = keys.map(key => {
    const all = hours.filter(h => h.key === key), light = all.filter(h => h.h >= 7 && h.h < 21), noon = all[0].at + (12 - all[0].h) * HOUR, sun = sunTimes(p.lat, p.lon, noon), use = light.length ? light : all;
    return { at: noon - 12 * HOUR, key, wd: all[0].wd, h: 12, code: use.reduce((a, b) => ((b.pop ?? 0) > (a.pop ?? 0) ? b : a)).code, hi: Math.max(...all.map(h => h.t)), lo: Math.min(...all.map(h => h.t)), rise: sun.rise, set: sun.set, uv: null, rain: null, snow: null, pop: Math.max(...all.map(h => h.pop)), wind: Math.max(...all.map(h => h.wind)), gust: null, dir: use[0].dir };
  });
  const h = hours[0];
  return { src: 'National Weather Service', tz, now: { ...h, code: h.pop < 50 && skyOf(h.code).falls ? 3 : h.code, at: Date.now(), rain: 0 }, hours, days, soon: [] };   // it has no "now": a small chance of rain is not rain
};

const AIR = { us_aqi_pm2_5: 'fine particles', us_aqi_pm10: 'dust and coarse particles', us_aqi_ozone: 'ozone', us_aqi_nitrogen_dioxide: 'nitrogen dioxide', us_aqi_sulphur_dioxide: 'sulfur dioxide', us_aqi_carbon_monoxide: 'carbon monoxide' };
const air = async p => {
  const c = (await get('https://air-quality-api.open-meteo.com/v1/air-quality?' + new URLSearchParams({ ...at2(p), current: ['us_aqi', ...Object.keys(AIR)].join(), timezone: 'auto', timeformat: 'unixtime' }))).current;
  if (c?.us_aqi == null) return null;
  const main = Object.keys(AIR).reduce((a, b) => ((c[b] ?? -1) > (c[a] ?? -1) ? b : a));
  return { aqi: Math.round(c.us_aqi), main: AIR[main] };
};

// ALERTS. 'na': this place has none here, since the National Weather Service covers the US only.
const US = new Set(['US', 'PR', 'VI', 'GU', 'AS', 'MP', 'UM']);
export const lower48 = p => p.lat > 24.3 && p.lat < 49.6 && p.lon > -125.2 && p.lon < -66.5;
export const inUS = p => (p.cc ? US.has(p.cc) : lower48(p) || (p.lat > 51 && p.lon < -129) || (p.lat > 18 && p.lat < 23 && p.lon < -154 && p.lon > -161) || (p.lat > 17.5 && p.lat < 18.7 && p.lon > -67.5 && p.lon < -64.4));
const LIFE = /Emergency|Tornado Warning|Severe Thunderstorm Warning|Flash Flood Warning|Extreme Wind Warning|Hurricane Warning|Storm Surge Warning|Tsunami Warning|Snow Squall Warning/;
export const levelOf = event => (LIFE.test(event) ? 3 : /Warning|Watch/.test(event) ? 2 : 1);
export const toAlert = f => {
  const x = f.properties;
  return { id: x.id ?? f.id, event: x.event, level: levelOf(x.event), from: Date.parse(x.onset ?? x.effective), until: Date.parse(x.ends ?? x.expires), sent: Date.parse(x.sent), text: x.description ?? '', todo: x.instruction ?? '', area: x.areaDesc ?? '', who: x.senderName ?? 'National Weather Service', live: x.status === 'Actual' && x.messageType !== 'Cancel' };
};
const inOrder = list => list.filter(a => a.live && a.until > Date.now()).sort((a, b) => b.level - a.level || a.from - b.from);
export const alertsFor = async p => (inUS(p) ? inOrder((await get(`https://api.weather.gov/alerts/active?point=${p.lat.toFixed(4)},${p.lon.toFixed(4)}`)).features.map(toAlert)) : 'na');
// The outlines of all short-fuse warnings, for the map.
export const warningShapes = async () => {
  const d = await get('https://api.weather.gov/alerts/active?event=' + encodeURIComponent('Tornado Warning,Severe Thunderstorm Warning,Flash Flood Warning,Special Marine Warning,Snow Squall Warning'), 20000);
  return d.features.filter(f => f.geometry && toAlert(f).live);
};

// Open-Meteo is free, and slow at times. In the US the weather service fills in: early() gets its forecast after 4 seconds, and it is the answer if none comes.
export const load = async (p, early = () => {}) => {
  const particles = air(p).catch(() => null), alerts = alertsFor(p).then(list => [list, Date.now()], () => [null, 0]);   // null: could not be checked
  const whole = async (m, waits) => { const [list, at] = await alerts; return { ...m, got: Date.now(), air: waits ? await particles : null, alerts: list, alertsAt: at }; };
  let spare = null, done = false; const ask = () => (spare ??= weatherService(p)), timer = inUS(p) && setTimeout(() => ask().then(m => whole(m, false)).then(m => { if (!done) early(m); }, () => {}), 4000);
  try { return await whole(await openMeteo(p), true); } catch (e) { if (!inUS(p)) throw e; return await whole(await ask(), true); } finally { done = true; clearTimeout(timer); }
};

// PLACES
export const search = async text => ((await get('https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name: text, count: 8, language: 'en', format: 'json' }))).results ?? [])
  .map(r => ({ id: 'g' + r.id, name: r.name, region: [r.admin1, r.country_code === 'US' ? null : r.country].filter(x => x && x !== r.name).join(', '), cc: r.country_code, lat: r.latitude, lon: r.longitude }));
export const nameOf = async p => {
  const r = await get('https://api.bigdatacloud.net/data/reverse-geocode-client?' + new URLSearchParams({ ...at2(p), localityLanguage: 'en' }), 8000);
  return { name: r.city || r.locality || r.principalSubdivision || 'My location', region: r.principalSubdivision ?? '', cc: r.countryCode ?? '' };
};
// Saved cities, all in 1 call: how warm it is there and what the sky does.
export const glance = async list => {
  if (!list.length) return [];
  const d = await get('https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: list.map(p => p.lat.toFixed(2)).join(), longitude: list.map(p => p.lon.toFixed(2)).join(), current: 'temperature_2m,weather_code,is_day', daily: 'temperature_2m_max,temperature_2m_min', forecast_days: 1, timezone: 'auto', timeformat: 'unixtime', temperature_unit: 'fahrenheit' }));
  return [d].flat().map((x, i) => ({ id: list[i].id, t: x.current.temperature_2m, code: x.current.weather_code, day: x.current.is_day, hi: x.daily.temperature_2m_max[0], lo: x.daily.temperature_2m_min[0], tz: x.timezone }));
};
export const locate = () => new Promise((yes, no) => {
  if (!navigator.geolocation) return no(new Error('This browser has no location'));
  navigator.geolocation.getCurrentPosition(x => yes({ lat: x.coords.latitude, lon: x.coords.longitude }), no, { maximumAge: 10 * 6e4, timeout: 15000 });
});
export { DAY };
