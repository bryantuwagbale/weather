// The bar with the tabs: a pill of glass that slides to the open tab. A finger can also drag it: the tab under it lights up, and letting go opens it.
import { clamp } from './core.js';
import { icon } from './icons.js';

const GAP = 2;
let bar, tabs, open, at = 0, from = null, held = false, quiet = false;
const step = () => bar.querySelector('a').offsetWidth + GAP;
const put = (x, grow = 1) => { bar.querySelector('i').style.transform = `translateX(${x}px)${grow > 1 ? ` scale(${grow})` : ''}`; };
const light = i => bar.querySelectorAll('a').forEach((a, n) => a.classList.toggle('on', n === i));
const rest = () => { held = false; from = null; bar.classList.remove('held'); light(at); put(at * step()); };

// hold(true) while a finger drags: the sky behind the glass stands still, so that every frame goes to the pill.
export const start = (box, list, go, hold = () => {}) => {
  bar = box; tabs = list; open = go;
  bar.innerHTML = `<i></i>${tabs.map(([id, name, pic]) => `<a href="#/${id}" draggable="false"><span>${icon(pic, 24)}${icon(pic + '-fill', 24)}</span>${name}</a>`).join('')}`;
  // Sizes are read once, when a drag starts, and the pill is moved once per frame. It catches up with the finger in a few frames and then stays on it.
  let left = 0, w = 1, x = 0, behind = 0, began = 0, frame = 0, over = 0;
  const near = () => clamp(Math.floor((x - left) / w), 0, tabs.length - 1), goal = () => clamp(x - left - w / 2, 0, (tabs.length - 1) * w);
  const draw = () => { frame = 0; if (!held) return; const k = Math.exp((began - performance.now()) / 40); put(goal() + behind * k, 1.05); if (k > 0.01) frame = requestAnimationFrame(draw); };
  bar.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) from = e.clientX; });
  bar.addEventListener('pointermove', e => {
    if (from === null || !e.isPrimary) return; x = e.clientX;
    if (!held) { if (Math.abs(x - from) < 6) return; held = true; hold(true); left = bar.getBoundingClientRect().left + 4; w = step(); over = at; behind = at * w - goal(); began = performance.now(); bar.setPointerCapture(e.pointerId); bar.classList.add('held'); }
    if (near() !== over) light(over = near()); frame ||= requestAnimationFrame(draw);
  });
  bar.addEventListener('pointerup', () => { if (!held) { from = null; return; } quiet = true; setTimeout(() => { quiet = false; }, 350); at = over; rest(); hold(false); open(tabs[at][0]); });
  bar.addEventListener('pointercancel', () => { if (held) hold(false); rest(); });
  bar.addEventListener('click', e => { if (quiet) { e.preventDefault(); e.stopPropagation(); } }, true);   // the click that ends a drag
  addEventListener('resize', () => { if (!held) put(at * step()); });
};
export const show = id => {
  at = Math.max(0, tabs.findIndex(t => t[0] === id));
  bar.querySelectorAll('a').forEach((a, n) => (n === at ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (!held) rest();
};
// The new screen comes in from the side it lies on.
export const enter = (section, side) => {
  if (!side || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  section.animate([{ transform: `translateX(${side * 44}px)`, opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)' });
};
