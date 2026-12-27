// The bar with the tabs: a pill of glass that slides to the open tab. A finger can also drag it: the tab under it lights up, and letting go opens it.
import { clamp } from './core.js';
import { icon } from './icons.js';

const GAP = 2;
let bar, tabs, open, at = 0, from = null, held = false, quiet = false;
const step = () => bar.querySelector('a').offsetWidth + GAP;
const put = (x, grow = 1) => { bar.querySelector('i').style.transform = `translateX(${x}px)${grow > 1 ? ` scale(${grow})` : ''}`; };
const light = i => bar.querySelectorAll('a').forEach((a, n) => a.classList.toggle('on', n === i));
const rest = () => { held = false; from = null; bar.classList.remove('held'); light(at); put(at * step()); };

export const start = (box, list, go) => {
  bar = box; tabs = list; open = go;
  bar.innerHTML = `<i></i>${tabs.map(([id, name, pic]) => `<a href="#/${id}" draggable="false"><span>${icon(pic, 24)}${icon(pic + '-fill', 24)}</span>${name}</a>`).join('')}`;
  const near = x => clamp(Math.floor((x - bar.getBoundingClientRect().left - 4) / step()), 0, tabs.length - 1);
  bar.addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) from = e.clientX; });
  bar.addEventListener('pointermove', e => {
    if (from === null || !e.isPrimary) return;
    if (!held) { if (Math.abs(e.clientX - from) < 7) return; held = true; bar.setPointerCapture(e.pointerId); bar.classList.add('held'); }
    put(clamp(e.clientX - bar.getBoundingClientRect().left - 4 - step() / 2, 0, (tabs.length - 1) * step()), 1.05); light(near(e.clientX));
  });
  bar.addEventListener('pointerup', e => { if (!held) { from = null; return; } const i = near(e.clientX); quiet = true; setTimeout(() => { quiet = false; }, 350); at = i; rest(); open(tabs[i][0]); });
  bar.addEventListener('pointercancel', rest);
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
