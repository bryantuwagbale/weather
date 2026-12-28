// TODAY. How warm it is, what comes, what to wear, with the real sky behind it. Then the forecast, and a list of answers in plain words. A tap on an hour or an outfit takes the whole screen there.
import { $, $$, S, clamp, clock, deg, degGap, esc, hourText, lower, rainText, said, weekday } from './core.js';
import { wordOf } from './sky.js';
import { TO, isWorkday, lookAt, tune } from './clothes.js';
import { mine, worn } from './robes.js';
import { roomFor } from './wear.js';
import { rainSoon, umbrellaFor, wardrobe } from './view.js';
import { HW, LONG, bend, forecast, mark, turnTo } from './forecast.js';
import { know, outside } from './know.js';
import { back } from './backdrop.js';
import { airAt } from './air.js';
import { icon } from './icons.js';

let v, past = null, at = 0, redraw = () => {};
const hour = i => (i ? v.next[i] : { ...v.next[0], ...v.cur, sky: v.sky });
const dayOf = h => (h.key === v.today.key ? '' : weekday(h.at, v.tz) + ' ');

// THE HEAD: big and short, for now or for the hour that was tapped.
const head = () => {
  const h = hour(at), look = at ? lookAt(h) : v.look, own = mine(look), wet = at ? umbrellaFor(h, look) : v.umbrella;
  return `<div class="say">${at ? `<p class="then"><button data-at="0">${icon('caret-left', 15)}Now</button><b>${dayOf(h)}${hourText(h.at, v.tz)}</b></p>` : ''}
    <p class="temp">${deg(h.t)}</p><h1>${at ? wordOf(h.sky, h.day) : esc(v.head)}</h1>
    <p class="sub"><span>Feels like ${deg(h.feels)}</span>${at ? (h.pop >= 10 ? `<span>${h.pop}% chance of ${h.sky.falls === 'Snow' ? 'snow' : 'rain'}</span>` : '') : `<span>High ${deg(Math.max(v.today.hi, v.cur.t))}, low ${deg(Math.min(v.today.lo, v.cur.t))}</span>`}</p>
    <p class="wear">${own ? `<b>${esc(own.name)}</b>, ${esc(own.rest)}` : `<b>${look.name}</b> with ${lower(look.rest)}`}${wet ? ', umbrella' : ''}</p>${at || !outside(v) ? '' : `<p class="plainly">${outside(v)}</p>`}</div><div class="worn">${worn(look, 246, wet)}</div>`;
};
export const select = (i, seconds = 1.3) => {
  const same = i === at && seconds; at = i; if (!same) { const box = $('#head'); box.innerHTML = head(); box.classList.remove('new'); if (seconds) { void box.offsetWidth; box.classList.add('new'); } back.set(airAt(v, i), seconds); }
  document.querySelectorAll('.looks [data-at]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.at === i)); mark(i);
};

// WHAT TO WEAR through the day
const closet = () => {
  const key = x => mine(x.look)?.key ?? x.look.name, list = wardrobe(v).filter((x, i, all) => !i || key(x) !== key(all[i - 1])), b = Math.abs(S.bias), now = v.look.level, room = roomFor(list.map(x => x.look));
  const row = list.length > 1 ? `<div class="looks" style="--n:${list.length}">${list.map(({ i, look, wet }) => { const h = hour(i); return `<button data-at="${i}" aria-pressed="${i === at}"><span class="when">${i ? dayOf(h) + hourText(h.at, v.tz) : 'Now'}</span>${worn(look, 114, wet, room)}<b>${mine(look)?.kind ?? look.name}</b><small>${deg(h.t)}</small></button>`; }).join('')}</div>` : '';
  const note = [list.length > 1 ? '' : 'The same clothes work for the next 24 hours.', isWorkday(v.cur) && 'Work clothes today.', b && `You dress ${degGap(b)} ${S.bias < 0 ? 'warmer' : 'cooler'} than most. <button class="link" data-tune="0">Reset</button>`].filter(Boolean).join(' ');
  return `<section class="card closet"><h2>What to wear</h2>${row}${note ? `<p class="note">${note}</p>` : ''}<div class="pair"><button data-tune="1" ${now === 0 ? 'disabled' : ''}>I'm cold</button><button data-tune="-1" ${now === TO.length - 1 ? 'disabled' : ''}>I'm warm</button></div></section>`;
};

// RAIN SOON, in steps of 15 minutes
const rain = () => {
  const r = rainSoon(v); if (!r || r.starts < 0) return '';
  const when = t => said(t, v.tz, clock), n = r.steps.length, top = Math.max(2.6, ...r.steps.map(s => s.mm)), y = mm => 78 - Math.sqrt(mm / top) * 70, P = r.steps.map((s, i) => [((i + 0.5) / n) * 340, y(s.mm)]); P.unshift([0, P[0][1]]); P.push([340, P.at(-1)[1]]); const line = bend(P);
  const says = r.starts === 0 ? (r.stopAt ? `${r.what} ${r.what === 'Storms' ? 'let' : 'lets'} up around ${when(r.stopAt)}` : `${r.what} for the next 3 hours`) : `${r.what} from about ${when(r.startAt)}${r.stopAt ? ` to ${when(r.stopAt)}` : ''}`;
  return `<section class="card soon"><h2>${says}</h2><div class="wave"><svg viewBox="0 0 340 80" preserveAspectRatio="none" role="img" aria-label="Rain in the next 3 hours, ${rainText(r.sum)} in total"><defs><linearGradient id="wet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe6ff" stop-opacity=".95"/><stop offset="1" stop-color="#5fb2f2" stop-opacity=".30"/></linearGradient></defs><path d="M0 ${y(1.9).toFixed(1)}H340M0 ${y(.6).toFixed(1)}H340M0 79.5H340" class="lines"/><path d="${line}V80H0Z" fill="url(#wet)"/><path d="${line}" class="edge"/></svg><span style="top:${y(1.9).toFixed(0)}px">Heavy</span><span style="top:${y(.6).toFixed(0)}px">Light</span></div>
    <p class="scale"><span>Now</span>${[n / 3, (2 * n) / 3, n].map(i => `<span>${clock(r.steps[Math.round(i) - 1].to, v.tz)}</span>`).join('')}</p></section>`;
};

export const render = (view, again, before = null) => {
  const old = $('.hours')?.scrollLeft ?? 0, open = $$('.know [open]').map(d => d.dataset.row), was = v?.p.id === view.p.id; v = view; past = before; redraw = again; at = 0; const urgent = Array.isArray(v.m.alerts) && v.m.alerts.some(a => a.level === 3 && a.until > v.now);
  $('#today').innerHTML = `${urgent ? '<div class="alerts"></div>' : ''}<div id="head" aria-live="polite"></div>${urgent ? '' : '<div class="alerts"></div>'}${closet()}${rain()}${forecast(v)}${know(v, past, open)}<footer>${v.m.src === 'Open-Meteo' ? 'Weather and air quality: <a href="https://open-meteo.com/">Open-Meteo</a>.' : 'Weather: <a href="https://www.weather.gov/">National Weather Service</a>, since Open-Meteo did not answer. It has no rain amounts and no sun strength.'} Alerts: <a href="https://www.weather.gov/">National Weather Service</a>.</footer>`;
  $('#head').innerHTML = head(); back.set(airAt(v, 0), was ? 1.3 : 0.9); if (was) $('.hours').scrollLeft = old; back.measure();
};
// The years before this one came in: they answer "Normal?".
export const usual = got => { past = got; const box = $('.know'); if (box && v) { box.outerHTML = know(v, past, $$('.know [open]').map(d => d.dataset.row)); back.measure(); } };
export const clicks = e => {
  const line = e.target.closest('.hours > svg'); if (line) { const r = line.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left) / HW), 0, LONG - 1); select(i === at ? 0 : i); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.at != null) select(+b.dataset.at);
  if (b.dataset.tune != null) { if (b.dataset.tune === '0') { S.bias = 0; S.undo = null; } else tune(+b.dataset.tune, v.cur, v.cur.feels); redraw(); }
  if (b.dataset.lens) turnTo(b.dataset.lens, at);
};
export const keys = e => { const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (step && e.target.closest('.hours')) { e.preventDefault(); select(clamp(at + step, 0, LONG - 1)); const box = $('.hours'); box.scrollTo({ left: at * HW - box.clientWidth / 2, behavior: 'smooth' }); } };
