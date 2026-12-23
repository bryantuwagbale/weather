// What the screens need from a model: the hours from now on, what falls when, and the words for it.
import { HOUR, deg, local, lower, mix, said } from './core.js';
import { RAINY, isWet, skyAt, skyOf, wordOf } from './sky.js';
import { isWorkday, lookAt } from './clothes.js';

// Not in snow, and not with a heavy coat, a hat and gloves.
export const umbrellaFor = (h, look) => h.wet && h.sky.falls !== 'Snow' && look.level > 0;

export const view = (m, p, now = Date.now()) => {
  const k = m.hours.findIndex(h => h.at + HOUR > now);
  if (k < 0 || m.hours.length - k < 6) return null;   // saved too long ago to say anything
  const next = m.hours.slice(k, k + 49).map(h => ({ ...h, sky: skyAt(h), wet: isWet(h) })), [h0, h1 = h0] = next, part = Math.min(1, (now - h0.at) / HOUR);
  const fresh = now - m.now.at < 1.6 * HOUR, code = skyOf(m.now.code), sky = !fresh ? h0.sky : m.now.rain > 0.1 && !code.falls ? RAINY : code;
  const cur = { ...h0, ...(fresh ? m.now : { t: mix(h0.t, h1.t, part), feels: mix(h0.feels, h1.feels, part) }), at: now, rain: h0.rain, dew: h0.dew, sky, wet: h0.wet };
  const falling = fresh ? m.now.rain > 0.1 || !!sky.falls : h0.wet, today = m.days.find(d => d.key === local(now, m.tz).key) ?? m.days[0], before = m.hours[k - 24];
  const v = { m, p, tz: m.tz, now, cur, sky, falling, next, k, today, days: m.days.filter(d => d.key >= today.key), gap: before ? cur.t - mix(before.t, m.hours[k - 23].t, part) : null };
  v.look = lookAt(cur, cur.feels);
  v.umbrella = v.look.level > 0 && ((falling && sky.falls !== 'Snow') || next.some(h => h.key === today.key && h.h < 22 && umbrellaFor(h, v.look)));
  // The next change, for 2 hours or more. At work nobody swaps a light jacket for a sweater at noon, so that is none.
  const other = h => { const look = lookAt(h); return look.name !== v.look.name && !(isWorkday(cur) && v.look.level === 3 && look.level === 4); };
  v.change = next.slice(1, 17).find((h, i, all) => h.h >= 6 && h.h <= 21 && other(h) && other(all[i + 1] ?? h)) ?? null;
  v.head = headline(v);
  return v;
};

// The outfits of the next 24 hours: the one for now, then each change of its main piece that lasts 2 hours or more while one is up.
export const wardrobe = v => {
  const out = [{ i: 0, look: v.look, wet: v.umbrella }], up = h => h && h.h >= 6 && h.h <= 22;
  for (let i = 1; i < 25 && out.length < 4; i++) {
    const h = v.next[i], n = v.next[i + 1]; if (!up(h)) continue; const look = lookAt(h), last = out.at(-1).look;
    if (look.name === last.name || (up(n) && lookAt(n).name !== look.name) || (isWorkday(h) && last.level === 3 && look.level === 4)) continue;
    out.push({ i, look, wet: v.next.slice(i, i + 3).some(x => umbrellaFor(x, look)) });
  }
  return out;
};

// The one line that matters most: rain, else its chance, else a cold front, else the sky.
const headline = ({ next, cur, sky, falling, tz }) => {
  const hour = h => said(h.at, tz), dusk = cur.h >= 17 || cur.h < 5, when = dusk ? ' tonight' : ' all day', soon = next.slice(1, 17), most = (list, by) => list.reduce((a, b) => (by(b) > by(a) ? b : a));
  if (falling) {
    const end = next.findIndex((h, i) => i > 0 && i <= 12 && ![0, 1, 2].some(j => next[i + j]?.wet)), what = sky.falls ?? 'Rain';
    return end > 0 ? `${what} until ${hour(next[end])}` : what + when;
  }
  if (next[0].wet) return `${next[0].sky.falls} within the hour`;
  const first = soon.find(h => h.wet), likely = most(soon, h => h.pop ?? 0);
  if (first) return `${first.sky.falls} from ${hour(first)}`;
  if (likely.pop >= 30) return `${likely.pop}% chance of ${lower(skyOf(likely.code).falls ?? 'Rain')}`;
  const half = soon.slice(0, 12), front = half.some((h, i) => (i < 4 ? cur.t : half[i - 4].t) - h.t >= 16);
  if (front) { const low = most(half, h => -h.t); return `${deg(low.t)} by ${hour(half.find(h => h.t <= low.t + 1))}`; }
  const word = h => { const s = skyOf(h.code); return s.to <= 1 ? (dusk ? 'Clear' : 'Sunny') : wordOf(s.falls ? skyOf(3) : s, !dusk); }, words = soon.filter(h => !!h.day !== dusk).map(word), count = w => words.filter(x => x === w).length;
  if (!words.length) return wordOf(sky, cur.day);
  const main = most(words, count);
  if (count(main) < words.length * 0.7) return 'Dry' + when;
  if (main === 'Partly cloudy' || word(cur) === main) return main + when;
  return `${main} from ${hour(soon.find(h => word(h) === main))}`;
};

// The next 3 hours of rain in steps of 15 minutes, or null where the source has none.
export const rainSoon = v => {
  const steps = v.m.soon.filter(x => x.to > v.now + 6e4).slice(0, 12);
  if (steps.length < 8) return null;
  const wet = x => x.mm >= 0.05, clockOf = to => to - 15 * 6e4, starts = steps.findIndex(wet), stops = starts < 0 ? -1 : steps.findIndex((x, i) => i > starts && !wet(x) && !wet(steps[i + 1] ?? x)), what = v.sky.falls ?? v.next.find(h => h.wet)?.sky.falls ?? 'Rain';
  return { steps, starts, stops, what, startAt: starts >= 0 ? clockOf(steps[starts].to) : null, stopAt: stops >= 0 ? clockOf(steps[stops].to) : null, sum: steps.reduce((a, x) => a + x.mm, 0) };
};
