import { makeBiome, unlike } from './biomes.js';
// The ten kinds of region. Shape numbers steer city.js, looks steer mesh.js and render.js.
// gap: lower means more open shafts. over: [chance, from storey, to storey] of a street running under something.
// air: light from above, from below, the sun, how much like night, lamp colour. sky: what drifts in the air.
export const REGIONS = [
  { id: 'stacks', text: 'Houses on houses on houses. Everyone’s ceiling is somebody’s street.', word: ['Stacks', 'Rents', 'Landings', 'Stairs'], gap: .50, over: [.42, 1, 2], rail: 0, thick: .5, air: [[.92, .60, .34], [.40, .15, .15], [1.7, 1.0, .52], 0, [1, .52, .2]], drift: 0, wonder: 'The Teapot' },
  { id: 'cloisters', text: 'Pale arches over a very long drop. It is quiet enough to hear your own shoes.', word: ['Cloisters', 'Arches', 'Naves', 'Steps'], gap: .37, over: [.26, 3, 4], rail: 1, thick: 1.3, air: [[.80, .82, .70], [.24, .34, .36], [1.7, 1.45, 1.0], 0, [1, .6, .3]], drift: 1, wonder: 'The Queen' },
  { id: 'terraces', text: 'Gardens that got away. Somebody still waters them.', word: ['Terraces', 'Gardens', 'Ledges', 'Orchards'], gap: .45, over: [.2, 2, 3], rail: 2, thick: .8, air: [[.44, .72, .74], [.05, .22, .26], [1.8, 1.45, .85], 0, [1, .55, .25]], drift: 2, wonder: 'The Old Tree' },
  { id: 'cisterns', text: 'All the water in the city passes through here, on its way down.', word: ['Cisterns', 'Weirs', 'Shallows', 'Falls'], gap: .42, over: [.3, 2, 3], rail: 1, thick: 1.2, air: [[.10, .40, .42], [.01, .10, .15], [.75, 1.25, 1.1], .5, [1, .62, .25]], drift: 3, wonder: 'The Bell' },
  { id: 'lanterns', text: 'It has been one in the morning here for as long as anyone can say.', word: ['Lanterns', 'Bazaar', 'Alleys', 'Nights'], gap: .54, over: [.45, 1, 2], rail: 0, thick: .5, air: [[.16, .07, .28], [.13, .02, .12], [.35, .28, .75], 1, [1, .42, .24]], drift: 4, wonder: 'The Great Lantern' },
  { id: 'snows', text: 'It snows upward too, on some floors.', word: ['Snows', 'Drifts', 'Eaves', 'Winters'], gap: .46, over: [.2, 1, 2], rail: 0, thick: .6, air: [[.70, .80, .95], [.34, .44, .64], [1.25, 1.05, 1.05], .15, [1, .6, .28]], drift: 5, wonder: 'The Snow Globe' },
  { id: 'archives', text: 'Everything that happened, shelved. Quiet, please.', word: ['Archives', 'Shelves', 'Stacks of Paper', 'Reading Rooms'], gap: .47, over: [.35, 2, 4], rail: 0, thick: .5, air: [[.38, .20, .08], [.09, .03, .02], [1.5, .85, .35], .7, [1, .60, .22]], drift: 1, wonder: 'The Unfinished Book' },
  { id: 'glowcaps', text: 'Nobody planted these. Nobody dares pick them.', word: ['Glowcaps', 'Hollows', 'Mosses', 'Spores'], gap: .41, over: [.12, 2, 3], rail: 0, thick: 1, air: [[.13, .11, .34], [.01, .09, .16], [.35, .40, .85], 1, [.18, .95, .85]], drift: 6, wonder: 'The Mother Cap' },
  { id: 'works', text: 'Whatever keeps the city up, it is made here.', word: ['Works', 'Furnaces', 'Boilers', 'Flues'], gap: .43, over: [.35, 2, 3], rail: 0, thick: .7, air: [[.20, .12, .11], [.62, .16, .03], [1.1, .50, .25], .6, [1, .40, .08]], drift: 7, wonder: 'The Mainspring' },
  { id: 'dunes', text: 'Sand from a desert that must be somewhere above.', word: ['Dunes', 'Domes', 'Sands', 'Courtyards'], gap: .55, over: [.25, 1, 2], rail: 1, thick: .9, air: [[.98, .70, .36], [.62, .34, .16], [2.0, 1.35, .75], 0, [1, .6, .25]], drift: 8, wonder: 'The Hourglass' },
];
// How each of the ten is laid out (plans.js). No two are the same.
[['town'], ['halls', .2, .3], ['steps', .5, .8, .2], ['wells', .6, .4], ['warren'], ['bridges'], ['canyon', .2], ['stilts'], ['towers'], ['fields']].forEach(([plan, a = .5, b = .5, c = .5], i) => (REGIONS[i].plan = { plan, a, b, c }));
// Neighbouring regions take their kind from different halves, so the next region over is never the same.
export const HALF = [[0, 3, 5, 6, 9], [1, 2, 4, 7, 8]];
// How each of the ten is put together, in the same words a made biome uses.
REGIONS.forEach((r, i) => Object.assign(r, { form: i, stuff: i, pour: i === 3 || i === 8 ? i : -1, lamps: [.3, .2, .25, .34, .5, .34, .55, .1, .36, .25][i], wood: [0, 4, 5, 6].includes(i), drift: i }));
// Beyond the ten, every region makes its own. Kinds from 10 up are handed out as regions are met, so the numbers differ from
// one device to the next, but what a region is made of never does. mixed(a, b, c, n) must be the same number everywhere.
const kinds = new Map(), firsts = new Map();
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const first = (a, b, c, mixed, isTen, tenPlan) => { const key = a + ',' + b + ',' + c; let q = firsts.get(key); if (!q) { if (firsts.size > 3000) firsts.clear(); const near = SIX.map(([i, j, l]) => [a + i, b + j, c + l]).filter(v => isTen(...v)).map(v => tenPlan(...v)); for (let t = 0; t < 12; t++) { q = makeBiome(mixed(a, b, c, t * 50)); if (!near.includes(q.plan.plan)) break; } firsts.set(key, q); } return q; };
export function madeKind(a, b, c, mixed, isTen, tenPlan) { const key = a + ',' + b + ',' + c; let k = kinds.get(key); if (k !== undefined) return k; let best = first(a, b, c, mixed, isTen, tenPlan);
  if ((a + b + c) % 2) { // every other region looks at the six around it and rolls again until it is unlike them all
    const by = SIX.map(([i, j, l]) => [a + i, b + j, c + l]), made = by.filter(q => !isTen(...q)).map(q => first(...q, mixed, isTen, tenPlan)), taken = new Set([...by.filter(q => isTen(...q)).map(q => tenPlan(...q)), ...made.map(o => o.plan.plan)]), score = q => Math.min(9, ...made.map(o => unlike(q, o))) - (taken.has(q.plan.plan) ? 6 : 0); let m = score(best); for (let t = 1; t < 16 && m < 4.2; t++) { const q = makeBiome(mixed(a, b, c, t)), v = score(q); if (v > m) { m = v; best = q; } } }
  k = REGIONS.length; REGIONS.push(best); kinds.set(key, k); return k; }
export const K = Object.fromEntries(REGIONS.map((r, i) => [r.id, i]));
