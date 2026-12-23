// IN PLAIN WORDS: one line on how it is outside, and a short list of answers. A tap on an answer shows the number behind it and what that means.
import { DAY, HOUR, clock, dateText, deg, degGap, esc, farText, said, span, weekday, wind, windUnit } from './core.js';
import { moon, moonPath } from './sky.js';
import { spot } from './past.js';
import { icon } from './icons.js';

// HOW IT IS OUTSIDE, from how warm it feels, how damp the air is (dew point) and the wind. The first that fits, a new line each day.
const NIGHT = [
  [x => x.f >= 72 && x.dew >= 65, 'Sticky night. Let the AC do its job.', 'Warm, damp and dark. The bed is a better idea.'],
  [x => x.f >= 72, 'Warm night. One sheet is plenty.', 'Still warm out. The fan has a job tonight.'],
  [x => x.f >= 55, 'Good sleeping weather.', 'Quiet night. Nothing out there needs you.'],
  [x => x.f > 34, 'Cold night. Add a blanket.', 'A two-blanket night.'],
  [() => true, 'Freezing night. Bring the plants in.', 'Freezing out. Leave a little extra time in the morning.'],
];
const LINES = [
  [x => x.falls === 'Storms', 'Lightning means inside. The errands will survive.', 'Loud, wet and electric. Let it finish first.', 'The sky is busy. Go out when it is done.'],
  [x => x.falls === 'Snow', 'Soft to look at, slick to walk on.', 'Snow is coming down. Give yourself extra time.'],
  [x => x.falls, 'Wet out there. Pick the shoes first today.', 'A good day for things that happen indoors.', 'Free car wash. Results vary.'],
  [x => x.vis != null && x.vis < 1, 'Fog. The road is still there, just harder to see.', 'Thick fog. Leave a little early.'],
  [x => x.f >= 105, 'Dangerously hot. Shade, water, short trips.', 'Too hot to be brave. Stay where the AC is.'],
  [x => x.f >= 95, 'The seat belt buckle will bite.', 'You will sweat on the way to the car.', 'Hot. The shade is your friend.'],
  [x => x.gust >= 35, 'Windy. Anything light outside is leaving.', 'Hold on to your hat, and your trash cans.'],
  [x => x.f >= 80 && x.dew >= 68, 'Sticky. You will sweat just standing there.', 'Warm and swampy. Light clothes, low expectations.', 'The air is wearing you today.'],
  [x => x.f >= 80, 'Proper warm, but the air behaves.', 'Good patio weather. Find some shade.'],
  [x => x.f >= 65 && x.dew >= 65, 'Mild but sticky. You will not miss a jacket.', 'Not hot, just damp. The couch understands.'],
  [x => x.f >= 65, 'Nothing wrong with it. Open a window.', 'This is the weather people move for.', 'Go outside. It will not stay like this.'],
  [x => x.f >= 55, 'Cool, not cold. Sleeves do the job.', 'Crisp. Good walking weather.'],
  [x => x.f >= 44, 'Chilly. You will want the jacket.', 'Cold hands, fine otherwise.'],
  [x => x.f > 32, 'Cold enough to see your breath.', 'Cold. Warm up the car first.'],
  [() => true, 'Below freezing. Bring the plants in.', 'Ice weather. Take short steps.'],
];
export const outside = v => {
  if (Array.isArray(v.m.alerts) && v.m.alerts.some(a => a.level > 1 && a.until > v.now)) return '';   // no jokes next to a warning
  const { cur } = v, is = { f: cur.feels, dew: cur.dew ?? 50, gust: cur.gust ?? 0, vis: cur.vis, falls: v.falling ? v.sky.falls ?? 'Rain' : null }, late = (cur.h >= 21 || cur.h < 5) && !is.falls && is.gust < 35 && !(is.vis < 1), lines = (late ? NIGHT : LINES).find(([fits]) => fits(is)).slice(1);
  return lines[Math.floor(Date.parse(v.today.key) / DAY) % lines.length];
};

// THE ANSWERS: [icon, what, the answer, what is behind it, true if it asks something of you]
const DAMP = [[75, 'Swampy, sweat won\'t dry'], [70, 'Very sticky, you\'ll sweat'], [65, 'Sticky'], [60, 'A little humid'], [40, 'Comfortable'], [25, 'Dry'], [-99, 'Very dry, use lotion']];
const BLOWS = [[39, 'Very strong, stay clear of trees'], [25, 'Strong, umbrellas will flip'], [15, 'Windy'], [8, 'Light breeze'], [-1, 'Calm']];
const SIDES = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const AIR = [[200, 'Unhealthy, stay inside', 'Everyone can feel this.'], [150, 'Bad, keep workouts inside', 'Most people can feel this.'], [100, 'Not great if you have asthma', 'Fine for most people. Hard on sensitive lungs.'], [50, 'Fine to be outside', 'Fine for almost everyone.'], [-1, 'Clean, enjoy it', 'As good as it gets.']];
const sun = v => {
  const left = v.next.filter(h => h.key === v.today.key), burn = list => list.filter(h => Math.round(h.uv ?? 0) >= 3), tomorrow = v.days[1] && v.m.hours.filter(h => h.key === v.days[1].key), late = !left.some(h => (h.uv ?? 0) >= 0.5) && tomorrow, list = late ? tomorrow : left, hot = burn(list), day = late ? 'tomorrow' : 'today';
  if (!list.length || list.every(h => h.uv == null)) return null;
  const top = list.reduce((a, b) => ((b.uv ?? 0) > (a.uv ?? 0) ? b : a)), to = hot.length && said(hot.at(-1).at + HOUR, v.tz), says = !hot.length ? `Not needed ${day}` : hot[0] === left[0] ? `Yes, until ${to}` : `${late ? 'Tomorrow, ' : 'Yes, '}${said(hot[0].at, v.tz)} to ${to}`;
  return ['sun', 'Sunscreen', says, `The sun gets to ${Math.round(top.uv)} out of 11 ${day}. That is the UV index: how fast the sun burns skin. From 3 on, the EPA says to wear sunscreen.`, hot.length > 0];
};
const usual = (v, past) => {
  if (!past?.usual) return null; const i = spot(v.today.key), hi = Math.round(Math.max(v.today.hi, v.cur.t)), gap = hi - past.usual.hi[i], top = past.records?.hi[i];
  return ['thermometer-simple', 'Normal?', Math.abs(gap) < 3 ? 'About normal' : `${degGap(gap)} ${gap > 0 ? 'warmer' : 'cooler'} than usual`, `${dateText(v.now, v.tz)} is usually ${deg(past.usual.lo[i])} to ${deg(past.usual.hi[i])}.${top ? ` The most it ever got is ${deg(top[0])}, in ${top[1]}.` : ''}`];
};
export const answers = (v, past) => {
  const c = v.cur, blow = Math.max(c.wind ?? 0, (c.gust ?? 0) * 0.7), foggy = v.next.slice(0, 14).find(h => h.vis != null && h.vis < 1.2), out = [];
  if (foggy) out.push(['eye', 'Fog', `Thick ${foggy === v.next[0] ? 'now' : `around ${said(foggy.at, v.tz)}`}, leave early`, `You can see about ${farText(foggy.vis)} ahead. Slow down and use low beams.`, true]);
  out.push(sun(v));
  if (c.dew != null) out.push(['drop', 'Humidity', DAMP.find(([from]) => c.dew >= from)[1], `The air holds ${Math.round(c.rh)}% of the water it can.${c.feels - c.t >= 2 ? ` Sweat dries slowly, so ${deg(c.t)} feels like ${deg(c.feels)}.` : ''}`]);
  if (c.wind != null) out.push(['wind', 'Wind', BLOWS.find(([from]) => blow >= from)[1], `${wind(c.wind)} ${windUnit()} from the ${SIDES[Math.round((((c.dir ?? 0) % 360) + 360) / 45) % 8]}${c.gust == null ? '' : `, up to ${wind(c.gust)} in gusts`}.`, blow >= 25]);
  if (v.m.air) { const [, says, means] = AIR.find(([above]) => v.m.air.aqi > above); out.push(['leaf', 'Air', says, `Pollution is at ${v.m.air.aqi}. Under 50 is clean, over 100 bothers sensitive lungs. ${means}`, v.m.air.aqi > 100]); }
  const t = v.today, next = v.days[1]; if (t.rise && t.set && next?.rise) { const after = v.now > t.set, day = after ? next : t, grow = next.set - next.rise - (t.set - t.rise); out.push(['sun-horizon', 'Daylight', v.now < t.rise || after ? `From ${clock(day.rise, v.tz)}` : `Until ${clock(t.set, v.tz)}`, `${span(day.set - day.rise)} of it ${after ? 'tomorrow' : 'today'}. The days are getting ${grow > 0 ? 'longer' : 'shorter'}.`]); }
  out.push(usual(v, past));
  const m = moon(v.now), full = (m.full - v.now) / DAY, name = full < 0.6 || full > 28.9 || dateText(m.full, v.tz) === dateText(v.now, v.tz) ? 'Full tonight' : full < 3 ? 'Almost full' : m.lit < 0.03 ? 'None tonight' : `${Math.round(m.lit * 100)}% lit`;
  out.push(['moon', 'Moon', name, `Next full moon: ${weekday(m.full, v.tz)}, ${dateText(m.full, v.tz)}.`]);
  return out.filter(Boolean);
};
const face = v => `<svg class="lune" viewBox="-50 -50 100 100" aria-hidden="true"><defs><mask id="lit"><rect x="-50" y="-50" width="100" height="100" fill="#2b2b2b"/><path d="${moonPath(moon(v.now).age, 45)}" fill="#fff"/></mask></defs><g ${v.p.lat < 0 ? 'transform="rotate(180)"' : ''}><image href="sky/moon.webp" x="-45" y="-45" width="90" height="90" mask="url(#lit)"/></g></svg>`;
export const know = (v, past, open = []) => `<section class="card know"><h2>Good to know</h2>${answers(v, past).map(([pic, what, says, more, act]) => `<details class="row ${act ? 'act' : ''}" data-row="${what}" ${open.includes(what) ? 'open' : ''}><summary>${pic === 'moon' ? face(v) : icon(pic, 24)}<span>${what}</span><b>${esc(says)}</b>${icon('caret-down', 16)}</summary><p class="note">${esc(more)}</p></details>`).join('')}</section>`;
