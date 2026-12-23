// The sky: what a weather code means, its small picture, its colors, and where the sun and the moon are.
import { DAY, HOUR, clamp } from './core.js';

// WEATHER CODES of the WMO, up to `to`. falls: what comes down.
const KINDS = [
  { to: 0, kind: 'clear', words: ['Sunny', 'Clear'] }, { to: 1, kind: 'partly', words: ['Mostly sunny', 'Mostly clear'] }, { to: 2, kind: 'partly', words: ['Partly cloudy'] }, { to: 3, kind: 'cloud', words: ['Cloudy'] }, { to: 48, kind: 'fog', words: ['Foggy'] },
  { to: 55, kind: 'drizzle', words: ['Drizzle'], falls: 'Rain' }, { to: 57, kind: 'drizzle', words: ['Icy drizzle'], falls: 'Icy rain' }, { to: 65, kind: 'rain', words: ['Rain'], falls: 'Rain' }, { to: 67, kind: 'rain', words: ['Icy rain'], falls: 'Icy rain' },
  { to: 77, kind: 'snow', words: ['Snow'], falls: 'Snow' }, { to: 82, kind: 'rain', words: ['Showers'], falls: 'Rain' }, { to: 86, kind: 'snow', words: ['Snow showers'], falls: 'Snow' }, { to: 99, kind: 'storm', words: ['Thunderstorm'], falls: 'Storms' },
];
export const CLOUDY = KINDS[3], RAINY = KINDS[7];
export const skyOf = code => KINDS.find(s => code <= s.to) ?? CLOUDY;
// An hour counts as wet from a chance of 50% on. The pictures, the words and the umbrella all go by this.
export const isWet = h => (h.pop == null ? !!skyOf(h.code).falls : h.pop >= 50);
export const skyAt = h => { const s = skyOf(h.code); return h.pop == null ? s : h.pop >= 50 ? (s.falls ? s : RAINY) : s.falls ? CLOUDY : s; };
export const wordOf = (s, day = true) => s.words[day ? 0 : 1] ?? s.words[0];
// The National Weather Service writes its sky in words.
export const codeOf = (text = '') => [[/thunder|t-?storm/i, 95], [/freezing rain|sleet|ice/i, 66], [/snow|flurr|wintry/i, 73], [/drizzle/i, 53], [/shower/i, 80], [/rain/i, 63], [/fog|haze|smoke|mist/i, 45], [/mostly (sunny|clear)/i, 1], [/partly/i, 2], [/cloud|overcast/i, 3], [/sunny|clear/i, 0]].find(([test]) => test.test(text))?.[1] ?? 2;

// SMALL PICTURES on a grid of 24 x 24.
const CLOUD = 'M7.2 18.5a4.2 4.2 0 0 1-.5-8.37 5.6 5.6 0 0 1 10.9-.9 4.65 4.65 0 0 1-.4 9.27Z', MOON = 'M20.2 14.6A8.6 8.6 0 1 1 9.4 3.8a7 7 0 0 0 10.8 10.8Z', BOLT = 'M12.9 12.6 9 17.6h2.7l-1.1 4.6 4.5-5.9h-2.8l1.7-3.7Z';
const rays = (x, y, near, far) => Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, p = r => (x + r * Math.cos(a)).toFixed(2) + ' ' + (y + r * Math.sin(a)).toFixed(2); return `M${p(near)}L${p(far)}`; }).join('');
const sunAt = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--sun)"/><path d="${rays(x, y, r * 1.5, r * 2.02)}" stroke="var(--sun)" stroke-width="1.5" stroke-linecap="round"/>`;
const cloud = (move = '', fill = '#fff') => `<path d="${CLOUD}" fill="${fill}" ${move && `transform="${move}"`}/>`;
const lines = (d, color, width = 1.7) => `<path d="${d}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" fill="none"/>`;
const UP = 'translate(0 -3.6)', MARKS = {
  drizzle: lines('M8.4 17.6l-.4 1.5M12.2 19.6l-.4 1.5M16 17.6l-.4 1.5', 'var(--rain)'), rain: lines('M8.8 17.2l-1.5 4.4M12.7 17.2l-1.5 4.4M16.6 17.2l-1.5 4.4', 'var(--rain)'),
  snow: lines('M8 17.8h0M12 17.8h0M16 17.8h0M10 21h0M14 21h0', '#fff', 2.5), fog: lines('M5 18h12M7.5 21.2h11', '#fff'), storm: `<path d="${BOLT}" fill="var(--sun)"/>` + lines('M7.8 17.2l-1.2 3.6M17.4 17.2l-1.2 3.6', 'var(--rain)'),
};
export const glyph = (sky, day = true, size = 28, label = true) => {
  const k = sky.kind, body = k === 'clear' ? (day ? sunAt(12, 12, 4.7) : `<path d="${MOON}" fill="var(--moon)"/>`)
    : k === 'partly' ? (day ? sunAt(15.8, 8.4, 3.7) : `<path d="${MOON}" fill="var(--moon)" transform="translate(9.6 .6) scale(.62)"/>`) + cloud('translate(-1.6 3.4) scale(.92)')
    : k === 'cloud' ? cloud('translate(5.6 -1.4) scale(.78)', '#ffffff80') + cloud('translate(-.6 1)') : cloud(UP) + MARKS[k];
  return `<svg class="g" viewBox="0 0 24 24" width="${size}" height="${size}" ${label ? `role="img" aria-label="${wordOf(sky, day)}"` : 'aria-hidden="true"'}>${body}</svg>`;
};

// COLORS of the sky: [high up, near the horizon, the ground under it], by day, at dusk and at night. White words must read on the first and the last.
const COLORS = {
  clear: ['#1557b0 #4f9be8 #0f489a', '#2b2a66 #e07b5c #2a2658', '#081028 #1d2f63 #0a1330'],
  partly: ['#24609f #6fa9dc #1c508e', '#2f3060 #c97e6c #2b2b56', '#0b1430 #243760 #0d1735'],
  cloud: ['#3a526b #7c95ad #314659', '#353a55 #8d7b86 #2d324b', '#10182a #2b394f #121b2e'],
  fog: ['#54646f #93a3ad #465560', '#43475a #8b8490 #393d4f', '#1a222c #3b4752 #1b232d'],
  drizzle: ['#2f4459 #64798e #283a4d', '#292f48 #625f78 #232940', '#0d1524 #25354c #0f1828'],
  rain: ['#2a3d51 #5a7287 #243548', '#262c44 #5c5a72 #20263c', '#0c1422 #223248 #0e1726'],
  storm: ['#232a44 #545c7e #1d233a', '#1f2039 #514d6e #1b1c33', '#0c0d1e #272a4a #0f1023'],
  snow: ['#4a6280 #9fb6cc #3d546f', '#3d4566 #8f8ca8 #353d5b', '#131c33 #34486a #15203a'],
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const TABLE = Object.fromEntries(Object.entries(COLORS).map(([kind, rows]) => [kind, rows.map(row => row.split(' ').map(rgb))]));
const blend = (a, b, k) => a.map((color, i) => color.map((x, j) => Math.round(x + (b[i][j] - x) * k)));
// up: degrees of the sun over the horizon.
export const colors = (kind, up) => {
  const [day, dusk, night] = TABLE[kind], c = up >= 8 ? day : up >= 0 ? blend(dusk, day, up / 8) : up >= -9 ? blend(night, dusk, (up + 9) / 9) : night;
  return { top: `rgb(${c[0]})`, low: `rgb(${c[1]})`, ground: `rgb(${c[2]})`, raw: c };
};

// SUN AND MOON, by the short formulas of the Astronomical Almanac. The sun is right to a minute or two, the moon to about an hour.
const RAD = Math.PI / 180, turn = x => ((x % 360) + 360) % 360, since2000 = at => at / DAY + 2440587.5 - 2451545;
const sunLong = d => { const g = (357.528 + 0.9856003 * d) * RAD; return 280.46 + 0.9856474 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g); };
export const sunUp = (lat, lon, at) => {
  const d = since2000(at), long = sunLong(d) * RAD, tilt = (23.439 - 4e-7 * d) * RAD, ra = Math.atan2(Math.cos(tilt) * Math.sin(long), Math.cos(long)), dec = Math.asin(Math.sin(tilt) * Math.sin(long)), hour = (280.46061837 + 360.98564736629 * d + lon) * RAD - ra;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(dec) + Math.cos(lat * RAD) * Math.cos(dec) * Math.cos(hour)) / RAD;
};
export const sunTimes = (lat, lon, noon) => {
  let top = noon; for (let t = noon - 4 * HOUR; t <= noon + 4 * HOUR; t += HOUR / 6) if (sunUp(lat, lon, t) > sunUp(lat, lon, top)) top = t;
  const cross = side => { let a = top, b = top + side * 12 * HOUR; if (sunUp(lat, lon, a) < -0.833 || sunUp(lat, lon, b) > -0.833) return null; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (sunUp(lat, lon, m) > -0.833) a = m; else b = m; } return Math.round(a); };
  return { rise: cross(-1), set: cross(1) };
};
const moonAge = at => {   // 0 new, 90 first quarter, 180 full, 270 last quarter
  const d = since2000(at), T = d / 36525, s = (a, b) => Math.sin((a + b * T) * RAD);
  return turn(218.32 + 481267.881 * T + 6.29 * s(135, 477198.87) - 1.27 * s(259.3, -413335.36) + 0.66 * s(235.7, 890534.22) + 0.21 * s(269.9, 954397.74) - 0.19 * s(357.5, 35999.05) - 0.11 * s(186.5, 966404.03) - sunLong(d));
};
const nextAge = (at, goal) => { let t = at + (turn(goal - moonAge(at)) / 360) * 29.53 * DAY; for (let i = 0; i < 6; i++) { const off = turn(goal - moonAge(t) + 180) - 180; t += (off / 360) * 29.53 * DAY; } return t; };
export const moon = at => {
  const age = moonAge(at), names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'], near = [0, 90, 180, 270, 360].findIndex(x => Math.abs(age - x) < 6.1);   // half a day around an exact phase
  return { age, lit: (1 - Math.cos(age * RAD)) / 2, name: near >= 0 ? names[(near % 4) * 2] : names[Math.floor(age / 90) * 2 + 1], full: nextAge(at, 180), fresh: nextAge(at, 0) };
};
// The lit part as it looks from the north, in a circle of radius r around 0, 0.
export const moonPath = (age, r) => { const waxing = age < 180, bulge = r * Math.abs(Math.cos(age * RAD)), gibbous = Math.cos(age * RAD) < 0; return `M0 ${-r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}A${bulge.toFixed(2)} ${r} 0 0 ${waxing === gibbous ? 1 : 0} 0 ${-r}Z`; };
export const light = up => clamp((up + 6) / 12, 0, 1);
