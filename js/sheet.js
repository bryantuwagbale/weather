// One sheet that comes up from the bottom, for alerts and settings.
import { $ } from './core.js';
import { icon } from './icons.js';

export const sheet = (title, html) => {
  const box = $('#sheet');
  box.innerHTML = `<header><h2>${title}</h2><button data-close aria-label="Close">${icon('x', 22)}</button></header><div class="body">${html}</div>`;
  if (!box.open) box.showModal();
  $('.body', box).scrollTop = 0;
};
export const close = () => $('#sheet').close();
