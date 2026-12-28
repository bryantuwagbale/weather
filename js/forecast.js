// THE FORECAST: hour by hour, then 10 days. 4 buttons change both at once. A tap on a day opens it.
import { $, $$, HOUR, clamp, clock, dateText, deg, esc, hourText, lower, mix, rainText, snowText, wind, windUnit, weekday } from './core.js';
import { glyph, isWet, skyAt } from './sky.js';
import { umbrellaFor } from './view.js';
import { isWorkday, lookAt } from './clothes.js';
import { mine, worn } from './robes.js';
import { roomFor } from './wear.js';

export const HW = 56, LONG = 36;   // px of an hour, and how many hours the strip shows
// A smooth line through points
export const bend = P => P.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const at = j => P[Math.min(P.length - 1, Math.max(0, j))], s = j => (at(j + 1)[1] - at(j - 1)[1]) / Math.max(1e-6, at(j + 1)[0] - at(j - 1)[0]), [a, b] = P[i - 1], d = (x - a) / 3; return `C${(a + d).toFixed(1)} ${(b + d * s(i - 1)).toFixed(1)} ${(x - d).toFixed(1)} ${(y - d * s(i)).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join('');
// Cold blue to hot red, the same color for the same warmth everywhere
const WARMTH = [[20, [143, 176, 255]], [42, [150, 214, 255]], [58, [168, 235, 205]], [70, [255, 230, 130]], [84, [255, 178, 92]], [100, [255, 106, 90]]];
export const warm = f => { const n = WARMTH.findIndex(([t]) => t >= f), i = n < 0 ? WARMTH.length - 1 : Math.max(n, 1), [a, ca] = WARMTH[i - 1], [b, cb] = WARMTH[i], k = clamp((f - a) / (b - a), 0, 1); return `rgb(${ca.map((c, j) => Math.round(c + (cb[j] - c) * k))})`; };
// Rain in words, by what falls in an hour: the limits of the American Meteorological Society (0.1 and 0.3 in)
const howWet = h => (h.snow > 0.05 ? 'snow' : (h.rain ?? 0) < 0.25 ? '' : h.rain <= 2.54 ? 'light' : h.rain <= 7.6 ? 'steady' : 'heavy');
const gale = mph => (mph < 15 ? '#e8f1fa' : mph < 25 ? '#ffd84d' : '#ff9b52');
const arrow = (dir, size = 30) => `<svg viewBox="-15 -15 30 30" width="${size}" height="${size}" aria-hidden="true"><path d="M0-9V8M-5 3 0 8.500 5 3" transform="rotate(${Math.round(dir ?? 0)})" class="arrow"/></svg>`;

// What each button shows: of an hour, and of a day (its bar from a to b, what stands left and right of it)
const LENS = {
  Temp: { hour: h => h.t, say: h => deg(h.t), color: h => warm(h.t), top: h => glyph(h.sky, h.day, 30), under: h => (h.pop >= 10 ? h.pop + '%' : ''), day: d => ({ a: d.lo, b: d.hi, left: deg(d.lo), right: deg(d.hi), c: [warm(d.lo), warm(d.hi)], mid: d.pop >= 10 ? d.pop + '%' : '', dot: 't' }) },
  'Feels like': { hour: h => h.feels, say: h => deg(h.feels), color: h => warm(h.feels), top: h => glyph(h.sky, h.day, 30), day: d => ({ a: d.cold, b: d.hot, left: deg(d.cold), right: deg(d.hot), c: [warm(d.cold), warm(d.hot)], mid: '', dot: 'feels' }) },
  Rain: { hour: h => h.pop, say: h => h.pop + '%', color: () => '#8fd0ff', from: 0, to: 100, top: h => howWet(h), day: d => ({ a: 0, b: d.pop < 10 ? 0 : d.pop, left: d.pop < 10 ? '' : d.pop + '%', right: d.pop < 20 ? 'dry' : d.wettest || 'light', c: ['#6db9f5', '#a9deff'], mid: '' }) },
  Wind: { hour: h => h.wind, say: h => wind(h.wind), color: h => gale(h.wind), from: 0, least: 20, top: h => arrow(h.dir), day: d => ({ a: 0, b: d.wind, left: '', right: `${wind(d.wind)} <small>${windUnit()}</small>`, c: ['#e8f1fa', gale(d.wind)], mid: '', pic: arrow(d.dir, 28) }) },
};
let v, lens = 'Temp', line = null;

// HOURS
const path = P => bend([[0, P[0][1]], ...P, [P.length * HW, P.at(-1)[1]]]);
const hours = () => {
  const L = LENS[lens], all = v.next.slice(0, LONG).map((h, i) => (i ? h : { ...h, ...v.cur, sky: v.sky })), vals = all.map(h => L.hour(h) ?? 0), low = L.from ?? Math.min(...vals), high = L.to ?? Math.max(...vals, low + (L.least ?? 8)), Y0 = 146, Y1 = 96, x = i => i * HW + HW / 2, P = vals.map((t, i) => [x(i), Y0 - ((t - low) / (high - low)) * (Y0 - Y1)]), W = all.length * HW, d = path(P);
  const cells = all.map((h, i) => { const top = L.top(h), under = L.under?.(h); return `<text x="${x(i)}" y="16" class="when${i ? '' : ' now'}">${i ? (h.h === 0 ? weekday(h.at, v.tz) : hourText(h.at, v.tz)) : 'Now'}</text>${top[0] === '<' ? `<g transform="translate(${x(i) - 15} 24)">${top}</g>` : top ? `<text x="${x(i)}" y="44" class="pop">${top}</text>` : ''}${under ? `<text x="${x(i)}" y="68" class="pop">${under}</text>` : ''}<circle cx="${x(i)}" cy="${P[i][1].toFixed(1)}" r="2.6" fill="#fff"/><text x="${x(i)}" y="${(P[i][1] - 11).toFixed(1)}" class="val">${L.say(h)}</text>`; }).join('');
  const suns = v.days.slice(0, 3).flatMap(d => [[d.rise, 'Sunrise'], [d.set, 'Sunset']]).filter(([t]) => t > v.now && t < all.at(-1).at).map(([t, name]) => { const s = ((t - all[0].at) / HOUR) * HW + HW / 2; const last = s > W - 120; return `<path d="M${s.toFixed(1)} 24V184" class="sunline"/><text x="${(s + (last ? -5 : 5)).toFixed(1)}" y="181" class="sun ${last ? 'last' : ''}">${name} ${clock(t, v.tz)}</text>`; }).join('');   // at the end of the strip the words go before their line
  return { P, html: `<svg width="${W}" height="188"><defs><linearGradient id="tint" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse">${all.map((h, i) => `<stop offset="${(x(i) / W).toFixed(4)}" stop-color="${L.color(h)}"/>`).join('')}</linearGradient><linearGradient id="fade" x1="0" x2="0" y1="${Y1}" y2="166" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="soft"><rect width="${W}" height="188" fill="url(#fade)"/></mask></defs>
    <rect class="pick" x="2" y="0" width="${HW - 4}" height="188" rx="18"/>${suns}<path class="area" d="${d}V166H0Z" fill="url(#tint)" mask="url(#soft)"/><path class="curveline" d="${d}" fill="none" stroke="url(#tint)" stroke-width="3.2" stroke-linejoin="round"/>${cells}</svg>` };
};
// Puts the line, its dots and its numbers at the heights P.
const lay = P => {
  const box = $('.hours'), d = path(P); box.querySelector('.curveline').setAttribute('d', d); box.querySelector('.area').setAttribute('d', d + 'V166H0Z');
  box.querySelectorAll('circle[r="2.6"]').forEach((c, i) => c.setAttribute('cy', P[i][1].toFixed(1))); box.querySelectorAll('.val').forEach((t, i) => t.setAttribute('y', (P[i][1] - 11).toFixed(1))); line = P;
};
let glide = 0;
const slide = (from, to) => { cancelAnimationFrame(glide); if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return lay(to); const start = performance.now(), step = now => { const k = clamp((now - start) / 450, 0, 1), e = 1 - (1 - k) ** 3; lay(to.map(([x, y], i) => [x, mix(from[i]?.[1] ?? y, y, e)])); if (k < 1) glide = requestAnimationFrame(step); }; step(start); };

// DAYS. The sky of a day is what falls, if something does between 7 AM and 9 PM, else its middle.
const skyOfDay = hours => { const all = (hours.filter(h => h.h >= 7 && h.h <= 20).length ? hours.filter(h => h.h >= 7 && h.h <= 20) : hours).map(h => ({ pop: h.pop ?? 0, sky: skyAt(h) })), wet = all.filter(h => h.sky.falls); return wet.length ? wet.reduce((a, b) => (b.pop > a.pop ? b : a)).sky : all.map(h => h.sky).sort((a, b) => a.to - b.to)[all.length >> 1]; };
const tenOf = () => v.days.slice(0, 10).map((d, i) => {
  const all = v.m.hours.filter(h => h.key === d.key), rest = i ? all : all.filter(h => h.at + HOUR > v.now), feels = all.map(h => h.feels).filter(x => x != null), pop = rest.some(h => h.pop != null) ? Math.max(...rest.map(h => h.pop ?? 0)) : (d.pop ?? 0), sky = skyOfDay(all.length ? all : [d]), wettest = rest.reduce((a, h) => ((h.rain ?? 0) > (a.rain ?? 0) ? h : a), rest[0] ?? {});
  return { ...d, i, all, pop, sky, cold: feels.length ? Math.min(...feels) : d.lo, hot: feels.length ? Math.max(...feels) : d.hi, wettest: pop >= 10 ? howWet(wettest) : '', night: pop >= 50 && !sky.falls };
});
const rows = ten => {
  const L = LENS[lens], R = ten.map(d => L.day(d)), low = L.from ?? Math.min(...R.map(r => r.a)), high = L.to ?? Math.max(...R.map(r => r.b), low + (L.least ?? 1)), X = t => clamp(((t - low) / (high - low)) * 100, 0, 100);
  return R.map((r, i) => ({ ...r, pic: r.pic ?? glyph(ten[i].sky, true, 28), mid: r.mid + (lens === 'Temp' && ten[i].night ? '<i>night</i>' : ''), bar: `left:${X(r.a).toFixed(1)}%;right:${(100 - X(r.b)).toFixed(1)}%;--a:${r.c[0]};--b:${r.c[1]}${r.b > r.a ? '' : ';opacity:0'}`, dot: i || !r.dot ? 'opacity:0' : `left:${clamp(X(v.cur[r.dot]), 2, 98).toFixed(1)}%` }));
};
const inside = r => `<span class="pic">${r.pic}</span><small class="wet">${r.mid}</small><span class="lo">${r.left}</span><span class="track"><i style="${r.bar}"></i><em style="${r.dot}"></em></span><span class="hi">${r.right}</span>`;
const curve = (hours, tz) => {
  const temps = hours.map(h => h.t), low = Math.min(...temps), high = Math.max(...temps), y = t => 44 - ((t - low) / Math.max(6, high - low)) * 32, P = hours.map(h => [(h.h + 0.5) * 10, y(h.t)]), id = 'c' + hours[0].at;
  return `<svg class="curve" viewBox="0 0 240 62" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" x2="240" y1="0" y2="0" gradientUnits="userSpaceOnUse">${hours.map((h, i) => `<stop offset="${(P[i][0] / 240).toFixed(3)}" stop-color="${warm(h.t)}"/>`).join('')}</linearGradient></defs>${hours.filter(h => h.pop >= 10).map(h => `<rect x="${h.h * 10 + 1.4}" y="${(62 - h.pop * 0.60).toFixed(1)}" width="7.2" height="${(h.pop * 0.60).toFixed(1)}" rx="2" fill="var(--rain)" opacity="${(0.22 + h.pop / 220).toFixed(2)}"/>`).join('')}<path d="${bend(P)}" fill="none" stroke="url(#${id})" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
    <p class="clock">${[0, 6, 12, 18].map(n => hours.find(h => h.h === n)).filter(Boolean).map(h => `<span style="left:${(h.h / 24) * 100}%">${hourText(h.at, tz)}</span>`).join('')}</p>`;
};
const fact = (name, value) => (value == null ? '' : `<div><dt>${name}</dt><dd>${value}</dd></div>`);
const opened = d => {
  const { all, i } = d, am = all.find(h => h.h === 8), pm = all.find(h => h.h === 16), wet = h => all.some(x => x.h >= h.h - 1 && x.h <= h.h + 3 && umbrellaFor({ ...x, wet: isWet(x), sky: skyAt(x) }, lookAt(h))), parts = [[am, '8 AM'], [pm, '4 PM']].filter(([h]) => h && (i || h.at + HOUR > v.now)), room = roomFor(parts.map(([h]) => lookAt(h)));
  return `<div class="more"><p class="note">${weekday(d.at + 432e5, v.tz, 'long')}, ${dateText(d.at + 432e5, v.tz)}${isWorkday(d) ? ', work clothes' : ''}</p><div class="fits">${parts.map(([h, name]) => `<figure>${worn(lookAt(h), 100, wet(h), room)}<figcaption><b>${name}</b> ${deg(h.t)}<br>${esc(mine(lookAt(h))?.name ?? lookAt(h).name)}<br><small>${esc(mine(lookAt(h))?.rest ?? lower(lookAt(h).rest))}</small></figcaption></figure>`).join('')}</div>${all.length > 12 ? curve(all, v.tz) : ''}
    <dl>${fact('Rain', d.rain == null ? null : rainText(d.rain))}${fact('Snow', d.snow > 0.1 ? snowText(d.snow) : null)}${fact('Wind', d.wind == null ? null : `${wind(d.wind)} ${windUnit()}`)}${fact('Sunscreen', d.uv == null ? null : Math.round(d.uv) >= 3 ? 'Yes, midday' : 'No need')}${fact('Sunrise', d.rise && clock(d.rise, v.tz))}${fact('Sunset', d.set && clock(d.set, v.tz))}</dl></div>`;
};

export const forecast = view => {
  v = view; const names = Object.keys(LENS); if (lens === 'Wind' && v.cur.wind == null) lens = 'Temp'; const { P, html } = hours(), ten = tenOf(), open = $('.day[open]')?.dataset.key; line = P;
  return `<section class="card forecast" data-shows="${lens}"><h2 class="vh">Forecast</h2><div class="chips" role="tablist" aria-label="What to show">${names.map(n => `<button role="tab" aria-selected="${n === lens}" data-lens="${n}">${n}</button>`).join('')}</div><div class="hours" tabindex="0" role="group" aria-label="${lens} for the next ${LONG} hours">${html}</div>
    <div class="list">${rows(ten).map((r, i) => `<details class="day" data-key="${ten[i].key}" ${ten[i].key === open ? 'open' : ''}><summary><b>${i ? weekday(ten[i].at + 432e5, v.tz) : 'Today'}</b>${inside(r)}</summary>${opened(ten[i])}</details>`).join('')}</div></section>`;
};
// Another button: the line and the bars move to their new places, so nothing is built anew but the words.
export const turnTo = (name, at) => {
  if (name === lens) return; lens = name; const from = line, { P, html } = hours(), box = $('.hours'), x = box.scrollLeft, card = $('.forecast'); card.dataset.shows = lens; box.innerHTML = html; box.scrollLeft = x; box.ariaLabel = `${lens} for the next ${LONG} hours`; mark(at); slide(from, P);
  $$('.chips [data-lens]').forEach(b => b.setAttribute('aria-selected', b.dataset.lens === lens));
  const list = rows(tenOf()); $$('.day summary').forEach((s, i) => { const r = list[i], put = (sel, html) => { s.querySelector(sel).innerHTML = html; }; put('.pic', r.pic); put('.wet', r.mid); put('.lo', r.left); put('.hi', r.right); s.querySelector('.track i').style.cssText = r.bar; s.querySelector('.track em').style.cssText = r.dot; });
};
export const mark = i => $('.pick')?.setAttribute('x', i * HW + 2);
