// The clock and the weather. Both follow from the real time and the place alone, so everyone who stands in the same spot sees the same. No drawing in this file.
import { hash } from './city.js'; import { REGIONS, K } from './regions.js'; import { dusk, under } from './deep.js'; import { light } from './hours.js';
export const DAY = 960; // seconds in one day of the city
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const hourAt = t => (t / DAY * 24) % 24;
// How often something falls, and how likely it is snow. The ten first regions, then a rule for made ones.
const TEN = [[.5, .3], [.4, .35], [.6, .15], [.7, 0], [.5, 0], [.7, 1], [0, 0], [.4, 0], [.35, 0], [0, 0]];
export function climate(kind) { if (TEN[kind]) return TEN[kind]; const { warm, wet } = REGIONS[kind].mood, ice = REGIONS[kind].crust === 1 && REGIONS[kind].crustC[2] > 245; return [wet < .3 && warm > .3 && !ice ? 0 : .25 + wet * .5, ice ? 1 : warm < .3 ? .7 : warm > .6 ? 0 : .25]; }
const SPAN = 10, SLOT = 190; // blocks across a cloud, seconds a cloud lasts
function cloud(t, X, Z, salt) { const x = X / SPAN, z = Z / SPAN, s = t / SLOT, x0 = Math.floor(x), z0 = Math.floor(z), s0 = Math.floor(s), f = v => v * v * (3 - 2 * v), a = f(x - x0), b = f(z - z0), c = f(s - s0), at = (i, j, k) => hash(x0 + i, (s0 + k) % 1000003, z0 + j, salt), row = k => mix(mix(at(0, 0, k), at(1, 0, k), a), mix(at(0, 1, k), at(1, 1, k), a), b); return mix(row(0), row(1), c); }
// What falls at a moment, 0 to 1 each, how wet the ground is and how much snow lies on it.
export function weatherAt(t, X, Y, Z, kind) { const [often, white] = climate(kind), dark = dusk(Y), deep = under(Y); if (!often) return { rain: 0, snow: 0, wet: 0, cover: 0 }; const edge = .76 - .3 * often, fall = q => sm(edge, edge + .1, cloud(q, X, Z, 910)), snows = cloud(t - (t % SLOT), X, Z, 911) < .25 + white * .5 && white > 0 && (white === 1 || cloud(Math.floor(t / 1900) * 1900, X, Z, 912) < white * .5 + .3), now = fall(t), late = fall(t - 45), later = fall(t - 95), k = snows || white === 1 ? 0 : 1 - .5 * dark - .5 * deep, w = snows || white === 1 ? 1 - dark : 0;
  return { rain: now * k, snow: now * w, wet: Math.max(now, late * .85, later * .45) * k, cover: Math.min(1, (now + late + later) / 2.4) * w }; }
// The sky over the player: eases from one place's weather to the next. fixed: set it to try something out.
export function createSky() { const S = { hour: 12, rain: 0, snow: 0, wet: 0, cover: 0, dark: 0, low: 0, fade: 1, fixed: null }; let t0 = 0, to = null;
  S.update = (dt, now, X, Y, Z, kind, quick) => { S.hour = S.fixed?.hour ?? hourAt(now); if ((t0 -= dt) < 0 || !to || quick) { t0 = .5; to = { ...(S.fixed ? { rain: 0, snow: 0 } : weatherAt(now, X, Y, Z, kind)), ...S.fixed }; if (S.fixed) { to.wet = S.fixed.wet ?? to.rain; to.cover = S.fixed.cover ?? to.snow; } } const k = quick || S.fixed ? 1 : 1 - Math.exp(-dt * .5); for (const q of ['rain', 'snow', 'wet', 'cover']) { S[q] += (to[q] - S[q]) * k; if (S[q] < .004) S[q] = 0; } const L = light(S.hour); S.dark = L.dark; S.low = L.low; S.fade = 1 - dusk(Y); return S; };
  return S; }
