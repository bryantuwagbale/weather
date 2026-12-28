// robes, the wardrobe app one folder over on the same site, shows this app inside itself. There the outfits are real ones:
// robes picks them from its closet, one for each step of warmth, by its owner's rules, and draws them. Opened by itself, this app draws its own plain clothes.
import { outfit } from './clothes.js';

export const inRobes = window.parent !== window;
let fits = {}, dyes = '';
// {key, name, rest, kind, w, h, svg}, or null: not in robes, or no clothes for it there
export const mine = look => {
  if (!inRobes) return null;
  try {
    fits[look.work] ??= window.parent.robesFits(look.work) ?? []; const defs = window.parent.robesDefs();   // the cloth and the shading the drawings refer to
    if (defs !== dyes) { dyes = defs; let box = document.getElementById('cloth'); if (!box) { box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); box.id = 'cloth'; box.setAttribute('style', 'position:absolute;width:0;height:0'); box.setAttribute('aria-hidden', 'true'); document.body.prepend(box); } box.innerHTML = `<defs>${defs}</defs>`; }
    return fits[look.work][look.level] ?? null;
  } catch { return null; }   // an older robes
};
const UMBRELLA = '<g transform="translate(-60 34)"><path d="M75 131C75 117.5 85 108 97 108S119 117.5 119 131Q115.4 126.8 111.7 131Q108 126.8 104.3 131Q100.7 126.8 97 131Q93.3 126.8 89.7 131Q86 126.8 82.3 131Q78.7 126.8 75 131Z" fill="url(#dye-sun)"/><path d="M97 104.6V107.5M97 130V149Q97 154 92.5 154T88 149.5" class="hook"/></g>';
// The same as outfit() in js/clothes.js, in real clothes where there are any
export const worn = (look, height, umbrella = false, room = {}) => {
  const x = mine(look); if (!x) return outfit(look, height, umbrella, room);
  const wet = umbrella && look.level > 0; return `<span class="fit real" role="img" aria-label="${x.name}, ${x.rest}${wet ? ', umbrella' : ''}"><svg viewBox="0 0 ${x.w} ${x.h}" width="${Math.round((height * x.w) / x.h)}" height="${height}" aria-hidden="true">${x.svg}${wet ? UMBRELLA : ''}</svg></span>`;
};
