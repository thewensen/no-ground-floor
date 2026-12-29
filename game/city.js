// The city's rules. Everything here is worked out from whole-number block coordinates and one seed,
// so any device gets the same place, and nothing is ever stored. No drawing in this file.
//
// A block is 8 x 8 columns of 4 m, six storeys of 4 m high. In each block and column:
//   deck  1 = there is a floor at the block's base, 0 = open shaft
//   lo,h  the solid part of the column, from storey lo up to storey h (none when h is 0)
// lo above 0 means you can walk under it. h of 6 is a pillar that carries on into the block above.
import { pitch, slope } from './shapes.js';
import { REGIONS, HALF, K, madeKind } from './regions.js'; import { massAt, planAt } from './plans.js'; import { FINDS, BY_KIND } from './finds.js'; import { hangings, hangBoxes, placeLift, lure, under } from './deep.js';
export const N = 8, CELL = 4, UP = 6, SIZE = N * CELL, RISE = UP * CELL, SEED = 20261225;

// ---- numbers from places
const TWO32 = 4294967296;
export function hash(a, b = 0, c = 0, salt = 0) {
  let h = SEED ^ Math.imul(salt + 1, 0x9E3779B1);
  for (const v of [a, b, c]) {
    h = Math.imul(h ^ (v | 0), 0x85EBCA6B); h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16;
    const far = Math.floor((v + 2147483648) / TWO32); if (far) { h = Math.imul(h ^ far, 0x27D4EB2F); h ^= h >>> 15; } // past 137 million km
  }
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D); return ((h ^ (h >>> 14)) >>> 0) / TWO32;
}
const ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t, mod = (a, n) => ((a % n) + n) % n;
// Smooth drifting value, 0 to 1, over a lattice of the given spacing.
export function drift(x, y, z, sx, sy, salt) {
  const X = Math.floor(x / sx), Y = Math.floor(y / sy), Z = Math.floor(z / sx), u = ease(x / sx - X), v = ease(y / sy - Y), w = ease(z / sx - Z);
  const at = (i, j, k) => hash(X + i, Y + j, Z + k, salt);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}

// ---- regions: big uneven cells, about 300 m wide and 150 m tall, each with a heart where its wonder stands
// The ten kinds live within about a kilometre of where everyone starts. Further out, each region makes its own.
export const START = [36, 8, 19], NEAR = 1000; const mixed = (a, b, c, n) => Math.floor(hash(a, b, c, 400 + n) * 2 ** 31);
const WIDE = 10, TALL = 6, regions = new Map();
const isTen = (a, b, c) => Math.hypot(((a + .5) * WIDE - START[0]) * SIZE, ((b + .5) * TALL - START[1]) * RISE, ((c + .5) * WIDE - START[2]) * SIZE) < NEAR;
function regionOf(a, b, c) {
  const key = a + ',' + b + ',' + c; let r = regions.get(key); if (r) return r; const h = s => hash(a, b, c, 11 + s), half = HALF[mod(a + b + c, 2)];
  r = { a, b, c, key, X: Math.round((a + .25 + h(0) * .5) * WIDE), Y: Math.round((b + .25 + h(1) * .5) * TALL), Z: Math.round((c + .25 + h(2) * .5) * WIDE), kind_: -1, get kind() { if (this.kind_ < 0) this.kind_ = isTen(a, b, c) ? half[Math.floor(h(3) * half.length)] : madeKind(a, b, c, mixed, isTen, (...q) => REGIONS[kindAt(...q)].plan.plan); return this.kind_; }, // worked out only when asked for
    open: h(4) - .5, high: h(5) - .5, tint: h(6), name: [h(7), h(8), h(9)] };
  if (regions.size > 4000) regions.clear(); regions.set(key, r); return r;
}
export const kindAt = (a, b, c) => regionOf(a, b, c).kind;
const close = (X, Y, Z) => { const a = Math.floor(X / WIDE), b = Math.floor(Y / TALL), c = Math.floor(Z / WIDE), out = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) out.push(regionOf(a + i, b + j, c + k)); return out; };
const apart = (r, x, y, z) => Math.hypot((x - r.X - .5) / WIDE, (y - r.Y - .3) / TALL, (z - r.Z - .5) / WIDE);
const nearest = (list, x, y, z) => { let best = list[0], m = 1e9; for (const r of list) { const d = apart(r, x, y, z); if (d < m) { m = d; best = r; } } return best; };
export const regionAt = (x, y, z) => nearest(close(x, y, z), x, y, z);
// How strongly each nearby region is felt at a spot, for light and air. Adds up to 1.
export function regionsAt(x, y, z) { const L = close(x, y, z).map(r => [r, apart(r, x, y, z)]), m = Math.min(...L.map(q => q[1])), out = L.map(([r, d]) => [r, Math.exp((m - d) * 22)]).filter(q => q[1] > .01), t = out.reduce((s, q) => s + q[1], 0); return out.map(([r, w]) => [r, w / t]); }
export const wondersBy = (X, Y, Z) => close(X, Y, Z).filter(r => Math.abs(r.X - X) < 4 && Math.abs(r.Y - Y) < 4 && Math.abs(r.Z - Z) < 4);
export const wondersFrom = (X, Y, Z) => close(X, Y, Z).sort((p, q) => Math.hypot((p.X - X) * SIZE, (p.Y - Y) * RISE, (p.Z - Z) * SIZE) - Math.hypot((q.X - X) * SIZE, (q.Y - Y) * RISE, (q.Z - Z) * SIZE));
export const wonderAt = (X, Y, Z) => close(X, Y, Z).find(r => r.X === X && r.Y === Y && r.Z === Z) || null;

// Every shaft is closed by a floor at least once in this many blocks, so every fall lands. Each 4 x 4 patch of
// columns has its own rhythm, so the closing floors are scattered plates and never one great ceiling.
export const LONGEST = 12 * RISE;
export function closed(gx, gz, Y) { const a = Math.floor(gx / 4), b = Math.floor(gz / 4), every = 4 + Math.floor(hash(a, b, 0, 20) * 6); return mod(Y, every) === Math.floor(hash(a, b, 1, 21) * every); }

// Plans that leave most floors out close them all at once instead, at heights shared by the whole city (see plans.js).
const closed2 = (p, gx, gz, Y) => p.plan === 'warren' || p.plan === 'stilts' || p.plan === 'rows' ? closed(gx, gz, Y) : false;

// Doorways. Both blocks work out the shared one from the same numbers. Even rows and columns are always
// joined, and a block that is odd both ways forces two of its own, so each plane is one connected network.
export function door(axis, X, Y, Z) { // axis 0: between X and X+1. axis 1: between Z and Z+1. Returns the column, or -1.
  const line = mod(axis ? X : Z, 2), pos = 1 + Math.floor(hash(X, Y, Z, 30 + axis) * 6); if (!line) return pos;
  if (hash(X, Y, Z, 32 + axis) < .7) return pos;
  // the odd-odd block this edge touches
  const ox = axis ? X : (mod(X, 2) ? X : X + 1), oz = axis ? (mod(Z, 2) ? Z : Z + 1) : Z, first = Math.floor(hash(ox, Y, oz, 34) * 4), second = (first + 1 + Math.floor(hash(ox, Y, oz, 35) * 3)) % 4;
  const me = axis ? (oz === Z ? 3 : 2) : (ox === X ? 1 : 0); return me === first || me === second ? pos : -1;
}
// Spiral stairs, from this block's floor up to the next block's. Four possible corners, never the same twice running.
export const CORNER = [[1, 1], [5, 1], [1, 5], [5, 5]];
export const stairCorner = (X, Y, Z) => mod(Y + Math.floor(hash(X, Z, 0, 40) * 4), 4);
export const hasStair = (X, Y, Z) => !wonderAt(X, Y, Z) && !wonderAt(X, Y + 1, Z) && (mod(X + 2 * Z + 3 * Y, 5) === 0 || hash(X, Y, Z, 41) < .3);
export const stairSide = s => (CORNER[s][0] === 1 ? 1 : -1); // which side its open face looks: +x or -x, always toward the middle
// Height of a stair's surfaces at a point measured from its centre.
export function stairHeights(dx, dz, side) { const a = Math.atan2(dz, dx * side), u = (a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2), out = []; for (let k = 0; k < 4; k++) out.push(Math.min(1, Math.max(0, ((k + u) * 360 - 40) / 1360)) * RISE); return out; }
// Pillars stand in corners the stairs leave free, and run up through several blocks.
function pillar(X, Y, Z, s) {
  if (hasStair(X, Y, Z) && stairCorner(X, Y, Z) === s || hasStair(X, Y - 1, Z) && stairCorner(X, Y - 1, Z) === s) return 0;
  const run = Math.floor((Y + hash(X, Z, s, 42) * 5) / 5), r = hash(X * 4 + s, run, Z, 43); return r < .34 ? 1 + Math.floor(r / .34 * 3) : 0; // 1: 2x2, 2 and 3: a single column
}
const inPillar = (p, s, x, z) => { const [a, b] = CORNER[s]; return p && x >= a && x < a + 2 && z >= b && z < b + 2 && (p === 1 || (x - a === p - 2 && z - b === 0)); };

// How a whole block is put together: a made biome has a plan of its own (plans.js), the ten near the start have none.
const planOf = (X, Y, Z) => { const p = REGIONS[regionAt(X + .5, Y + .3, Z + .5).kind].plan; return p && p.plan !== 'town' && !wonderAt(X, Y, Z) ? p : null; };
const I = (x, z) => z * N + x, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function makeBlock(X, Y, Z) {
  const deck = new Uint8Array(64), lo = new Uint8Array(64), h = new Uint8Array(64), street = new Uint8Array(64), lock = new Uint8Array(64), kind = new Uint16Array(64), lot = new Float32Array(64);
  const up = hasStair(X, Y, Z) ? stairCorner(X, Y, Z) : -1, down = hasStair(X, Y - 1, Z) ? stairCorner(X, Y - 1, Z) : -1;
  const B = { X, Y, Z, deck, lo, h, street, kind, lot, up, down };
  const wonder = wonderAt(X, Y, Z), near = close(X, Y, Z), beside = !wonder && near.some(r => Math.abs(r.X - X) <= 1 && Math.abs(r.Z - Z) <= 1 && r.Y === Y); B.wonder = wonder; const reg = [];
  const plan = planOf(X, Y, Z), below = planOf(X, Y - 1, Z), gx0 = X * N, gz0 = Z * N;
  const pil = [0, 1, 2, 3].map(s => (wonder || plan ? 0 : pillar(X, Y, Z, s))), under = [0, 1, 2, 3].map(s => (below ? 0 : pillar(X, Y - 1, Z, s)));
  // lots: groups of columns that belong to one building
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const gx = X * N + x, gz = Z * N + z, row = Math.floor(gz / 2), a = Math.floor((gx + Math.floor(hash(row, Y, 0, 50) * 3)) / (hash(row, Y, 1, 51) < .5 ? 2 : 3)), i = I(x, z);
    lot[i] = hash(a, Y, row, 52); { const j = lot[i] - .5, k = lot[i] * 13 % 1 - .5; reg[i] = nearest(near, X + (x + .5) / N + j * .7, Y + k * .7, Z + (z + .5) / N + (lot[i] * 29 % 1 - .5) * .7); if (wonder) reg[i] = wonder; kind[i] = reg[i].kind; }
  }
  // fixed things: stairs and pillars
  for (let s = 0; s < 4; s++) for (let z = CORNER[s][1]; z < CORNER[s][1] + 2; z++) for (let x = CORNER[s][0]; x < CORNER[s][0] + 2; x++) {
    const i = I(x, z); if (s === up) { lock[i] = 1; deck[i] = 1; } else if (s === down) { lock[i] = 2; } else if (inPillar(pil[s], s, x, z)) { lock[i] = 3; deck[i] = 1; h[i] = UP; } else if (inPillar(under[s], s, x, z)) deck[i] = 1;
  }
  // what a plan sends up from below needs a top
  B.plan = plan; if (below) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) if (!lock[I(x, z)] && massAt(below, gx0 + x, gz0 + z, Y - 1, hash)) deck[I(x, z)] = 1;
  // streets: a middle square, the stairs' landings, and the cheapest way from the middle to each doorway
  const pave = (x, z) => { street[I(x, z)] = 1; deck[I(x, z)] = 1; };
  for (const [x, z] of [[3, 3], [4, 3], [3, 4], [4, 4]]) pave(x, z);
  const goals = []; for (const s of [up, down]) if (s >= 0) { const x = CORNER[s][0] === 1 ? 3 : 4; pave(x, CORNER[s][1]); pave(x, CORNER[s][1] + 1); goals.push([x, CORNER[s][1] + (CORNER[s][1] === 1 ? 1 : 0)]); }
  const doors = [door(0, X, Y, Z), door(0, X - 1, Y, Z), door(1, X, Y, Z), door(1, X, Y, Z - 1)]; B.doors = doors;
  if (doors[0] >= 0) goals.push([7, doors[0]]); if (doors[1] >= 0) goals.push([0, doors[1]]); if (doors[2] >= 0) goals.push([doors[2], 7]); if (doors[3] >= 0) goals.push([doors[3], 0]);
  for (const g of goals) {
    const cost = new Float32Array(64).fill(1e9), from = new Int8Array(64).fill(-1), done = new Uint8Array(64); cost[I(3, 3)] = 0;
    for (;;) { let c = -1, m = 1e9; for (let i = 0; i < 64; i++) if (!done[i] && cost[i] < m) { m = cost[i]; c = i; } if (c < 0) break; done[c] = 1; if (c === I(...g)) break;
      const cx = c % N, cz = c >> 3; for (const [dx, dz] of DIR) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= N || z >= N) continue; const i = I(x, z); if (lock[i]) continue; const q = m + (street[i] ? .25 : .6 + hash(X * N + x, Y, Z * N + z, 53) * 2.2); if (q < cost[i]) { cost[i] = q; from[i] = c; } } }
    for (let i = I(...g); i >= 0; i = from[i]) pave(i % N, i >> 3);
  }
  // everything else: shafts and buildings
  const hub = i => { const x = i % N, z = i >> 3; return (x === 3 || x === 4) && (z === 3 || z === 4); }, landing = i => { const x = i % N, z = i >> 3; return (x === 3 || x === 4) && [up, down].some(s => s >= 0 && (CORNER[s][0] === 1 ? 3 : 4) === x && (z === CORNER[s][1] || z === CORNER[s][1] + 1)); };
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = I(x, z), k = kind[i], r = hash(Math.floor(lot[i] * 1e6), Y, 0, 54), gx = X * N + x, gz = Z * N + z; if (lock[i]) continue;
    if (wonder) { deck[i] = 1; street[i] = 1; continue; } // a wide square around the wonder
    if (plan) { const p = planAt(plan, gx, gz, Y, r, hash), mass = massAt(plan, gx, gz, Y, hash);
      if (street[i]) { if (hub(i) || landing(i)) continue; if (mass) { lo[i] = 2; h[i] = UP; } else if (hash(Math.floor(lot[i] * 1e6), Y, 1, 56) < p.over[0]) { lo[i] = lot[i] * 57 % 1 < .5 ? p.over[1] : p.over[2]; h[i] = Math.min(5, Math.max(lo[i] + 1, p.rise)); } continue; }
      if (mass) { deck[i] = 1; h[i] = UP; lock[i] = 3; continue; } if (p.air && !deck[i] && !closed2(plan, gx, gz, Y)) continue;
      deck[i] = 1; if (p.air) continue; if (p.lift && p.rise > p.lift) { lo[i] = p.lift; h[i] = p.rise; } else h[i] = Math.max(0, Math.min(beside ? 1 : 5, p.rise)); continue; }
    const f = REGIONS[k], g = reg[i], u = Math.min(.999, Math.max(0, r + g.high * .3)); let rise;
    const v = f.form; if (v === K.stacks || v === K.snows) rise = r < .1 ? 0 : 1 + Math.floor(u * u * (v ? 4 : 5)); else if (v === K.cloisters) rise = r < .5 ? 0 : r < .86 ? 1 + Math.floor((r - .5) * 6) : 5; else if (v === K.terraces) rise = Math.round(drift(gx, Y, gz, 5, 1, 55) * 6.4 - 1.4); else if (v === K.dunes) rise = Math.round(drift(gx, Y, gz, 4, 1, 55) * 5 - 1.2); else if (v === K.cisterns) rise = r < .62 ? 0 : r < .9 ? 1 + Math.floor((r - .62) * 7) : 5; else if (v === K.lanterns) rise = r < .12 ? 0 : 1 + Math.floor(u * 3); else if (v === K.archives) rise = r < .42 ? 0 : u < .6 ? 3 : 5; else if (v === K.glowcaps) rise = r < .72 ? 0 : 1 + Math.floor((r - .72) * 7); else rise = r < .45 ? 0 : 2 + Math.floor(u * 3.9);
    if (street[i]) { // some streets run under buildings
      if (hub(i) || landing(i)) continue; const q = hash(Math.floor(lot[i] * 1e6), Y, 1, 56);
      const [p, a, c] = f.over; if (q < p) { lo[i] = q < p / 2 ? a : c; h[i] = Math.min(5, Math.max(lo[i] + 1, k === K.cloisters ? 0 : rise)); } continue;
    }
    const gap = drift(gx, Y, gz, 9, 6, 57) * .7 + drift(gx, Y, gz, 4, 3, 58) * .3; if (!deck[i] && gap > f.gap + g.open * .1 - (beside ? .16 : 0) && !closed(gx, gz, Y)) continue; // a shaft
    deck[i] = 1; h[i] = Math.max(0, Math.min(beside ? 1 : 5, rise));
  }
  // No pits: any roof you could be stuck on is raised until you can walk or drop off it to a street or a shaft.
  const top = new Float32Array(64).fill(99), seen = new Uint8Array(64), open = [];
  for (let i = 0; i < 64; i++) if (lock[i] !== 3 && !(lock[i] === 1 || lock[i] === 2) && (!deck[i] || street[i] && !h[i])) { top[i] = 0; seen[i] = 1; open.push(i); }
  while (open.length) { let m = 0; for (let k = 1; k < open.length; k++) if (top[open[k]] < top[open[m]]) m = k; const c = open.splice(m, 1)[0], cx = c % N, cz = c >> 3;
    for (const [dx, dz] of DIR) { const x = cx + dx, z = cz + dz, i = I(x, z); if (x < 0 || z < 0 || x >= N || z >= N || seen[i] || lock[i] || h[i] === UP) continue; seen[i] = 1; if (h[i] < top[c]) h[i] = top[c]; top[i] = h[i]; open.push(i); } }
  if (plan) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = I(x, z); if (!seen[i] && !lock[i] && !street[i] && h[i] < UP && !(below && massAt(below, gx0 + x, gz0 + z, Y - 1, hash))) deck[i] = lo[i] = h[i] = 0; } // walled in on every side: a chimney to drop through
  // No traps: a roof you could still be shut in on becomes a chimney to drop through, or an open bit of street.
  { const stuck = new Uint8Array(64).fill(1), q = []; for (let i = 0; i < 64; i++) if (lock[i] !== 1 && lock[i] !== 2 && (!deck[i] || street[i] && !h[i])) { stuck[i] = 0; q.push(i); } while (q.length) { const c = q.pop(); for (const [dx, dz] of DIR) { const x = c % N + dx, z = (c >> 3) + dz, i = I(x, z); if (x < 0 || z < 0 || x >= N || z >= N || !stuck[i] || lock[i] === 1 || lock[i] === 2 || h[i] === UP || deck[c] && h[c] > h[i]) continue; stuck[i] = 0; q.push(i); } }
    for (let i = 0; i < 64; i++) if (stuck[i] && lock[i] !== 1 && lock[i] !== 2 && h[i] < UP) { const x = i % N, z = i >> 3; if (street[i]) lo[i] = h[i] = 0; else if (!(below ? massAt(below, gx0 + x, gz0 + z, Y - 1, hash) : [0, 1, 2, 3].some(s => inPillar(under[s], s, x, z)))) deck[i] = lo[i] = h[i] = 0; } }
  return B;
}

// ---- the city as a whole: blocks made when asked for, and forgotten when far away
export function createCity(limit = 3000) {
  const store = new Map(); let last = null;
  const block = (X, Y, Z) => { if (last && last.X === X && last.Y === Y && last.Z === Z) return last; const k = X + ',' + Y + ',' + Z; let b = store.get(k); if (!b) { b = makeBlock(X, Y, Z); if (store.size > limit) { let n = limit >> 2; for (const q of store.keys()) { store.delete(q); if (!--n) break; } } store.set(k, b); } return (last = b); };
  // Global storeys and columns. Solid: is this 4 m cube filled? Deck: is there a floor under it?
  const C = { block, store,
    solid(gx, gy, gz) { const X = Math.floor(gx / N), Y = Math.floor(gy / UP), Z = Math.floor(gz / N), b = block(X, Y, Z), i = (gz - Z * N) * N + gx - X * N, y = gy - Y * UP; return y < b.h[i] && y >= b.lo[i]; },
    deck(gx, Y, gz) { const X = Math.floor(gx / N), Z = Math.floor(gz / N); return block(X, Y, Z).deck[(gz - Z * N) * N + gx - X * N] === 1; },
    // Height above this block's base of what you'd stand on in a column, looking down from storey y (may be under the block). Whole storeys.
    ground(gx, gy, gz) { for (let y = gy; ; y--) { if (C.solid(gx, y - 1, gz)) return y; if (mod(y, UP) === 0 && C.deck(gx, y / UP, gz)) return y; if (gy - y > 400) return null; } },
  };
  return C;
}

const AIRY = new Set(['towers', 'halls', 'canyon', 'wells', 'bridges', 'steps', 'fields']); // plans with long open drops
// ---- small solid things: rails, low walls, tanks, trees. Also ladders and lamps. Measured in metres from the block's corner.
export function details(city, X, Y, Z) {
  const b = city.block(X, Y, Z); if (b.details) return b.details; const boxes = [], ladders = [], lamps = [], plants = [];
  const gx0 = X * N, gz0 = Z * N, gy0 = Y * UP, r = (x, z, s) => hash(gx0 + x, gy0, gz0 + z, s), T = .14;
  const stairCell = (x, z) => [b.up, b.down].find(s => s >= 0 && x >= CORNER[s][0] && x < CORNER[s][0] + 2 && z >= CORNER[s][1] && z < CORNER[s][1] + 2) ?? -1, taken = new Set();
  // ladders first, so that rails leave room for them
  const want = 3 + Math.floor(hash(X, Y, Z, 60) * 3), tries = []; for (let i = 0; i < 64; i++) for (let d = 0; d < 4; d++) tries.push([hash(gx0 + i, gy0 + d, gz0, 61), i % N, i >> 3, d]); tries.sort((p, q) => p[0] - q[0]);
  for (const [, x, z, d] of tries) { if (ladders.length >= want) break; const u = x + DIR[d][0], w = z + DIR[d][1]; if (u < 0 || w < 0 || u >= N || w >= N) continue; const i = I(x, z), j = I(u, w); if (!b.deck[i] || b.lo[i] || b.lo[j] || stairCell(x, z) >= 0 || stairCell(u, w) >= 0) continue; const lowY = b.h[i], topY = b.h[j]; if (topY <= lowY || topY > 5 || topY - lowY > 4 || lowY > 4 || taken.has(i)) continue; if (b.street[i] && r(x, z, 62) < .3) continue; taken.add(i); ladders.push({ x, z, d, y0: lowY * CELL, y1: topY * CELL }); }
  for (const l of ladders) taken.add((l.z + DIR[l.d][1]) * N + l.x + DIR[l.d][0]);
  b.find = placeFind(city, b, ladders, stairCell, taken);
  const lift = placeLift(city, b, taken), hung = hangings(city, X, Y, Z), hang = hangBoxes(hung); if (lift) boxes.push({ t: 'lift', x0: lift.x - .72, x1: lift.x + .72, z0: lift.z - .72, z1: lift.z + .72, y0: 2.55, y1: 2.75 });
  const laddered = (x, z, dx, dz, y) => ladders.some(l => { const [a, c] = DIR[l.d]; return l.x + a === x && l.z + c === z && -a === dx && -c === dz && l.y1 === y; });
  for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
    const i = I(x, z), k = b.kind[i], rail = REGIONS[k].rail, st = stairCell(x, z); if (st >= 0) continue; const tops = [];
    if (b.deck[i] && (b.lo[i] || !b.h[i])) tops.push(0); if (b.h[i] && b.h[i] < UP) tops.push(b.h[i]);
    for (const s of tops) for (let d = 0; d < 4; d++) { // rails where the next column drops away
      const [dx, dz] = DIR[d], x1 = x + dx, z1 = z + dz, gx = gx0 + x1, gz = gz0 + z1; let drop, forced = false;
      const inside = x1 >= 0 && z1 >= 0 && x1 < N && z1 < N, side = inside ? stairCell(x1, z1) : -1;
      if (side >= 0) { const [cx, cz] = CORNER[side], q = stairSide(side), face = dx === -q && (q > 0 ? x1 === cx + 1 : x1 === cx); if (s === 0 && face) continue; if (s !== 0) continue; if (side === b.up) continue; forced = true; drop = true; }
      else { if (city.solid(gx, gy0 + s, gz)) continue; const g = city.solid(gx, gy0 + s - 1, gz) || s === 0 && city.deck(gx, Y, gz); drop = !g; }
      if (!drop || laddered(x, z, dx, dz, s * CELL)) continue; const group = Math.floor((dx ? gz0 + z : gx0 + x) / 3), rr = hash(group, gy0 + s, d + (dx ? gx : gz) * 4, 63);
      if (!forced && rr > (s === 0 ? .72 : [.35, .6, .5][rail])) continue; const c = CELL, y = s * c, hh = rail === 2 ? .7 : .95, w = rail === 0 ? T : .3;
      boxes.push({ t: 'rail', k, x0: dx > 0 ? (x + 1) * c - w : x * c, x1: dx < 0 ? x * c + w : (x + 1) * c, z0: dz > 0 ? (z + 1) * c - w : z * c, z1: dz < 0 ? z * c + w : (z + 1) * c, y0: y, y1: y + hh, along: dx ? 'z' : 'x', r: r(x, z, 64) });
    }
    const s = tops.at(-1); if (s === undefined || taken.has(i)) continue; const q = r(x, z, 65), px = x * 4 + 1.2 + r(x, z, 66) * 1.6, pz = z * 4 + 1.2 + r(x, z, 67) * 1.6, y = s * 4;
    if (b.wonder) continue; const roof = s > 0, yard = s === 0 && !b.street[i], room = UP * CELL - 1 - y, thing = (t, w, h, o = {}) => (h = Math.min(h, room)) > .4 && boxes.push({ t, k, x0: px - w, x1: px + w, z0: pz - w, z1: pz + w, y0: y, y1: y + h, r: q, ...o }), plant = (t, sz) => plants.push({ t, k, x: px, y, z: pz, s: Math.min(sz, room / 3.2), r: r(x, z, 69) });
    const Q = REGIONS[k], v = Q.stuff; if (Q.made) { dress(Q, { x, z, q, roof, yard, street: b.street[i] && !roof, lo: b.lo[i], thing, plant, plants, boxes, r, k, y, lone: b.h[i] < 4 }); continue; }
    if (b.street[i] && !roof) { if (v === K.terraces && q < .12) plants.push({ t: 'tree', x: x * 4 + .8, y: 0, z: z * 4 + .8, s: .7, r: q }); else if (v === K.glowcaps && q < .3) for (let e = 0; e < 3; e++) plants.push({ t: 'cap', x: x * 4 + .5 + e * .35, y: 0, z: z * 4 + .5 + (e % 2) * .4, s: .22 + r(x + e, z, 70) * .25, r: r(x, z + e, 71) }); else if (v === K.lanterns && q < .16) boxes.push({ t: 'stall', k, x0: x * 4 + .3, x1: x * 4 + 1.3, z0: z * 4 + .3, z1: z * 4 + 1.4, y0: 0, y1: .95, r: r(x, z, 69) }); continue; }
    if (b.lo[i] && !roof) continue;
    if (v === K.stacks) { if (roof && q < .16) thing('tank', .9, 2.3); else if (roof && q < .42) thing('stack', .35, 1.4 + q * 2); else if (yard && q < .2) thing('crate', .6, 1.1); }
    else if (v === K.cloisters) { if (roof && q < .12) thing('block', .8, 1.1); } else if (v === K.terraces) { if (q < (roof ? .42 : .6)) plant('tree', .8 + q * 1.5); }
    else if (v === K.cisterns) { if (yard && q < .3) thing('column', .45, 7 + q * 14, { r: q }); } else if (v === K.lanterns) { if (roof && q < .3) thing('sign', .12, 2.6); else if (yard && q < .4) thing('crate', .5, .9); }
    else if (v === K.snows) { if (roof && q < .3) thing('stack', .35, 1.6); else if (yard && q < .8) plant('pine', 1 + q * 1.5); } else if (v === K.archives) { if (q < .34) thing('books', .5, .5 + q * 3); }
    else if (v === K.glowcaps) { if (q < (yard ? .75 : .5)) plant('cap', .7 + r(x, z, 72) ** 2 * 3); } else if (v === K.works) { if (q < .3) thing('boiler', 1.1, 2.6 + q * 4); else if (roof && q < .5) thing('flue', .5, 4 + q * 5); }
    else if (v === K.dunes) { if (roof && q < .42) thing('dome', 1.7, 1.5, { x0: x * 4 + .3, x1: x * 4 + 3.7, z0: z * 4 + .3, z1: z * 4 + 3.7 }); else if (yard && q < .5) plant('palm', .9 + q); }
  }
  if (b.find) { const f = b.find, F = FINDS[f.i], side = f.turn % 2; if (F.tall) boxes.push({ t: 'find', x0: f.x - F.wide, x1: f.x + F.wide, z0: f.z - F.wide, z1: f.z + F.wide, y0: f.y, y1: f.y + .14 + F.tall });
    if (F.steps) for (let i = 0; i < 7; i++) { const a = -.95 + i * .27, s = f.turn < 2 ? 1 : -1, lo = Math.min(a * s, (a + .27) * s), hi = Math.max(a * s, (a + .27) * s); boxes.push({ t: 'find', x0: f.x + (side ? lo : -.5), x1: f.x + (side ? hi : .5), z0: f.z + (side ? -.5 : lo), z1: f.z + (side ? .5 : hi), y0: f.y, y1: f.y + .36 + i * .22 }); } }
  if (b.wonder) boxes.push({ t: 'wonder', k: b.wonder.kind, x0: 13, x1: 19, z0: 13, z1: 19, y0: 0, y1: 16, r: b.wonder.tint });
  // sloping roofs: only where nothing needs a flat one, with a chimney here and there instead of railings
  { const cell = o => Math.min(7, Math.max(0, Math.floor((o.z0 + o.z1) / 8))) * N + Math.min(7, Math.max(0, Math.floor((o.x0 + o.x1) / 8))), top = o => b.h[cell(o)] && Math.abs(o.y0 - b.h[cell(o)] * CELL) < .3, busy = new Set(taken); for (const o of boxes) if (o.t !== 'rail' && o.t !== 'stack' && top(o)) busy.add(cell(o)); for (const p of plants) { const i = Math.floor(p.z / 4) * N + Math.floor(p.x / 4); if (p.y > 0) busy.add(i); } for (let i = 0; i < 64; i++) if (stairCell(i % N, i >> 3) >= 0) busy.add(i);
    b.pitch = pitch(b, busy); for (let n = boxes.length - 1; n >= 0; n--) { const o = boxes[n], i = cell(o); if (!b.pitch[i] || !top(o)) continue; if (o.t === 'rail') boxes.splice(n, 1); else if (o.t === 'stack') { o.y1 += 1.7; o.high = true; } }
    for (let i = 0; i < 64; i++) if (b.pitch[i] && slope(b.kind[i]) && b.kind[i] !== K.stacks && r(i % N, i >> 3, 614) < .2) { const px = (i % N) * 4 + 1.1 + r(i % N, i >> 3, 615) * 1.8, pz = (i >> 3) * 4 + 1.1 + r(i % N, i >> 3, 616) * 1.8, y = b.h[i] * 4; boxes.push({ t: 'stack', high: true, k: b.kind[i], x0: px - .36, x1: px + .36, z0: pz - .3, z1: pz + .3, y0: y, y1: y + 2.6 + r(i % N, i >> 3, 617) * .9, r: r(i % N, i >> 3, 618) }); } }
  // A house built over a street needs something to stand on: its neighbours, or else posts down to the pavement.
  for (let i = 0; i < 64; i++) { if (!b.lo[i]) continue; const x = i % N, z = i >> 3, s0 = b.lo[i]; if (held(city, gx0 + x, gz0 + z, Y)) continue;
    for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { if (city.solid(gx0 + x + a, gy0 + s0, gz0 + z) || city.solid(gx0 + x, gy0 + s0, gz0 + z + e)) continue; const px = x * 4 + 2 + a * 1.78, pz = z * 4 + 2 + e * 1.78; boxes.push({ t: 'post', k: b.kind[i], x0: px - .14, x1: px + .14, z0: pz - .14, z1: pz + .14, y0: 0, y1: s0 * 4, r: b.lot[i] }); } }
  // water, or something hotter, pouring off edges
  const falls = []; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const i = I(x, z), k = b.kind[i]; const pour = REGIONS[k].pour; if (pour < 0 || !b.deck[i] || b.h[i] || b.street[i] && pour === K.works) continue; for (let d = 0; d < 4; d++) { const [dx, dz] = DIR[d], gx = gx0 + x + dx, gz = gz0 + z + dz; if (r(x, z, 74 + d) > (pour === K.works ? .3 : .4) * (b.plan && AIRY.has(b.plan.plan) ? .45 : 1) || city.solid(gx, gy0, gz) || city.deck(gx, Y, gz) || city.solid(gx, gy0 - 1, gz)) continue; const g = city.ground(gx, gy0 - 1, gz); if (g === null || wet(city, gx, gz, Y, Math.floor(g / UP))) continue; falls.push({ x, z, d, deep: Math.min(88, (gy0 - g) * 4), k: pour, own: k }); } }
  // lamps: on walls beside streets, else on posts
  for (let i = 0; i < 64; i++) { if (!b.street[i]) continue; const x = i % N, z = i >> 3, q = r(x, z, 68); const k = b.kind[i]; if (b.wonder ? (x + z) % 7 || x > 1 && x < 6 && z > 1 && z < 6 : q > REGIONS[k].lamps * (b.plan?.plan === 'warren' ? 1.6 : 1)) continue; let put = false; for (let e = 0; e < 4 && !put; e++) { const d = (e + Math.floor(q * 40)) % 4, [dx, dz] = DIR[d]; if (ladders.some(l => l.x === x && l.z === z && l.d === d)) continue; if (city.solid(gx0 + x + dx, gy0, gz0 + z + dz)) { lamps.push({ x: x * 4 + 2 + dx * 1.62, y: 2.75, z: z * 4 + 2 + dz * 1.62, dx, dz, wall: true, k }); put = true; } } if (!put && (q < (REGIONS[k].odd === 'posts' ? .8 : .12) || b.wonder) && !b.lo[i]) { const ax = q * 50 % 1 < .5 ? .5 : 3.5; lamps.push({ x: x * 4 + ax, y: 3.1, z: z * 4 + .5, dx: 0, dz: 0, wall: false, k }); } }
  return (b.details = { boxes, ladders, lamps, plants, falls, lift, hung, hang });
}

// Would water falling down this column run through a spiral stair?
function wet(city, gx, gz, Y, end) { const X = Math.floor(gx / N), Z = Math.floor(gz / N), x = gx - X * N, z = gz - Z * N, on = s => s >= 0 && x >= CORNER[s][0] && x < CORNER[s][0] + 2 && z >= CORNER[s][1] && z < CORNER[s][1] + 2; for (let y = Y; y >= end; y--) { const b = city.block(X, y, Z); if (on(b.down) || y < Y && on(b.up)) return true; } return false; }
// Does this raised column lean on one that reaches the ground, directly or through its neighbours?
function held(city, gx, gz, Y) { const at = (x, z) => { const X = Math.floor(x / N), Z = Math.floor(z / N), b = city.block(X, Y, Z), i = (z - Z * N) * N + x - X * N; return [b.lo[i], b.h[i]]; }, seen = new Set([gx + ',' + gz]), q = [[gx, gz, ...at(gx, gz)]];
  while (q.length && seen.size < 60) { const [x, z, lo, h] = q.shift(); for (const [a, c] of DIR) { const x1 = x + a, z1 = z + c, k = x1 + ',' + z1; if (seen.has(k)) continue; const [l2, h2] = at(x1, z1); if (Math.min(h, h2) <= Math.max(lo, l2)) continue; if (!l2) return true; seen.add(k); q.push([x1, z1, l2, h2]); } } return false; }
// What stands about in a made biome. Everything solid goes through thing(), so you can bump into it and stand on it.
function dress(Q, o) { const { x, z, q, roof, yard, thing, plant, plants, boxes, r } = o, F = Q.flora, full = { x0: x * 4 + .3, x1: x * 4 + 3.7, z0: z * 4 + .3, z1: z * 4 + 3.7 };
  if (o.street) { if (Q.odd === 'pillars' && !o.lo && q < .22) boxes.push({ t: 'column', k: o.k, x0: x * 4 + .25, x1: x * 4 + 1.05, z0: z * 4 + .25, z1: z * 4 + 1.05, y0: 0, y1: 8 + q * 20, r: q }); else if (q < F.much * .3) plants.push({ t: 'made', k: o.k, x: x * 4 + .7, y: 0, z: z * 4 + .7, s: .4 + r(x, z, 69) * .3, r: r(x, z, 70) }); return; }
  if (o.lo && !roof) return;
  if (roof) { const w = r(x, z, 73); if (w < Q.hats) { if (Q.hat === 'tank') thing('tank', .9, 2.3); else if (Q.hat === 'flue') thing('flue', .5, 4 + q * 5); else if (Q.hat === 'mast') thing('mast', .16, 5 + q * 3); else thing('hat', 1.7, 1.5, { ...full, form: Q.hat }); return; } if (Q.odd === 'orbs' && w < Q.hats + .2) { thing('hat', 1.3, 2.4, { form: 'orb' }); return; } if (q < F.much * .5) plant('made', .7 + r(x, z, 72) * .8); return; }
  if (!yard) return; if (Q.odd === 'crystals' && q > .78) { plants.push({ t: 'made', k: o.k, as: 'crystal', x: x * 4 + 2, y: 0, z: z * 4 + 2, s: .8 + r(x, z, 72) * 1.2, r: r(x, z, 69) }); return; } if (Q.odd === 'orbs' && q > .8) { thing('hat', 1.5, 2.8, { form: 'orb' }); return; } if (Q.odd === 'pillars' && q > .74) { thing('column', .45, 9 + q * 12, { r: q }); return; }
  if (q < F.much) plant('made', .9 + r(x, z, 72) ** 1.5 * 1.9); }

// ---- small finds: about one block in ten hides something. It goes on a spot you can walk, climb or drop to from the
// streets, and prefers roofs and corners over the street itself.
function placeFind(city, b, ladders, stairCell, taken) {
  const { X, Y, Z } = b, usual = hash(X, Y, Z, 100) <= .1; if (b.wonder || !usual && hash(X, Y, Z, 106) > lure(Y)) return null;
  // At the foot of a long drop: how many metres are open above a column. Light stands up from there, so it can be seen from high above.
  const sky = new Map(), open = (i, s) => { const k = i * 8 + s; if (sky.has(k)) return sky.get(k); const gx = X * N + i % N, gz = Z * N + (i >> 3), g = Y * UP + s; let n = 0; for (; n < 18; n++) if (city.solid(gx, g + n, gz) || n && mod(g + n, UP) === 0 && city.deck(gx, (g + n) / UP, gz)) break; sky.set(k, n * 4); return n * 4; };
  const seen = new Set(), q = [], add = (i, s, far, from) => { const k = i * 8 + s; if (!seen.has(k)) { seen.add(k); q.push([i, s, far, from]); } }, stair = i => stairCell(i % N, i >> 3) >= 0;
  for (let i = 0; i < 64; i++) if (b.street[i] && !stair(i)) add(i, 0, 0);
  for (let n = 0; n < q.length; n++) { const [i, s, far] = q[n], x = i % N, z = i >> 3;
    for (const l of ladders) if (l.x === x && l.z === z && l.y0 === s * CELL) add((l.z + DIR[l.d][1]) * N + l.x + DIR[l.d][0], l.y1 / CELL, far + 3, q[n]);
    for (const [dx, dz] of DIR) { const u = x + dx, w = z + dz, j = w * N + u; if (u < 0 || w < 0 || u >= N || w >= N || stair(j) || s < b.h[j] && s >= b.lo[j]) continue; if (b.h[j] && b.h[j] <= s) add(j, b.h[j], far + 1, q[n]); else if (b.deck[j]) add(j, 0, far + 1, q[n]); } }
  let best = null, m = -1; for (const p of q) { const [i, s, far] = p; if (taken.has(i) || s > 4 || b.street[i] && s === 0 || !usual && open(i, s) < 40) continue; const v = Math.min(far, 6) * .3 + (s > 0 ? 1 : 0) + hash(X * N + i, Y * UP + s, Z, 102) * 1.4; if (v > m) { m = v; best = p; } }
  if (!best) return null; const [i, s] = best, list = BY_KIND[hash(X, Y, Z, 103) < .12 ? 10 : b.kind[i] < 10 ? b.kind[i] : REGIONS[b.kind[i]].made % 11]; for (let p = best; p; p = p[3]) taken.add(p[0]); // nothing blocks the way
  const deep = !usual && hash(X, Y, Z, 109) < under(Y) * .6 ? BY_KIND[11] : list, beam = usual ? 0 : open(i, s);
  return { beam, i: deep[Math.floor(hash(X, Y, Z, 104) ** (deep === list ? 1 : .8) * deep.length)], x: (i % N) * CELL + 2, y: s * CELL, z: (i >> 3) * CELL + 2, turn: Math.floor(hash(X, Y, Z, 105) * 4), k: b.kind[i], cell: i, s, way: best };
}

// ---- addresses: a place written so it can be sent to someone
export const place = p => { const w = (v, a, b) => (v < 0 ? b : a) + Math.abs(v), t = ((Math.round(p.yaw / (Math.PI / 8)) % 16) + 16) % 16; return [w(p.X, 'e', 'w'), w(p.Y, 'u', 'd'), w(p.Z, 's', 'n'), 'abcdefgh'[Math.min(7, Math.max(0, Math.floor(p.x / 4)))] + (Math.min(7, Math.max(0, Math.floor(p.z / 4))) + 1) + 'abcdef'[Math.min(5, Math.max(0, Math.floor((p.y + .3) / 4)))] + t.toString(16)].join('-'); };
export function readPlace(text) {
  const m = /([ew])\s*(\d{1,12})[\s-]*([ud])\s*(\d{1,12})[\s-]*([sn])\s*(\d{1,12})(?:[\s-]*([a-h])([1-8])([a-f])([0-9a-f]))?/i.exec(text || ''); if (!m) return null; const s = (l, n, neg) => (l.toLowerCase() === neg ? -n || 0 : +n);
  return { X: s(m[1], m[2], 'w'), Y: s(m[3], m[4], 'd'), Z: s(m[5], m[6], 'n'), cx: m[7] ? 'abcdefgh'.indexOf(m[7].toLowerCase()) : 3, cz: m[8] ? m[8] - 1 : 3, s: m[9] ? 'abcdef'.indexOf(m[9].toLowerCase()) : 0, yaw: m[10] ? parseInt(m[10], 16) * Math.PI / 8 : 0 };
}
// A region's name, from its own numbers.
const FIRST = ['Lower', 'Upper', 'Far', 'Old', 'Quiet', 'Long', 'Second', 'Hollow', 'Leaning', 'Double', 'Late', 'Patient', 'Borrowed', 'Little', 'Nether', 'Unlikely'], ROOT = ['Marrow', 'Pell', 'Osk', 'Tamber', 'Quill', 'Verrin', 'Sorrel', 'Ibble', 'Hask', 'Ondine', 'Corve', 'Lull', 'Perrin', 'Wick', 'Umber', 'Nave', 'Thessel', 'Dray', 'Mothe', 'Aster'];
export function placeName(X, Y, Z) { const g = regionAt(X + .5, Y + .3, Z + .5), p = (l, i) => l[Math.floor(g.name[i] * l.length)]; return p(FIRST, 0) + ' ' + p(ROOT, 1) + ' ' + p(REGIONS[g.kind].word, 2); }
