// The canvas behind everything: starts the sky, tells it where the cards are, and gives the glass its color.
import { $, $$ } from './core.js';
import { scene } from './scene.js';
import { tone } from './air.js';
import { inRobes } from './robes.js';

let sky = null, state = null, edges = [];
export const back = {
  start() { try { sky = scene($('#sky'), { ledges: () => { const y = scrollY, h = innerHeight; return edges.filter(e => e[1] - y > -20 && e[1] - y < h).map(e => [e[0], e[1] - y, e[2], e[3]]); }, again: () => back.start() }); } catch (e) { console.warn('sky', e); sky = null; } if (!sky) document.documentElement.classList.add('flat'); if (state) this.set(state, 0); sky?.play(); },
  // Where rain lands and snow settles: the top of each card, in px from the top of the page
  measure() { const y = scrollY; edges = $$('main > :not([hidden]) .card, main > :not([hidden]) .alert').map((c, i) => { const r = c.getBoundingClientRect(); return [r.left, r.top + y, r.right, i * 37]; }).filter(e => e[2] > e[0]); },
  set(next, seconds) { state = next; const t = tone(next), root = document.documentElement.style; root.setProperty('--top', t.top); root.setProperty('--glass', t.glass); root.setProperty('--low', t.low); $('meta[name=theme-color]').content = t.top; if (inRobes) try { window.frameElement.style.background = t.top; } catch { /* another site shows it */ } if (sky) { sky.set(next, seconds); sky.play(); } },
  play() { sky?.play(); }, pause() { sky?.pause(); }, get live() { return sky; },
};
addEventListener('resize', () => requestAnimationFrame(() => back.measure()));
new ResizeObserver(() => back.measure()).observe($('main'));
