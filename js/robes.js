// robes, the wardrobe app one folder over on the same site, shows this app inside itself. The colors of the outfit picked there
// come along in the browser's storage (closet.worn), and the outfits here are drawn in them. Opened by itself, nothing changes.
import { COLORS } from './wear.js';

export const inRobes = window.parent !== window;
const PARTS = { top: ['top', 'inner'], bottom: ['low', 'chino', 'sand'], shoes: ['leather'], layer: ['cooler', 'cool'] };
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

export const colors = () => {
  const mine = { ...COLORS }; if (!inRobes) return mine;
  let worn = {}; try { worn = JSON.parse(localStorage.getItem('closet.worn')) ?? {}; } catch { /* the colors above will do */ }
  for (const [part, names] of Object.entries(PARTS)) if (/^#[0-9a-f]{6}$/i.test(worn[part] ?? '')) for (const name of names) mine[name] = [worn[part], shade(worn[part], 0.82)];
  return mine;
};
