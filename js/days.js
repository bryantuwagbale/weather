// 10 DAYS: one row a day, on one scale of warmth. A tap opens the day.
import { $, clock, dateText, deg, clamp, hourText, lower, rainText, snowText, wind, windUnit, weekday } from './core.js';
import { glyph, isWet, skyAt } from './sky.js';
import { umbrellaFor } from './view.js';
import { isWorkday, lookAt, outfit } from './clothes.js';
import { roomFor } from './wear.js';

// A smooth line through points.
export const bend = P => P.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const at = j => P[Math.min(P.length - 1, Math.max(0, j))], s = j => (at(j + 1)[1] - at(j - 1)[1]) / Math.max(1e-6, at(j + 1)[0] - at(j - 1)[0]), [a, b] = P[i - 1], d = (x - a) / 3; return `C${(a + d).toFixed(1)} ${(b + d * s(i - 1)).toFixed(1)} ${(x - d).toFixed(1)} ${(y - d * s(i)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
// Cold blue to hot red, the same color for the same warmth on every day.
const WARMTH = [[20, [143, 176, 255]], [42, [150, 214, 255]], [58, [168, 235, 205]], [70, [255, 230, 130]], [84, [255, 178, 92]], [100, [255, 106, 90]]];
export const warm = f => { const n = WARMTH.findIndex(([t]) => t >= f), i = n < 0 ? WARMTH.length - 1 : Math.max(n, 1), [a, ca] = WARMTH[i - 1], [b, cb] = WARMTH[i], k = clamp((f - a) / (b - a), 0, 1); return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k))})`; };
// The sky of a day is what falls, if something does between 7 AM and 9 PM, else its middle.
const skyOfDay = hours => { const all = (hours.filter(h => h.h >= 7 && h.h <= 20).length ? hours.filter(h => h.h >= 7 && h.h <= 20) : hours).map(h => ({ pop: h.pop ?? 0, sky: skyAt(h) })), wet = all.filter(h => h.sky.falls); return wet.length ? wet.reduce((a, b) => (b.pop > a.pop ? b : a)).sky : all.map(h => h.sky).sort((a, b) => a.to - b.to)[all.length >> 1]; };

const curve = (hours, tz) => {
  const temps = hours.map(h => h.t), low = Math.min(...temps), high = Math.max(...temps), y = t => 44 - ((t - low) / Math.max(6, high - low)) * 32, P = hours.map(h => [(h.h + 0.5) * 10, y(h.t)]), id = 'c' + hours[0].at;
  return `<svg class="curve" viewBox="0 0 240 62" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="240" y1="0" y2="0" gradientUnits="userSpaceOnUse">${hours.map((h, i) => `<stop offset="${(P[i][0] / 240).toFixed(3)}" stop-color="${warm(h.t)}"/>`).join('')}</linearGradient></defs>${hours.filter(h => h.pop >= 10).map(h => `<rect x="${h.h * 10 + 1.4}" y="${(62 - h.pop * 0.60).toFixed(1)}" width="7.2" height="${(h.pop * 0.60).toFixed(1)}" rx="2" fill="var(--rain)" opacity="${(0.22 + h.pop / 220).toFixed(2)}"/>`).join('')}<path d="${bend(P)}" fill="none" stroke="url(#${id})" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
    <p class="clock">${[0, 6, 12, 18].map(n => hours.find(h => h.h === n)).filter(Boolean).map(h => `<span style="left:${(h.h / 24) * 100}%">${hourText(h.at, tz)}</span>`).join('')}</p>`;
};
const fact = (name, value) => (value == null ? '' : `<div><dt>${name}</dt><dd>${value}</dd></div>`);

export const tenDays = v => {
  const days = v.days.slice(0, 10), low = Math.min(...days.map(d => d.lo)), high = Math.max(...days.map(d => d.hi)), at = t => ((t - low) / Math.max(1, high - low)) * 100;
  const open = $('.days details[open]')?.dataset.key;
  return `<section class="card days"><h2>${days.length} days</h2><div class="list">${days.map((d, i) => {
    const hours = v.m.hours.filter(h => h.key === d.key), sky = skyOfDay(hours.length ? hours : [d]), rest = i ? hours : hours.filter(h => h.at + 36e5 > v.now), pop = rest.some(h => h.pop != null) ? Math.max(...rest.map(h => h.pop ?? 0)) : d.pop, am = hours.find(h => h.h === 8), pm = hours.find(h => h.h === 16), wet = h => hours.some(x => x.h >= h.h - 1 && x.h <= h.h + 3 && umbrellaFor({ ...x, wet: isWet(x), sky: skyAt(x) }, lookAt(h))), night = pop >= 50 && !sky.falls;
    const parts = [[am, '8 AM'], [pm, '4 PM']].filter(([h]) => h && (i || h.at + 36e5 > v.now)), room = roomFor(parts.map(([h]) => lookAt(h)));
    return `<details class="day" data-key="${d.key}" ${d.key === open ? 'open' : ''}><summary><b>${i ? weekday(d.at + 432e5, v.tz) : 'Today'}</b>${glyph(sky, true, 28)}<small class="wet">${pop >= 10 ? pop + '%' : ''}${night ? '<i>night</i>' : ''}</small><span class="lo">${deg(d.lo)}</span><span class="track"><i style="left:${at(d.lo).toFixed(1)}%;right:${(100 - at(d.hi)).toFixed(1)}%;background:linear-gradient(90deg,${warm(d.lo)},${warm(d.hi)})"></i>${i ? '' : `<em style="left:${clamp(at(v.cur.t), 2, 98).toFixed(1)}%"></em>`}</span><span class="hi">${deg(d.hi)}</span></summary>
      <div class="more"><p class="note">${weekday(d.at + 432e5, v.tz, 'long')}, ${dateText(d.at + 432e5, v.tz)}${isWorkday(d) ? ', work clothes' : ''}</p><div class="fits">${parts.map(([h, name]) => `<figure>${outfit(lookAt(h), 100, wet(h), room)}<figcaption><b>${name}</b> ${deg(h.t)}<br>${lookAt(h).name}<br><small>${lower(lookAt(h).rest)}</small></figcaption></figure>`).join('')}</div>${hours.length > 12 ? curve(hours, v.tz) : ''}
      <dl>${fact('Rain', d.rain == null ? null : rainText(d.rain))}${fact('Snow', d.snow > 0.1 ? snowText(d.snow) : null)}${fact('Wind', d.wind == null ? null : `${wind(d.wind)} ${windUnit()}${d.gust == null ? '' : `, gusts ${wind(d.gust)}`}`)}${fact('UV', d.uv == null ? null : Math.round(d.uv))}${fact('Sunrise', d.rise && clock(d.rise, v.tz))}${fact('Sunset', d.set && clock(d.set, v.tz))}</dl></div></details>`;
  }).join('')}</div></section>`;
};
