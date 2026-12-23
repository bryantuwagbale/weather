// From the weather of an hour to the sky behind the app.
import { HOUR, clamp } from './core.js';
import { looks } from './scene.js';
import { moon, sunUp } from './sky.js';

const COVER = { clear: [0, .12], partly: [.26, .62], cloud: [.93, 1], fog: [.7, 1], drizzle: [.95, 1], rain: [.98, 1], storm: [1, 1], snow: [.96, 1] }, FALLS = { drizzle: .26, rain: .55, storm: .92 };
export const airOf = ({ kind, elev, part = .5, cloud = null, rain = null, wind = 6, dir = 200, age = 180 }) => {
  const [a, b] = COVER[kind], wet = FALLS[kind] ?? 0;
  return looks({ elev, part, cover: cloud == null ? (a + b) / 2 : clamp(cloud / 100, a, b), rain: wet && clamp(rain == null ? wet : .20 + .27 * Math.log2(1 + rain), kind === 'storm' ? .72 : kind === 'rain' ? .30 : .16, 1), storm: kind === 'storm' ? 1 : 0, snow: kind === 'snow' ? clamp(.45 + .35 * (rain ?? .5), .4, 1) : 0, fog: kind === 'fog' ? .85 : 0, wind: -Math.sin((dir * Math.PI) / 180) * (wind ?? 6), phase: age / 360 });
};
export const airAt = (v, i = 0) => {
  const h = i ? v.next[i] : v.cur, sky = i ? h.sky : v.sky, t = i ? h.at + HOUR / 2 : v.now, d = v.days.find(d => d.key === h.key) ?? v.today;
  return airOf({ kind: sky.kind, elev: sunUp(v.p.lat, v.p.lon, t), part: d.rise && d.set ? clamp((t - d.rise) / (d.set - d.rise), 0, 1) : .5, cloud: h.cloud, rain: h.rain, wind: h.wind, dir: h.dir, age: moon(t).age });
};
// 3 of its colors, for places that are not on screen: as CSS, and dark enough for white words
const css = (g, i, k = 1) => `rgb(${g.slice(i * 3, i * 3 + 3).map(x => Math.round(255 * clamp(x * k, 0, 1) ** (1 / 2.2))).join(' ')})`;
export const wash = s => `linear-gradient(168deg, ${css(s.g, 0, .92)}, ${css(s.g, 2, .80)} 62%, ${css(s.g, 4, .66)})`;
export const tone = s => ({ top: css(s.g, 0), glass: css(s.g, 2, .20), low: css(s.g, 3, .34) });
