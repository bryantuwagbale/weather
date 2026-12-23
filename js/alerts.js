// ALERTS of the National Weather Service: a strip on top of the day, and the full text in a sheet.
import { clock, esc, local, weekday } from './core.js';
import { icon } from './icons.js';
import { sheet } from './sheet.js';

// What to do, in 1 or 2 short sentences. The full text of the service follows below it.
const PLAIN = [
  [/Tornado (Warning|Emergency)/, 'A tornado has been seen or shows on radar. Go now to an inside room on the lowest floor, away from windows.'],
  [/Tornado Watch/, 'Tornadoes are possible. Pick your shelter spot now and keep your phone\'s alerts on.'],
  [/Severe Thunderstorm Warning/, 'A severe storm is here or close. Go inside and stay away from windows.'],
  [/Severe Thunderstorm Watch/, 'Severe storms are possible. Be ready to go inside.'],
  [/Flash Flood (Warning|Emergency)/, 'Flash flooding is happening or about to. Go to higher ground, and never drive through water.'],
  [/Flood Warning/, 'Flooding is happening or about to. Never drive through water.'],
  [/Flood (Watch|Advisory)/, 'Flooding is possible. Keep off low roads.'],
  [/Hurricane Warning/, 'Hurricane winds are expected, usually within 36 hours. Follow the orders of local officials.'],
  [/Hurricane Watch/, 'Hurricane winds are possible, usually within 48 hours. Get ready now.'],
  [/(Extreme|Excessive) Heat Warning/, 'Dangerous heat. Stay where it is cool, drink water, and check on others.'],
  [/Heat Advisory/, 'Hot enough to make people sick. Drink water and take breaks in the shade.'],
  [/Freeze Warning|Extreme Cold Warning|Cold Weather Advisory/, 'Protect people, pets, pipes and plants from the cold.'],
  [/Dense Fog Advisory/, 'Very low visibility. Slow down and use low beams.'],
];
const plain = a => PLAIN.find(([test]) => test.test(a.event))?.[1] ?? '';
const when = (t, tz) => (local(t, tz).key === local(Date.now(), tz).key ? '' : weekday(t, tz) + ' ') + clock(t, tz).replace(/:00/, '');
// The service breaks its lines by hand, and starts parts with "* ". Paragraphs stay, single breaks go.
const flow = text => esc(text).split(/\n\s*\n/).map(p => `<p>${p.replace(/\s*\n\s*/g, ' ').replace(/^\*\s*/, '')}</p>`).join('');

export const banner = v => {
  const list = v.m.alerts;
  if (list === null) return '<p class="noalerts">Could not check for alerts. <a href="https://www.weather.gov/">See weather.gov</a></p>';
  if (list === 'na') return '';
  const live = list.filter(a => a.until > v.now), [a] = live;
  if (!a) return '';
  const tells = a.level === 3 ? plain(a) : '';
  return `<button class="alert l${a.level}" data-alert="0">${icon('warning-fill', 26)}<span><b>${esc(a.event)}</b> until ${when(a.until, v.tz)}${tells ? `<small>${tells}</small>` : ''}${live.length > 1 ? `<small>and ${live.length - 1} more</small>` : ''}</span>${icon('caret-right', 20)}</button>`;
};
const full = (a, tz) => `${plain(a) ? `<p class="plain">${plain(a)}</p>` : ''}${a.todo ? `<h3>What the service says to do</h3>${flow(a.todo)}` : ''}<h3>Full text</h3>${flow(a.text)}<p class="note">${esc(a.who)}, ${when(a.sent, tz)}. <a href="https://www.weather.gov/">weather.gov</a></p>`;
export const details = (list, tz) => {
  const body = list.length === 1 ? `<div class="full solo">${full(list[0], tz)}</div>` : list.map((a, i) => `<details class="full l${a.level}" ${i ? '' : 'open'}><summary>${icon('warning-fill', 22)}<span><b>${esc(a.event)}</b> until ${when(a.until, tz)}</span></summary>${full(a, tz)}</details>`).join('');
  sheet(list.length === 1 ? `${esc(list[0].event)} until ${when(list[0].until, tz)}` : `${list.length} alerts`, body + '<p class="note">This app shows alerts only while it is open. Leave your phone\'s emergency alerts on.</p>');
};
