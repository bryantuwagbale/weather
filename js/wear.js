// The clothes, drawn as simple shapes in soft colors. Nothing here is a picture or a realistic fabric.
// A corner is [x, y, radius]. x runs from 0 to 120 with the middle at 60. A shirt starts at y 0 and ends at 88, trousers end at 172.
const r2 = x => Math.round(x * 100) / 100;
const cut = pts => pts.map((p, i) => {
  const near = q => { const dx = q[0] - p[0], dy = q[1] - p[1], k = Math.min(p[2] / Math.hypot(dx, dy), 0.5); return `${r2(p[0] + dx * k)} ${r2(p[1] + dy * k)}`; };
  return `${i ? 'L' : 'M'}${near(pts[(i + pts.length - 1) % pts.length])}Q${p[0]} ${p[1]} ${near(pts[(i + 1) % pts.length])}`;
}).join('') + 'Z';
const flip = pts => pts.map(([x, y, r]) => [r2(120 - x), y, r]).reverse();
const whole = half => cut([...half, ...flip(half).filter(p => p[0] !== 60)]);               // the right half, and its mirror image
const both = (...sides) => sides.map(s => cut(s) + cut(flip(s))).join('');                  // the right one of a pair, and the left one
const lines = d => d + d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${r2(120 - x)} ${y}`);   // the same for thin lines
const dots = (...at) => at.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`).join('');

// Each garment is a list of [paint, path], in the order they are painted. Paints are the COLORS below, and: ink (darker), glow (lighter), line, seam (a light line), dot, hook.
const CREW = [[72, 14.4, 14], [75.2, 1.4, 2.4]], RIB = whole([[76, 19.4, 17], [79.6, 3.4, 1.2], [75.2, 1.4, 2.4], [72, 14.4, 14]]), SLEEVE = [[90.6, 6, 11], [113.6, 70.4, 3], [98.8, 75.8, 3], [90, 40.6, 2]], HEM = 'M31.2 81.6L88.8 81.6', CUFF = lines('M96.6 67.4L110.8 62');
const FLAPS = [[60.6, 15.4, 0.8], [69.6, -1.8, 2.2], [78.6, 3, 2.4], [71.6, 21.4, 1.8]], SMALL = [[60.6, 14.6, 0.8], [68.6, -1.2, 2.2], [75.6, 3.4, 2.4], [70, 19.8, 1.8]], INSIDE = [[69, 14.4, 9], [72.6, 7.4, 0.6], [78, 12, 0], [78, 85, 2]], NECKLINE = 'M44 10Q46 19.4 60 19.4T76 10L72.6 7.4Q70 14.4 60 14.4T47.4 7.4Z';
const arm = [[[80, 5, 1], [92, 4.6, 9], [105.4, 10, 9], [106.2, 21.7, 3], [88.8, 26.3, 3]], [[88.8, 26.3, 3], [106.2, 21.7, 3], [110.4, 28.6, 7], [109.9, 36.7, 3], [93.1, 41.2, 3], [89.6, 34.2, 6]], [[93.1, 41.2, 3], [109.9, 36.7, 3], [114.1, 43.5, 7], [113.6, 51.7, 3], [97.4, 56.1, 3], [93.8, 49, 6]], [[97.4, 56.1, 3], [113.6, 51.7, 3], [117.6, 58.6, 7], [117.2, 66.8, 3], [101.8, 71, 3], [98.2, 63.9, 6]]];
const quilt = [[[70.8, 6, 1], [82, 4.6, 3], [91.6, 6, 6], [94.4, 16, 8], [92, 27, 3], [70.8, 27, 1]], [[70.8, 27, 1], [92, 27, 3], [95, 37, 8], [92, 47, 3], [70.8, 47, 1]], [[70.8, 47, 1], [92, 47, 3], [95, 57, 8], [92, 67, 3], [70.8, 67, 1]], [[70.8, 67, 1], [92, 67, 3], [95, 77, 8], [91.6, 88, 6], [70.8, 88, 2.4]]];
const trousers = color => [[color, whole([[60, 91, 0], [85, 91, 2], [85.8, 157, 2], [68.4, 157, 2], [60, 118, 3]])], ['line', 'M60 98.5V112' + lines('M76.8 105L77 153')], ['leather', cut([[34.6, 90.6, 1.4], [85.4, 90.6, 1.4], [85.5, 97.4, 1], [34.5, 97.4, 1]])], ['glow', cut([[56, 90, 1.2], [64, 90, 1.2], [64, 98.2, 1.2], [56, 98.2, 1.2]])]];
const G = {
  tee: [['top', whole([...CREW, [90, 6.2, 10], [114, 30.5, 3.6], [100.6, 44.4, 3.6], [90, 35, 2], [90, 88, 7]])], ['ink', RIB], ['line', HEM + lines('M110.2 28.4L97.6 41.4')]],
  long: [['top', whole([...CREW, ...SLEEVE, [90, 88, 7]])], ['ink', RIB], ['line', HEM + CUFF]],
  polo: [['top', whole([[60, 16, 0], [71, 12, 6], [75.2, 1.4, 2.4], [90, 6.2, 10], [114, 30.5, 3.6], [100.6, 44.4, 3.6], [90, 35, 2], [90, 88, 7]])], ['line', HEM + lines('M110.2 28.4L97.6 41.4') + 'M55.8 17V41.5H64.2V17'], ['dot', dots([60, 26, 1.5], [60, 34.6, 1.5])], ['top', both(FLAPS)], ['line', lines('M60.8 16L71 21L78 4.2')]],
  sweater: [['knit', whole([[60, 32, 2], [75.2, 1.4, 2.4], ...SLEEVE, [90, 88, 7]])], ['ink', whole([[60, 38, 2], [79.6, 3.4, 1.2], [75.2, 1.4, 2.4], [60, 32, 2]])], ['line', HEM + CUFF], ['top', whole([[60, 12, 0], [70, 10, 1], [74, 3.6, 1], [60, 32, 2]])], ['ink', 'M60 16L65 22L60 32L55 22Z'], ['top', both(SMALL)], ['line', lines('M60.8 15.2L69.4 19.4L75 4.6')]],
  // What shows in an open jacket or coat
  teeIn: [['inner', whole(INSIDE)], ['ink', NECKLINE]],
  sweaterIn: [['knit', whole(INSIDE)], ['ink', NECKLINE]],
  poloIn: [['inner', whole([[60, 14, 0], [69, 10, 2], [72.6, 7.4, 0.6], [78, 12, 0], [78, 85, 2]])], ['line', 'M55.8 17V41.5H64.2V17'], ['dot', dots([60, 26, 1.5], [60, 34.6, 1.5])], ['inner', both(SMALL)], ['line', lines('M60.8 15.2L69.4 19.4L75 4.6')]],
  bothIn: [['knit', whole([[60, 34, 2], [78, 4, 0], [78, 85, 2]])], ['ink', whole([[60, 40, 2], [78, 8, 0], [75, 4, 0], [60, 34, 2]])], ['inner', whole([[60, 12, 0], [70, 10, 1], [74, 3.6, 1], [60, 34, 2]])], ['inner', both(SMALL)], ['line', lines('M60.8 15.2L69.4 19.4L75 4.6')]],
  jacket: [['main', both([[71, 11, 1.4], [76.4, -1.6, 2.8], [82, 0.6, 2.4], [92.4, 5.4, 11], [115.6, 70, 3], [100.4, 75.6, 3], [92, 41.6, 2], [92, 88, 6], [71, 88, 2.4]])], ['ink', both([[71, 11, 1], [76.4, -1.6, 2.8], [82, 0.6, 2.4], [78.2, 17, 2], [71, 17, 0]], [[71, 80, 0], [92, 80, 0], [92, 88, 6], [71, 88, 2.4]], [[97.9, 68.1, 0], [112.9, 62.6, 0], [115.6, 70, 3], [100.4, 75.6, 3]])], ['line', lines('M80 54L85 67')], ['seam', lines('M72.5 13L72.5 86')]],
  puffer: [['main', both([[102.6, 69.4, 1], [115.4, 66, 1], [116.8, 72.4, 2], [104, 75.8, 2]])], ['ink', both([[102.6, 69.4, 1], [115.4, 66, 1], [116.8, 72.4, 2], [104, 75.8, 2]])], ['main', both(...arm)], ['line', lines('M90 25.8L105.2 21.8M94.2 40.8L108.9 36.9M98.5 55.7L112.6 51.9')], ['main', both(...quilt)], ['line', lines('M73 27L90.8 27M73 47L90.8 47M73 67L90.8 67')], ['main', both([[70.8, 10, 1.4], [72.6, -5.4, 4], [84, -3.4, 5], [87.4, 8, 3]])], ['ink', both([[70.8, 10, 1.4], [72.6, -5.4, 4], [84, -3.4, 5], [87.4, 8, 3]])], ['seam', lines('M72.5 9L72.5 86')]],
  coat: [['main', both([[59.8, 58, 0], [71, 9, 1], [78, -1.8, 3.4], [92.6, 5, 12], [116.4, 73, 3], [101, 78.6, 3], [92.4, 42, 2], [95.6, 130, 4.5], [59.8, 130, 0]])], ['line', 'M60 58V128.5' + lines('M77 89L91.6 87.4') + lines('M98.6 70.6L113.6 65')], ['glow', both([[60.4, 58, 1], [70, 8, 1.4], [78, -1.8, 3.4], [85.4, 18, 1.8], [80, 21.6, 0.8], [83, 27.4, 1.2]])], ['dot', dots([66.6, 68, 2.1], [66.6, 84, 2.1])]],
  jeans: [['low', whole([[60, 91, 0], [85.4, 91, 3], [89, 172, 3.6], [66.6, 172, 3.6], [60, 122, 3.6]])], ['line', 'M33.8 98.6H86.2M60 98.6V112' + lines('M77 98.6Q78 107 86.2 109')]],
  shorts: [['main', whole([[60, 91, 0], [85.4, 91, 3], [91.6, 137, 3.6], [64.4, 138.6, 3.6], [60, 121, 3.4]])], ['line', 'M33.8 98.6H86.2M60 98.6V112' + lines('M77 98.6Q78 107 86.6 109') + lines('M66 132.6L90 131.2')]],
  chinos: trousers('chino'), sand: trousers('sand'),
  jeansLow: [['low', both([[62.5, 126, 0], [87, 126, 0], [89, 172, 3.6], [66.6, 172, 3.6]])]],
  chinosLow: [['chino', both([[62.5, 126, 0], [85.4, 126, 0], [85.8, 157, 2], [68.4, 157, 2]])], ['line', lines('M76.9 131L77 153')]],
  shoes: [['leather', both([[69.6, 158.6, 2], [84.4, 158.6, 3], [95.4, 168, 6], [95.6, 172, 1.4], [69.2, 172, 1.4]])], ['ink', both([[69.2, 169.2, 0], [95.6, 169.2, 0], [95.6, 172, 1.4], [69.2, 172, 1.4]])]],
  hat: [['wool', cut([[43.6, -10, 1], [44, -28, 14], [60, -36.4, 16], [76, -28, 14], [76.4, -10, 1]])], ['line', 'M51.5 -29Q49.5 -23 49.5 -17.5M60 -31.5V-17.5M68.5 -29Q70.5 -23 70.5 -17.5'], ['fold', cut([[41, -17, 3], [79, -17, 3], [79, -6.6, 3], [41, -6.6, 3]])]],
  scarf: [['wool', cut([[65, 14, 2], [78, 12, 2], [80.4, 50, 1.6], [68.4, 51, 1.6]])], ['line', 'M69.8 44.6L79.2 43.8'], ['fold', cut([[40, 2.4, 6], [60, 6.4, 9], [80, 2.4, 6], [80.6, 16, 6], [60, 23, 12], [39.4, 16, 6]])]],
  gloves: [['wool', both([[101.4, 80, 1.6], [115.4, 75, 1.6], [119.6, 90, 5], [116.2, 99, 5.4], [107.4, 98.6, 5], [103.6, 90, 1], [98.8, 93.4, 3], [97.6, 87.6, 3]])], ['fold', both([[100.4, 78.6, 1.8], [115, 73.4, 1.8], [116.8, 78.6, 1.8], [102.4, 83.8, 1.8]])]],
  cap: [['main', cut([[39, -8, 1], [40, -21, 11], [53, -28.6, 14], [68, -23, 12], [73.6, -8, 1]])], ['line', 'M56 -26.5Q62 -18 62 -11'], ['main', cut([[39, -11, 1], [76, -11, 3], [94, -7.6, 4], [96, -3.6, 1.6], [72, -5.4, 2], [39, -5, 1]])], ['ink', cut([[39, -11, 1], [76, -11, 3], [94, -7.6, 4], [96, -3.6, 1.6], [72, -5.4, 2], [39, -5, 1]])]],
};
const CANOPY = 'M75 131C75 117.5 85 108 97 108S119 117.5 119 131Q115.4 126.8 111.7 131Q108 126.8 104.3 131Q100.7 126.8 97 131Q93.3 126.8 89.7 131Q86 126.8 82.3 131Q78.7 126.8 75 131Z', STICK = 'M97 104.6V107.5M97 130V149Q97 154 92.5 154T88 149.5';

// THE COLORS, from the top of a piece to its bottom: plain grays, so that they stand for any clothes. The warmer the coat or jacket, the darker it is. Shirts are white.
export const COLORS = { freezing: ['#767b88', '#5b606c'], cold: ['#868b97', '#6a6f7b'], cooler: ['#969ba6', '#797e8a'], cool: ['#a9adb7', '#8c919c'], hot: ['#a9adb7', '#8c919c'], top: ['#ffffff', '#e2e8f1'], inner: ['#ffffff', '#e2e8f1'], knit: ['#dbe2ec', '#b7c3d4'], low: ['#646a78', '#4d525e'], chino: ['#c9ccd3', '#aaaeb8'], sand: ['#d9dbe0', '#bfc2ca'], leather: ['#5d616c', '#454953'], wool: ['#dfe1e6', '#c4c7cf'], fold: ['#eceef1', '#d5d7dd'], sun: ['#c3c9ff', '#aab2ff'] };
export const dye = colors => { let box = document.getElementById('dyes'); if (!box) { document.body.insertAdjacentHTML('afterbegin', '<svg id="dyes" width="0" height="0" style="position:absolute" aria-hidden="true"></svg>'); box = document.getElementById('dyes'); } box.innerHTML = Object.entries(colors).map(([name, [a, b]]) => `<linearGradient id="dye-${name}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join(''); };
const paint = (tone, [kind, d]) => (kind in COLORS || kind === 'main' ? `<path d="${d}" fill="url(#dye-${kind === 'main' ? tone : kind})"/>` : `<path d="${d}" class="${kind}"/>`);

// An outfit is a list of garments, the lowest layer first. `hats` leaves room for a hat above it, and `short` ends the picture under a pair of shorts. A row of outfits gives the same to all of them (roomFor), so that the shirts line up.
const hasHat = ({ wear }) => wear.includes('hat') || wear.includes('cap'), isShort = ({ wear }) => wear.includes('shorts');
export const roomFor = looks => ({ hats: looks.some(hasHat), short: looks.every(isShort) });
export const drawn = (look, { height, hats = hasHat(look), short = isShort(look), umbrella = false }) => {
  const { wear, tone } = look, top = hats ? -38 : -5, h = (short ? 140 : 173) - top, k = Math.min(height / h, height / 175);
  return `<svg viewBox="0 ${top} 120 ${h}" width="${Math.round(120 * k)}" height="${Math.round(h * k)}" aria-hidden="true">${wear.flatMap(name => G[name]).map(p => paint(tone, p)).join('')}${umbrella ? `<g${isShort(look) ? ' transform="translate(0 -15)"' : ''}><path d="${CANOPY}" class="halo"/><path d="${STICK}" class="hook"/><path d="${CANOPY}" fill="url(#dye-sun)"/></g>` : ''}</svg>`;
};
