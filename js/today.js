// TODAY. How warm it is, what comes, what to wear, with the real sky behind it. The rest is one scroll down, on glass. A tap on an hour or an outfit takes the whole screen there.
import { $, HOUR, S, clamp, clock, dateText, deg, degGap, esc, farText, from, hourText, lower, pressText, rainText, said, snowText, span, weekday, wind, windUnit } from './core.js';
import { glyph, moon, moonPath, sunUp, wordOf } from './sky.js';
import { TO, isWorkday, lookAt, outfit, tune } from './clothes.js';
import { roomFor } from './wear.js';
import { rainSoon, umbrellaFor, wardrobe } from './view.js';
import { bend, tenDays, warm } from './days.js';
import { back } from './backdrop.js';
import { airAt } from './air.js';
import { icon } from './icons.js';

const HW = 56, LONG = 36;   // px of an hour, and how many hours the strip shows
let v, at = 0, redraw = () => {};
const hour = i => (i ? v.next[i] : { ...v.next[0], ...v.cur, sky: v.sky });
const dayOf = h => (h.key === v.today.key ? '' : weekday(h.at, v.tz) + ' ');

// THE HEAD: big and short, for now or for the hour that was tapped.
const head = () => {
  const h = hour(at), look = at ? lookAt(h) : v.look, wet = at ? umbrellaFor(h, look) : v.umbrella;
  return `<div class="say">${at ? `<p class="then"><button data-at="0">${icon('caret-left', 15)}Now</button><b>${dayOf(h)}${hourText(h.at, v.tz)}</b></p>` : ''}
    <p class="temp">${deg(h.t)}</p><h1>${at ? wordOf(h.sky, h.day) : esc(v.head)}</h1>
    <p class="sub"><span>Feels ${deg(h.feels)}</span>${at ? (h.pop >= 10 ? `<span>${h.sky.falls === 'Snow' ? 'Snow' : 'Rain'} ${h.pop}%</span>` : '') : `<span>H ${deg(Math.max(v.today.hi, v.cur.t))}</span><span>L ${deg(Math.min(v.today.lo, v.cur.t))}</span>`}</p>
    <p class="wear"><b>${look.name}</b> with ${lower(look.rest)}${wet ? ', umbrella' : ''}</p></div><div class="worn">${outfit(look, 246, wet)}</div>`;
};
export const select = (i, seconds = 1.3) => {
  const same = i === at && seconds; at = i; if (!same) { const box = $('#head'); box.innerHTML = head(); box.classList.remove('new'); if (seconds) { void box.offsetWidth; box.classList.add('new'); } back.set(airAt(v, i), seconds); }
  document.querySelectorAll('.looks [data-at]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.at === i)); $('.pick')?.setAttribute('x', i * HW + 2);
};

// WHAT TO WEAR through the day
const closet = () => {
  const list = wardrobe(v), b = Math.abs(S.bias), now = v.look.level, room = roomFor(list.map(x => x.look));
  const row = list.length > 1 ? `<div class="looks" style="--n:${list.length}">${list.map(({ i, look, wet }) => { const h = hour(i); return `<button data-at="${i}" aria-pressed="${i === at}"><span class="when">${i ? dayOf(h) + hourText(h.at, v.tz) : 'Now'}</span>${outfit(look, 114, wet, room)}<b>${look.name}</b><small>${deg(h.t)}</small></button>`; }).join('')}</div>` : '';
  const note = [list.length > 1 ? '' : 'The same clothes work for the next 24 hours.', isWorkday(v.cur) && 'Work clothes today.', b && `You dress ${degGap(b)} ${S.bias < 0 ? 'warmer' : 'cooler'} than most. <button class="link" data-tune="0">Reset</button>`].filter(Boolean).join(' ');
  return `<section class="card closet"><h2>What to wear</h2>${row}${note ? `<p class="note">${note}</p>` : ''}<div class="pair"><button data-tune="1" ${now === 0 ? 'disabled' : ''}>I'm cold</button><button data-tune="-1" ${now === TO.length - 1 ? 'disabled' : ''}>I'm warm</button></div></section>`;
};

// RAIN SOON, in steps of 15 minutes
const rain = () => {
  const r = rainSoon(v); if (!r || r.starts < 0) return '';
  const when = t => said(t, v.tz, clock), n = r.steps.length, top = Math.max(2.6, ...r.steps.map(s => s.mm)), y = mm => 78 - Math.sqrt(mm / top) * 70, P = r.steps.map((s, i) => [((i + 0.5) / n) * 340, y(s.mm)]); P.unshift([0, P[0][1]]); P.push([340, P.at(-1)[1]]); const line = bend(P);
  const says = r.starts === 0 ? (r.stopAt ? `${r.what} ${r.what === 'Storms' ? 'let' : 'lets'} up around ${when(r.stopAt)}` : `${r.what} for the next 3 hours`) : `${r.what} from about ${when(r.startAt)}${r.stopAt ? ` to ${when(r.stopAt)}` : ''}`;
  return `<section class="card soon"><h2>${says}</h2><div class="wave"><svg viewBox="0 0 340 80" preserveAspectRatio="none" role="img" aria-label="Rain in the next 3 hours, ${rainText(r.sum)} in total"><defs><linearGradient id="wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff" stop-opacity=".95"/><stop offset="1" stop-color="#5fb2f2" stop-opacity=".30"/></linearGradient></defs><path d="M0 ${y(1.9).toFixed(1)}H340M0 ${y(.6).toFixed(1)}H340M0 79.5H340" class="lines"/><path d="${line}V80H0Z" fill="url(#wet)"/><path d="${line}" class="edge"/></svg><span style="top:${y(1.9).toFixed(0)}px">Heavy</span><span style="top:${y(.6).toFixed(0)}px">Light</span></div>
    <p class="scale"><span>Now</span>${[n / 3, (2 * n) / 3, n].map(i => `<span>${clock(r.steps[Math.round(i) - 1].to, v.tz)}</span>`).join('')}</p><p class="note">Total ${rainText(r.sum)}${r.what === 'Snow' ? ' of water' : ''}, in 15-minute steps</p></section>`;
};

// HOUR BY HOUR: one line, seen through one lens after the other
const UVS = [[2, 'Low', '#7fdc9b'], [5, 'Moderate', '#ffd84d'], [7, 'High', '#ffab52'], [10, 'Very high', '#ff7468'], [99, 'Extreme', '#d79bff']], uvOf = x => UVS.find(([to]) => Math.round(x) <= to);
const LENS = {
  Temp: { get: h => h.t, say: h => deg(h.t), color: h => warm(h.t), top: h => glyph(h.sky, h.day, 30), under: h => (h.pop >= 10 ? h.pop + '%' : '') },
  Rain: { get: h => h.pop, say: h => h.pop + '%', color: () => '#8fd0ff', from: 0, to: 100, top: h => (h.snow > 0.05 ? snowText(h.snow) : h.rain > 0.05 ? rainText(h.rain) : '') },
  Wind: { get: h => h.wind, say: h => wind(h.wind), color: () => '#e8f1fa', from: 0, ghost: h => h.gust, top: h => `<path d="M0-9V8M-5 3 0 8.500 5 3" transform="translate(15 15) rotate(${Math.round(h.dir)})" class="arrow"/>`, note: () => `${windUnit()}. The faint line is gusts.` },
  Feels: { get: h => h.feels, say: h => deg(h.feels), color: h => warm(h.feels) },
  UV: { get: h => h.uv, say: h => Math.round(h.uv), color: h => uvOf(h.uv)[2], from: 0, least: 6 },
  Humidity: { get: h => h.rh, say: h => Math.round(h.rh) + '%', color: () => '#a9dcd6', from: 0, to: 100 },
};
let lens = 'Temp';
const strip = () => {
  const all = v.next.slice(0, LONG).map((h, i) => (i ? h : hour(0))), names = Object.keys(LENS).filter(n => all.filter(h => LENS[n].get(h) != null).length > 24); if (!names.includes(lens)) lens = 'Temp';
  const L = LENS[lens], vals = all.map(h => L.get(h) ?? 0), more = L.ghost ? all.map(h => L.ghost(h) ?? 0) : [], low = L.from ?? Math.min(...vals), high = L.to ?? Math.max(...vals, ...more, low + (L.least ?? 8)), Y0 = 146, Y1 = L.top ? 96 : 62, x = i => i * HW + HW / 2, y = t => Y0 - ((t - low) / (high - low)) * (Y0 - Y1), P = vals.map((t, i) => [x(i), y(t)]), W = all.length * HW, ends = [[0, P[0][1]], ...P, [W, P.at(-1)[1]]], line = bend(ends);
  const cells = all.map((h, i) => `<text x="${x(i)}" y="16" class="when${i ? '' : ' now'}">${i ? (h.h === 0 ? weekday(h.at, v.tz) : hourText(h.at, v.tz)) : 'Now'}</text>${L.top ? (lens === 'Rain' ? `<text x="${x(i)}" y="44" class="when">${L.top(h)}</text>` : `<g transform="translate(${x(i) - 15} 24)">${L.top(h)}</g>`) : ''}${L.under?.(h) ? `<text x="${x(i)}" y="68" class="pop">${L.under(h)}</text>` : ''}<circle cx="${x(i)}" cy="${P[i][1].toFixed(1)}" r="2.6" fill="#fff"/><text x="${x(i)}" y="${(P[i][1] - 11).toFixed(1)}" class="val">${L.say(h)}</text>`).join('');
  const suns = v.days.slice(0, 3).flatMap(d => [[d.rise, 'Sunrise'], [d.set, 'Sunset']]).filter(([t]) => t > v.now && t < all.at(-1).at).map(([t, name]) => { const s = ((t - all[0].at) / HOUR) * HW + HW / 2; return `<path d="M${s.toFixed(1)} 24V184" class="sunline"/><text x="${(s + 5).toFixed(1)}" y="181" class="sun">${name} ${clock(t, v.tz)}</text>`; }).join('');
  return `<section class="card strip"><h2>Hour by hour</h2><div class="chips" role="tablist" aria-label="What to show">${names.map(n => `<button role="tab" aria-selected="${n === lens}" data-lens="${n}">${n}</button>`).join('')}</div><div class="hours" tabindex="0" role="group" aria-label="${lens} for the next ${LONG} hours"><svg width="${W}" height="188"><defs><linearGradient id="tint" x1="0" x2="${W}" y1="0" y2="0" gradientUnits="userSpaceOnUse">${all.map((h, i) => `<stop offset="${(x(i) / W).toFixed(4)}" stop-color="${L.color(h)}"/>`).join('')}</linearGradient><linearGradient id="fade" x1="0" x2="0" y1="${Y1}" y2="166" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="soft"><rect width="${W}" height="188" fill="url(#fade)"/></mask></defs>
    <rect class="pick" x="${at * HW + 2}" y="0" width="${HW - 4}" height="188" rx="18"/>${suns}${L.ghost ? `<path d="${bend([[0, y(more[0])], ...more.map((g, i) => [x(i), y(g)]), [W, y(more.at(-1))]])}" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/>` : ''}<path d="${line}V166H0Z" fill="url(#tint)" mask="url(#soft)"/><path d="${line}" fill="none" stroke="url(#tint)" stroke-width="3.2" stroke-linejoin="round"/>${cells}</svg></div>${L.note ? `<p class="note">${L.note()}</p>` : ''}</section>`;
};

// THE INSTRUMENTS
const AQI = [[50, 'Good', '#7fdc9b'], [100, 'Moderate', '#ffd84d'], [150, 'Unhealthy for sensitive groups', '#ffab52'], [200, 'Unhealthy', '#ff7468'], [300, 'Very unhealthy', '#d79bff'], [9999, 'Hazardous', '#c98a8a']];
const meter = (stops, k) => `<div class="meter" aria-hidden="true" style="background:linear-gradient(90deg,${stops.join()})"><b style="left:${(clamp(k, 0.02, 0.98) * 100).toFixed(1)}%"></b></div>`;
const unit = text => text.replace(/[ \u00a0]([a-z/]+)$/i, ' <small>$1</small>');
const tile = (name, big, small, art = '', wide = '') => `<div class="card tile ${wide}"><h3>${name}</h3>${big ? `<p class="big">${big}</p>` : ''}${art}<p class="note">${small}</p></div>`;
const tiles = () => {
  const c = v.cur, out = [], { hours } = v.m, sum = (a, b, key) => { const part = hours.slice(Math.max(0, a), b); return part.some(h => h[key] == null) ? null : part.reduce((t, h) => t + h[key], 0); };
  if (v.m.air) { const a = v.m.air, q = AQI.find(([to]) => a.aqi <= to); out.push(tile('Air quality', `${a.aqi} <small>${q[1]}</small>`, `Mostly ${a.main}.`, meter(['#7fdc9b', '#ffd84d 26%', '#ffab52 45%', '#ff7468 62%', '#d79bff'], a.aqi / 300))); }
  if (c.uv != null) { const rest = v.next.filter(h => h.key === v.today.key), top = rest.reduce((a, b) => ((b.uv ?? 0) > (a.uv ?? 0) ? b : a), rest[0]), u = uvOf(c.uv), day = hours.filter(h => h.key === v.today.key && h.h >= 6 && h.h <= 19), most = Math.max(8, ...day.map(h => h.uv ?? 0));
    out.push(tile('UV index', `${Math.round(c.uv)} <small>${u[1]}</small>`, Math.round(top.uv) >= 3 ? `Sunscreen: it ${top === rest[0] ? 'is at its highest now' : `peaks at ${Math.round(top.uv)} around ${said(top.at, v.tz)}`}.` : 'No sunscreen needed for the rest of today.', `<div class="ticks" aria-hidden="true">${day.map(h => `<i class="${h.h === c.h ? 'on' : ''}" style="height:${Math.max(6, ((h.uv ?? 0) / most) * 100).toFixed(0)}%;background:${uvOf(h.uv ?? 0)[2]}"></i>`).join('')}</div>`)); }
  if (c.wind != null) { const s = clamp((c.wind ?? 0) / 25, 0.12, 1); out.push(tile('Wind', '', c.gust == null ? `From the ${from(c.dir)}.` : `From the ${from(c.dir)}. Gusts to ${wind(c.gust)} ${windUnit()}.`, `<svg class="dial" viewBox="-64 -64 128 128" role="img" aria-label="${wind(c.wind)} ${windUnit()} from the ${from(c.dir)}"><defs><clipPath id="round"><circle r="54"/></clipPath></defs><circle r="54" fill="#fff" fill-opacity=".07"/><g clip-path="url(#round)"><g transform="rotate(${Math.round(c.dir)})">${[-44, -33, -22, -11, 0, 11, 22, 33, 44].map((x, i) => `<path d="M${x}-60C${x + 7}-24 ${x - 7} 12 ${x} 60" class="gust" style="animation-duration:${(3.1 - 2.3 * s + (i % 3) * 0.35).toFixed(2)}s;animation-delay:-${(i * 0.77).toFixed(2)}s" stroke-dasharray="${16 + (i % 4) * 9} 96"/>`).join('')}</g></g><circle r="25" fill="var(--low)" fill-opacity=".92"/><path d="M-6-57 0-64 6-57Z" transform="rotate(${Math.round(c.dir + 180)})" fill="#fff"/>${['N', 'E', 'S', 'W'].map((n, i) => `<text class="nesw" x="${[0, 46, 0, -46][i]}" y="${[-41, 4, 49, 4][i]}">${n}</text>`).join('')}<text y="5">${wind(c.wind)}</text><text y="17" class="u">${windUnit()}</text></svg>`)); }
  const day = v.now > v.today.set && v.days[1] ? v.days[1] : v.today;
  if (day.rise && day.set) { const up = v.now >= day.rise && v.now <= day.set, noon = (day.rise + day.set) / 2, start = noon - 12 * HOUR, X = t => ((t - start) / (24 * HOUR)) * 150, high = Math.max(20, sunUp(v.p.lat, v.p.lon, noon)), Y = t => 46 - (sunUp(v.p.lat, v.p.lon, t) / high) * 38, P = Array.from({ length: 25 }, (_, i) => { const t = start + i * HOUR; return [X(t), clamp(Y(t), 4, 78)]; }), line = bend(P), t = clamp(v.now, start, start + 24 * HOUR);
    out.push(tile(up ? 'Sunset' : 'Sunrise', unit(clock(up ? day.set : day.rise, v.tz)), `${up ? `Sunrise ${clock(day.rise, v.tz)}` : `Sunset ${clock(day.set, v.tz)}`}, ${span(day.set - day.rise)} of daylight.`, `<svg class="arc" viewBox="0 0 150 80" aria-hidden="true"><defs><clipPath id="over"><rect width="150" height="46"/></clipPath><linearGradient id="gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#ff9a4d"/></linearGradient></defs><path d="${line}" fill="none" stroke="#fff" stroke-opacity=".32" stroke-width="2.4"/><g clip-path="url(#over)"><path d="${line}V46H0Z" fill="url(#gold)" opacity=".22"/><path d="${line}" fill="none" stroke="url(#gold)" stroke-width="3"/></g><path d="M0 46H150" stroke="#fff" stroke-opacity=".45"/><circle cx="${X(t).toFixed(1)}" cy="${clamp(Y(t), 4, 78).toFixed(1)}" r="11" fill="#ffd84d" opacity="${up ? 0.28 : 0}"/><circle cx="${X(t).toFixed(1)}" cy="${clamp(Y(t), 4, 78).toFixed(1)}" r="5.6" fill="${up ? '#fff3c4' : '#9fb0cc'}"/></svg>`)); }
  const past = sum(v.k - 24, v.k, 'rain'), ahead = sum(v.k, v.k + 24, 'rain'), flakes = sum(v.k, v.k + 24, 'snow');
  if (ahead != null && past != null) { const part = hours.slice(Math.max(0, v.k - 24), v.k + 24), most = Math.max(2, ...part.map(h => h.rain ?? 0)); out.push(tile('Rain, next 24 hours', unit(rainText(ahead)), `${past > 0.05 ? rainText(past) + ' fell in the last 24 hours.' : 'None in the last 24 hours.'}${flakes > 0.1 ? ` ${snowText(flakes)} of snow to come.` : ''}`, `<div class="ticks fine" aria-hidden="true">${part.map((h, i) => `<i style="height:${Math.max(5, Math.sqrt((h.rain ?? 0) / most) * 100).toFixed(0)}%;opacity:${i < part.length - 24 ? 0.35 : 1}"></i>`).join('')}</div>`)); }
  const gap = c.feels - c.t, why = Math.abs(gap) < 2 ? 'About the same as the thermometer.' : gap > 0 ? `Humid air makes it feel ${degGap(gap)} warmer.` : (c.wind ?? 0) >= 8 ? `Wind makes it feel ${degGap(gap)} colder.` : `It feels ${degGap(gap)} colder than it is.`;
  out.push(tile('Feels like', deg(c.feels), why + (v.gap == null || Math.abs(v.gap) < 2 ? '' : ` ${degGap(v.gap)} ${v.gap > 0 ? 'warmer' : 'cooler'} than this time yesterday.`), meter([20, 40, 55, 68, 80, 95].map(warm), (c.feels - 14) / 90)));
  if (c.rh != null) out.push(tile('Humidity', unit(Math.round(c.rh) + '%'), c.dew == null ? '' : `Dew point ${deg(c.dew)}: ${c.dew >= 75 ? 'oppressive' : c.dew >= 70 ? 'very sticky' : c.dew >= 65 ? 'sticky' : c.dew >= 55 ? 'comfortable' : c.dew >= 35 ? 'dry' : 'very dry'}.`, meter(['#e9d9b8', '#bfe3dd 45%', '#6fb9e8'], c.rh / 100)));
  if (c.press != null) { const old = hours[v.k - 3]?.press, d = old == null ? 0 : c.press - old, line = hours.slice(Math.max(0, v.k - 12), v.k + 13).filter(h => h.press != null), lo = Math.min(...line.map(h => h.press)) - 1, hi = Math.max(...line.map(h => h.press)) + 1, P = line.map((h, i) => [(i / (line.length - 1)) * 150, 38 - ((h.press - lo) / (hi - lo)) * 32]), me = P[Math.min(12, v.k)];
    out.push(tile('Pressure', unit(pressText(c.press)), d <= -3 ? 'Falling fast: the weather is turning.' : d <= -1 ? 'Falling: often a sign of rain.' : d >= 1 ? 'Rising: often a sign of clearing.' : 'Steady.', P.length > 6 && me ? `<svg class="spark" viewBox="0 0 150 44" aria-hidden="true"><path d="${bend(P)}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" stroke-linecap="round"/><circle cx="${me[0].toFixed(1)}" cy="${me[1].toFixed(1)}" r="4.6" fill="#fff"/></svg>` : '')); }
  if (c.vis != null) out.push(tile('Visibility', unit(farText(c.vis)), c.vis >= 10 ? 'Clear view.' : c.vis >= 4 ? 'A bit hazy.' : c.vis >= 1 ? 'Poor. Allow extra time on the road.' : 'Very poor. Drive with great care.', `<svg class="hills" viewBox="0 0 150 44" preserveAspectRatio="none" aria-hidden="true">${[['M0 30 26 12 48 26 78 6 112 28 134 16 150 26V44H0Z', 16], ['M0 34 32 22 62 33 96 18 126 32 150 24V44H0Z', 8], ['M0 40 40 31 84 39 122 30 150 37V44H0Z', 2]].map(([d, km]) => `<path d="${d}" fill="#fff" opacity="${(0.06 + 0.34 * clamp((c.vis / km - 0.4) / 1.4, 0, 1)).toFixed(2)}"/>`).join('')}</svg>`));
  if (c.cloud != null) out.push(tile('Cloud cover', unit(Math.round(c.cloud) + '%'), c.cloud >= 88 ? 'No gaps in the clouds.' : c.cloud >= 50 ? 'More cloud than sky.' : c.cloud >= 12 ? 'Some clouds.' : 'Hardly a cloud.', meter(['#4f9be8', '#cfd8e2'], c.cloud / 100)));
  const mo = moon(v.now), when = t => { const d = Math.round((t - v.now) / (24 * HOUR)); return d < 1 ? 'today' : `${weekday(t, v.tz)}, ${dateText(t, v.tz)}`; };
  out.push(`<div class="card tile moon"><svg class="lune" viewBox="-50 -50 100 100" aria-hidden="true"><defs><filter id="blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter><mask id="lit"><rect x="-50" y="-50" width="100" height="100" fill="#1b1b1b"/><path d="${moonPath(mo.age, 45)}" fill="#fff" filter="url(#blur)"/></mask></defs><g ${v.p.lat < 0 ? 'transform="rotate(180)"' : ''}><image href="sky/moon.webp" x="-45" y="-45" width="90" height="90" mask="url(#lit)"/></g></svg><div><h3>Moon</h3><p class="big">${mo.name}</p><p class="note">${Math.round(mo.lit * 100)}% lit. ${mo.full < mo.fresh ? `Full ${when(mo.full)}. New ${when(mo.fresh)}.` : `New ${when(mo.fresh)}. Full ${when(mo.full)}.`}</p></div></div>`);
  return `<section class="tiles">${out.join('')}</section>`;
};

export const render = (view, again) => {
  const old = $('.hours')?.scrollLeft ?? 0, was = v?.p.id === view.p.id; v = view; redraw = again; at = 0; const urgent = Array.isArray(v.m.alerts) && v.m.alerts.some(a => a.level === 3 && a.until > v.now);
  $('#today').innerHTML = `${urgent ? '<div class="alerts"></div>' : ''}<div id="head" aria-live="polite"></div>${urgent ? '' : '<div class="alerts"></div>'}${closet()}${rain()}${strip()}${tenDays(v)}${tiles()}<footer>${v.m.src === 'Open-Meteo' ? 'Weather and air quality: <a href="https://open-meteo.com/">Open-Meteo</a>.' : 'Weather: <a href="https://www.weather.gov/">National Weather Service</a>, since Open-Meteo did not answer. It has no rain amounts, UV or pressure.'} Alerts: <a href="https://www.weather.gov/">National Weather Service</a>.</footer>`;
  $('#head').innerHTML = head(); back.set(airAt(v, 0), was ? 1.3 : 0.9); if (was) $('.hours').scrollLeft = old; back.measure();
};
export const clicks = e => {
  const line = e.target.closest('.hours > svg'); if (line) { const r = line.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left) / HW), 0, LONG - 1); select(i === at ? 0 : i); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.at != null) select(+b.dataset.at);
  if (b.dataset.tune != null) { if (b.dataset.tune === '0') { S.bias = 0; S.undo = null; } else tune(+b.dataset.tune, v.cur, v.cur.feels); redraw(); }
  if (b.dataset.lens) { lens = b.dataset.lens; const x = $('.hours').scrollLeft; $('.strip').outerHTML = strip(); $('.hours').scrollLeft = x; back.measure(); }
};
export const keys = e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step && e.target.closest('.hours')) { e.preventDefault(); select(clamp(at + step, 0, LONG - 1)); const box = $('.hours'); box.scrollTo({ left: at * HW - box.clientWidth / 2, behavior: 'smooth' }); } };
