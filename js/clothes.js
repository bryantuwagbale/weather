// What to wear, from how warm it feels. The same rules as the "What to Wear" widget. js/wear.js draws the clothes.
import { HOUR, S, save } from './core.js';
import { drawn } from './wear.js';

// THE LOOKS from cold to warm. Number i holds while it feels colder than TO[i] (°F). A look is its name, the rest in words, the color of its coat or shorts, and its garments, the lowest layer first.
export const TO = [32, 44, 54, 62, 70, 78, 92, 999];
const looks = (list, work = false) => list.map(([name, rest, tone, ...wear], level) => ({ name, rest, level, tone, wear, work }));
export const CASUAL = looks([
  ['Heavy coat', 'scarf, hat, gloves', 'freezing', 'jeansLow', 'gloves', 'sweaterIn', 'coat', 'scarf', 'hat'],
  ['Warm coat', 'sweater, pants', 'cold', 'jeansLow', 'sweaterIn', 'coat'],
  ['Warm jacket', 'sweater, pants', 'cooler', 'jeans', 'sweaterIn', 'puffer'],
  ['Light jacket', 'T-shirt, pants', 'cool', 'jeans', 'teeIn', 'jacket'],
  ['Long sleeves', 'pants, no jacket', '', 'jeans', 'long'],
  ['T-shirt', 'pants, no jacket', '', 'jeans', 'tee'],
  ['Shorts', 'T-shirt', 'hot', 'shorts', 'tee'],
  ['Shorts', 'thin T-shirt, cap', 'hot', 'shorts', 'tee', 'cap'],
]);
const OFFICE = looks([
  ['Heavy coat', 'scarf, hat, gloves', 'freezing', 'chinosLow', 'shoes', 'gloves', 'bothIn', 'coat', 'scarf', 'hat'],
  ['Warm coat', 'sweater, polo, slacks', 'cold', 'chinosLow', 'shoes', 'bothIn', 'coat'],
  ['Warm jacket', 'sweater, polo, slacks', 'cooler', 'chinos', 'shoes', 'bothIn', 'puffer'],
  ['Light jacket', 'polo, chinos', 'cool', 'chinos', 'shoes', 'poloIn', 'jacket'],
  ['Sweater', 'polo, chinos', '', 'chinos', 'shoes', 'sweater'],
  ['Polo only', 'chinos, no jacket', '', 'chinos', 'shoes', 'polo'],
  ['Polo only', 'light chinos', '', 'sand', 'shoes', 'polo'],
  ['Polo only', 'thin polo, chinos', '', 'sand', 'shoes', 'polo'],
], true);

export const isWorkday = h => S.work.on && S.work.days.includes(h.wd) && h.key >= S.work.from;
export const lookAt = (h, feels = h.feels) => (isWorkday(h) ? OFFICE : CASUAL)[TO.findIndex(to => Math.round(feels) + S.bias < to)];
// An outfit, `height` px high at most. In a row of outfits, `room` keeps the shirts on one line (see js/wear.js).
export const outfit = (look, height, umbrella = false, room = {}) => `<span class="fit" role="img" aria-label="${look.name}, ${look.rest}${umbrella ? ', umbrella' : ''}">${drawn(look, { height, umbrella: umbrella && look.level > 0, ...room })}</span>`;

// "I'm cold" (by: 1) and "I'm warm" (by: -1): 1 tap is 1 look, for how it feels now. The other button within 2 hours takes it back.
export const tune = (by, h, feels) => {
  const now = lookAt(h, feels).level, old = S.undo;
  if (old && old.by === -by && Date.now() - old.at < 2 * HOUR) { S.bias = old.bias; S.undo = null; } else {
    if (now === (by > 0 ? 0 : TO.length - 1)) return;
    S.undo = { by, bias: S.bias, at: Date.now() };
    S.bias = (by > 0 ? TO[now - 1] - 1 : TO[now]) - Math.round(feels);
  }
  save();
};
