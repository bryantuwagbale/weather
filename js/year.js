// YEAR: every day of a year on a ring. Run a finger around it and the middle shows that day, and what to wear in it. Then the extremes, and the year in clothes.
import { $, $$, DAY, clamp, deg, esc, farText, local, metric, rainText, snowText } from './core.js';
import { MONTHS, keyOf, leap, pastOf, savedPast, spot } from './past.js';
import { CASUAL, lookAt, outfit } from './clothes.js';
import { warm } from './forecast.js';

const TAU = 2 * Math.PI, R0 = 66, R1 = 170;   // the ring, from the coldest to the hottest
let v, A = null, tell = () => {}, year = 0, at = -1, days = [], failed = false, high = 0, low = 0;
const say = (key, how = { weekday: 'short' }) => new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...how, timeZone: 'UTC' }).format(Date.parse(key));
// A day by its place on the ring, and back: only a leap year has Feb 29.
const total = () => (leap(year) ? 366 : 365), turnOf = i => (leap(year) || i < 59 ? i : i - 1), spotOf = n => (leap(year) || n < 59 ? n : n + 1);
const xy = (n, r) => { const a = ((n + 0.5) / total()) * TAU; return `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`; };
const far = f => R0 + ((f - low) / (high - low)) * (R1 - R0);
const top = (list, by) => list.reduce((a, b) => (by(b) > by(a) ? b : a));
const lookOf = d => lookAt({ wd: -1, key: d.key, feels: d.hi });   // never work clothes: this is about the weather

// As measured, and where that ends, as the forecast has it.
const daysOf = y => {
  const m = A.years[y], out = m.hi.map((hi, i) => (hi == null || m.lo[i] == null ? null : { i, key: keyOf(y, i), hi, lo: m.lo[i], rain: m.rain[i], snow: m.snow[i] })); if (y !== +v.today.key.slice(0, 4)) return out;
  const before = local(v.now - DAY, v.tz).key, hours = v.m.hours.filter(h => h.key === before), sum = k => (hours.some(h => h[k] == null) ? null : hours.reduce((a, h) => a + h[k], 0));
  for (const d of [hours.length > 20 && { key: before, hi: Math.max(...hours.map(h => h.t)), lo: Math.min(...hours.map(h => h.t)), rain: sum('rain'), snow: sum('snow') }, ...v.days.slice(0, 10)]) if (d && +d.key.slice(0, 4) === y) out[spot(d.key)] ??= { i: spot(d.key), key: d.key, hi: d.hi, lo: d.lo, rain: d.rain, snow: d.snow, soft: d.key < v.today.key ? 'About' : d.key === v.today.key ? 'Today' : 'Forecast' };
  return out;
};

const ring = () => {
  const all = days.filter(Boolean), N = total(); low = Math.min(...all.map(d => d.lo)) - 4; high = Math.max(...all.map(d => d.hi)) + 1;
  const lines = list => list.map(d => `M${xy(turnOf(d.i), far(d.lo))}L${xy(turnOf(d.i), far(d.hi))}`).join(''), months = MONTHS.slice(0, 12).map((s, m) => { const n = turnOf(s), a = (((n + turnOf(MONTHS[m + 1] - 1)) / 2 + 0.5) / N) * TAU; return `<path class="tick" d="M${xy(n - 0.5, R1 + 6)}L${xy(n - 0.5, R1 + 17)}"/><text x="${(Math.sin(a) * 184).toFixed(1)}" y="${(-Math.cos(a) * 184 + 4).toFixed(1)}">${'JFMAMJJASOND'[m]}</text>`; }).join('');
  return `<svg viewBox="-190 -190 380 380" aria-hidden="true"><defs><radialGradient id="heat" cx="0" cy="0" r="${R1}" gradientUnits="userSpaceOnUse">${Array.from({ length: 13 }, (_, k) => low + ((high - low) * k) / 12).map(f => `<stop offset="${(far(f) / R1).toFixed(3)}" stop-color="${warm(f)}"/>`).join('')}</radialGradient></defs>${months}<path class="bars" d="${lines(all.filter(d => !d.soft))}"/><path class="bars soft" d="${lines(all.filter(d => d.soft))}"/><g class="hand"><path/><path/><circle r="5"/></g></svg>`;
};
const middle = d => {
  if (!d) return `<p>${say(keyOf(year, at))}</p><p class="what">Not measured</p>`; const record = (k, name) => (A.records && !d.soft && A.records[k][d.i][1] === year ? `<em>${name}</em>` : '');
  return `${outfit(lookOf(d), 56, d.rain >= 2.5 && !(d.snow > 0.5))}<p>${say(d.key)}</p><p class="both"><b>${deg(d.hi)}</b> ${deg(d.lo)}</p><p class="what">${record('hi', 'Record high') || record('lo', 'Record low') || d.soft || (d.snow > 0.2 ? snowText(d.snow) + ' of snow' : d.rain >= 0.25 ? rainText(d.rain) + ' of rain' : 'Dry')}</p>`;
};
const choose = i => {
  const hand = $('.wheel .hand'); if (!hand) return; at = clamp(i, 0, 365); const n = turnOf(at), d = days[at], [line, day, dot] = hand.children, [x, y] = xy(n, R1 + 1).split(' ');
  line.setAttribute('d', `M${xy(n, R0)}L${xy(n, R1)}`); day.setAttribute('d', d ? `M${xy(n, far(d.lo))}L${xy(n, far(d.hi))}` : ''); dot.setAttribute('cx', x); dot.setAttribute('cy', y); $('.hub').innerHTML = middle(d);
  const box = $('.wheel'); box.ariaValueNow = n + 1; box.ariaValueText = d ? `${say(d.key)}: ${deg(d.hi)}, low ${deg(d.lo)}` : say(keyOf(year, at)); $$('#year [data-day]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.day === at));
};

// THE EXTREMES. A tap turns the ring to the day.
const fact = (name, big, small, day = null) => { const tag = day == null ? 'div' : 'button'; return `<${tag} ${day == null ? '' : `data-day="${day}"`} class="card tile"><h3>${name}</h3><p class="big">${big}</p><p class="note">${small}</p></${tag}>`; };
const facts = list => {
  const hot = top(list, d => d.hi), cold = top(list, d => -d.lo), wet = top(list, d => d.rain ?? -1), out = [fact('Hottest', deg(hot.hi), say(hot.key), hot.i), fact('Coldest', deg(cold.lo), say(cold.key), cold.i)], [warmOne, hotOne] = metric() ? [86, 95] : [90, 100];
  if (wet.rain >= 0.25) out.push(fact('Most rain', rainText(wet.rain).replace(/[ \u00a0]([a-z]+)$/, ' <small>$1</small>'), say(wet.key), wet.i));
  let run = null, dry = null; for (let i = 0; i < 366; i++) { const d = days[i]; if (i === 59 && !leap(year)) continue; run = d && !d.soft && d.rain != null && d.rain < 0.25 ? { a: run?.a ?? d, b: d, n: (run?.n ?? 0) + 1 } : null; if (run && run.n > (dry?.n ?? 0)) dry = run; }
  if (dry?.n > 2) out.push(fact('Longest without rain', `${dry.n} <small>days</small>`, `${say(dry.a.key, {})} to ${say(dry.b.key, {})}`, dry.a.i));
  const days90 = list.filter(d => d.hi >= warmOne - 0.01).length, days100 = list.filter(d => d.hi >= hotOne - 0.01).length, ice = list.filter(d => d.lo <= 32);
  if (days90) out.push(fact(`${deg(warmOne)} days`, days90, days100 ? `${days100} of them hit ${deg(hotOne)}` : `None hit ${deg(hotOne)}`));
  return [...out, fact('Freezing nights', ice.length, ice.length ? `Last one ${say(ice.at(-1).key, {})}` : 'Not one')].join('');
};
const closet = list => {
  const count = new Map(); for (const d of list) { const look = CASUAL[lookOf(d).level], old = count.get(look.name); count.set(look.name, { look: old?.look ?? look, n: (old?.n ?? 0) + 1 }); }
  const rows = [...count.values()].sort((a, b) => b.look.level - a.look.level), most = Math.max(...rows.map(r => r.n));
  return `<section class="card wore"><h2>What the year made you wear</h2><ul>${rows.map(({ look, n }) => `<li>${outfit(look, 54)}<span><b>${look.name}</b><i style="width:${((n / most) * 100).toFixed(1)}%"></i></span><strong>${n} <small>${n === 1 ? 'day' : 'days'}</small></strong></li>`).join('')}</ul></section>`;
};

export const show = () => {
  const box = $('#year'); if (!v) { box.innerHTML = '<div class="empty"><h1>No weather yet</h1><p>Open Today first.</p></div>'; return; }
  if (!A) { box.innerHTML = `<div class="empty">${failed ? '<h1>The year is not in yet</h1><p>The climate service did not answer.</p><p><button class="main" data-past>Try again</button></p>' : '<p class="wait">Getting the year</p>'}</div>`; return; }
  const full = y => A.years[y].hi.filter(x => x != null).length, years = Object.keys(A.years).map(Number).filter(full).sort((a, b) => b - a); if (!years.includes(year)) { year = years.find(y => full(y) >= 60) ?? years[0]; at = -1; }
  days = daysOf(year); const real = days.filter(d => d && !d.soft); if (at < 0) at = year === +v.today.key.slice(0, 4) && days[spot(v.today.key)] ? spot(v.today.key) : real.at(-1).i;
  box.innerHTML = `<header><h1>${year} in ${esc(v.p.name)}</h1><div class="chips">${years.map(y => `<button data-year="${y}" aria-pressed="${y === year}">${y}</button>`).join('')}</div></header>
    <section class="card"><div class="wheel" tabindex="0" role="slider" aria-label="Day of the year" aria-valuemin="1" aria-valuemax="${total()}">${ring()}<div class="hub"></div></div><p class="note">Each line is a day. Blue is cold, red is hot.<br>Slide around to look at one.</p></section>
    <section class="tiles">${facts(real)}</section>${closet(real)}<footer>${A.station ? `Measured at ${esc(A.station)}, ${farText(A.away)} away, by the National Weather Service. From <a href="https://www.rcc-acis.org/">NOAA's Regional Climate Centers</a>.` : 'Past weather: <a href="https://open-meteo.com/">Open-Meteo</a>, from ERA5 of Copernicus.'}</footer>`;
  choose(at);
};
const fetchIt = async () => {
  const mine = v.p.id; failed = false;
  try { const got = await pastOf(v.p, v.tz); if (v.p.id !== mine || got === A) return; A = got; tell(A); } catch (e) { console.warn('year', e); failed = v.p.id === mine; if (A) return; }
  if (!$('#year').hidden) show();
};
// New weather, maybe of another place. Gives back what is known of its past, and calls `then` when there is more.
export const set = (view, then) => { if (v?.p.id !== view.p.id) { A = null; year = 0; at = -1; } v = view; tell = then; A ??= savedPast(v.p); fetchIt(); return A; };

export const clicks = e => {
  const b = e.target.closest('button'), d = b?.dataset; if (!b) return;
  if (d.year) { const y = scrollY; year = +d.year; at = -1; show(); scrollTo(0, y); }
  if (d.day) { choose(+d.day); $('.wheel').scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  if ('past' in d) { fetchIt(); show(); }
};
export const keys = e => { const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: 7, ArrowDown: -7 }[e.key]; if (step && e.target.closest('.wheel')) { e.preventDefault(); choose(spotOf(clamp(turnOf(at) + step, 0, total() - 1))); } };

// A finger on the ring: a tap, a move to the side or a short hold turns it. A quick move up or down scrolls the page.
export const wire = box => {
  let drag = null; const under = e => { const r = $('.wheel > svg').getBoundingClientRect(), a = Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY); choose(spotOf(Math.floor(((a / TAU + 1) % 1) * total()))); };
  box.addEventListener('pointerdown', e => { if (!e.isPrimary || !e.target.closest('.wheel')) return; drag = { x: e.clientX, y: e.clientY, on: e.pointerType === 'mouse' }; drag.wait = setTimeout(() => { if (drag) { drag.on = true; under(e); } }, drag.on ? 0 : 170); });
  box.addEventListener('pointermove', e => { if (!drag || !e.isPrimary) return; const x = Math.abs(e.clientX - drag.x); drag.on ||= x > 6 && x > Math.abs(e.clientY - drag.y); if (drag.on) under(e); });
  box.addEventListener('touchmove', e => { if (drag?.on && e.cancelable) e.preventDefault(); }, { passive: false });
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, e => { if (!drag) return; clearTimeout(drag.wait); if (name === 'pointerup' && !drag.on) under(e); drag = null; });
};
