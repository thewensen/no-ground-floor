// What changes on the way down. Nothing here moves a street or a house, so every address stays where it is.
// Under the start: daylight, then night with light in the cracks, then light from below. After that, morning again, and so on for ever.
import { START, RISE, N, UP, CORNER, hash, details } from './city.js'; import { REGIONS } from './regions.js';
export const TURN = 58; // blocks from one morning down to the next, about 1.4 km
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const below = Y => (START[1] - Y) * RISE; // metres under where everyone starts
const into = Y => { const b = below(Y); return b <= 0 ? 0 : b % (TURN * RISE); }; // metres since the last morning
export const dusk = Y => { const b = into(Y); return smooth(110, 300, b) * (1 - smooth(1060, 1260, b)); }; // the light goes, and things begin to glow
export const under = Y => { const b = into(Y); return smooth(480, 760, b) * (1 - smooth(980, 1180, b)); }; // the light comes back, from below
export const morning = Y => START[1] - Math.floor((START[1] - Y) / TURN) * TURN; // the level of the last daylight above a deep place
export const lure = Y => (below(Y) < 40 ? 0 : .1 + .2 * dusk(Y)); // how many blocks try to have a lit landing at the foot of a drop
export function sink(air, Y) { const d = dusk(Y), u = under(Y); if (!d) return air; const mix = (c, t, k) => c.map((v, i) => v + (t[i] - v) * k), g = c => { const m = (c[0] + c[1] + c[2]) / 3; return c.map(v => m + (v - m) * .5); };
  const lo1 = mix([.02, .17, .22], g(air[1]).map(v => v * .22), .3), hi1 = [.022, .040, .095];
  air[0] = mix(mix(air[0], hi1, d), [.045, .020, .075], u); air[1] = mix(mix(air[1], lo1, d), [1.30, .50, .30], u); air[2] = mix(air[2], [0, 0, 0], d); air[3] = air[3] + (1 - air[3]) * d; air[4] = mix(mix(air[4], [1.25, .74, .34], d), [.55, .85, 1.0], u); return air; }
const stairs = (b, x, z) => [b.up, b.down].some(s => s >= 0 && x >= CORNER[s][0] && x < CORNER[s][0] + 2 && z >= CORNER[s][1] && z < CORNER[s][1] + 2);
// What hangs from the undersides of this block's floors: whole houses upside down, and room for roots. Metres go down from the floor, so y is below 0.
export function hangings(city, X, Y, Z) {
  if (!dusk(Y)) return []; const b = city.block(X, Y, Z), un = under(Y), out = [], gx = X * N, gy = Y * UP, gz = Z * N;
  for (let i = 0; i < 64; i++) { const x = i % N, z = i >> 3; if (!b.deck[i] || city.solid(gx + x, gy - 1, gz + z) || stairs(b, x, z)) continue; const r = hash(gx + x, gy, gz + z, 260); let room = 0; while (room < 7 && !city.solid(gx + x, gy - 1 - room, gz + z) && !(room === 6 && city.deck(gx + x, Y - 1, gz + z))) room++;
    const t = REGIONS[b.kind[i]].thick, house = room > 5 && r < un * .42 ? 1 + Math.floor(r / .42 * 2.99) : 0; out.push({ i, x, z, r, room, t, house, foot: -t - house * 4 }); }
  return out; }
// Their solid parts. The eaves stick out far enough to land on.
export const hangBoxes = L => L.filter(h => h.house).flatMap(({ x, z, t, foot, r }) => { const a = x * 4, c = z * 4; return [{ x0: a + .12, x1: a + 3.88, z0: c + .12, z1: c + 3.88, y0: foot, y1: -t }, { x0: a - .52, x1: a + 4.52, z0: c - .52, z1: c + 4.52, y0: foot - .1, y1: foot + .15 }, { x0: a + 1, x1: a + 3, z0: c + 1, z1: c + 3, y0: foot - 1.8 - r * 2, y1: foot }]; });
// A lift back to daylight stands in about three of ten deep blocks, in a yard beside a street if there is one, else in a corner of the street.
export function placeLift(city, b, taken) {
  const { X, Y, Z } = b; if (b.wonder || dusk(Y) < .02 || hash(X, Y, Z, 107) > .32) return null; let best = null, m = 99;
  for (let i = 0; i < 64; i++) { const x = i % N, z = i >> 3; if (!b.deck[i] || b.h[i] || taken.has(i) || stairs(b, x, z)) continue; const hub = (x === 3 || x === 4) && (z === 3 || z === 4), st = b.street[i]; if (hub) continue;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz], d) => { const u = x + dx, w = z + dz; if (u < 0 || w < 0 || u >= N || w >= N) return; const j = w * N + u; if (!b.street[j] || !b.deck[j] || b.h[j] && !b.lo[j] || stairs(b, u, w)) return; const v = hash(X * N + x, Y * 4 + d, Z * N + z, 108) + (st ? 5 : 0); if (v < m) { m = v; best = { i, dx, dz, x: x * 4 + 2 + (st ? (dx ? -dx * 1.2 : (i & 1 ? 1.2 : -1.2)) : 0), z: z * 4 + 2 + (st ? (dz ? -dz * 1.2 : (i & 1 ? 1.2 : -1.2)) : 0), street: !!st }; } }); }
  if (!best) return null; taken.add(best.i); let high = 0; while (high < UP && !city.solid(X * N + best.i % N, Y * UP + high, Z * N + (best.i >> 3))) high++; best.high = high === UP && !city.deck(X * N + best.i % N, Y + 1, Z * N + (best.i >> 3)) ? 9 : high * 4 - (high === UP ? .3 : 0); return best; }
const AROUND = []; for (let j = 0; j >= -2; j--) for (let i = -4; i <= 4; i++) for (let k = -4; k <= 4; k++) AROUND.push([i, j, k, Math.hypot(i * 32, k * 32) + (j ? 20 - j * 26 : 0)]); AROUND.sort((a, b) => a[3] - b[3]);
// The nearest lift, on this level if it can be: { X, Y, Z, x, z }.
export function liftNear(city, X, Y, Z) { for (const [i, j, k] of AROUND) { if (hash(X + i, Y + j, Z + k, 107) > .32) continue; const q = details(city, X + i, Y + j, Z + k).lift; if (q) return { X: X + i, Y: Y + j, Z: Z + k, x: q.x, z: q.z }; } return null; }
// What people do for a living down there.
const NIGHT = ['paints the cracks so they glow', 'walks other people’s shadows', 'collects the dark in jars', 'reads letters by their own light', 'listens at the walls', 'counts what falls past', 'feeds whatever lives in the pipes', 'sells candles to the moths', 'waits for yesterday’s echo'];
const DEEP = ['dusts the ceilings, which are floors', 'has lost their head slightly', 'tells the houses which way is up', 'keeps the light from leaking upward', 'rents rooms to rain', 'walks the long way round gravity', 'was here before there was a here', 'catches hats from a kilometre up', 'practises falling, slowly'];
export const oddJob = (Y, r) => { const u = under(Y), d = dusk(Y); return r < u * .85 ? DEEP[Math.floor(r / .85 * DEEP.length)] : r < d * .8 ? NIGHT[Math.floor(r / .8 * NIGHT.length)] : null; };
// Where a lift comes out: the street near there with the longest views, looking the way you can see furthest. { X, Y, Z, cx, cz, yaw }
export function landing(city, X, Y, Z) { let best = null, m = -1; for (let i = -1; i <= 1; i++) for (let k = -1; k <= 1; k++) { const b = city.block(X + i, Y, Z + k); if (b.wonder) continue; for (let c = 0; c < 64; c++) { if (!b.street[c] || !b.deck[c] || b.h[c] || b.lo[c] || stairs(b, c % N, c >> 3)) continue; const gx = (X + i) * N + c % N, gz = (Z + k) * N + (c >> 3), gy = Y * UP; let sum = 0, far = 0, way = 0; if (city.solid(gx, gy + 2, gz)) continue;
      for (let a = 0; a < 16; a += 2) { const dx = Math.sin(a * Math.PI / 8), dz = Math.cos(a * Math.PI / 8); let r = 1; for (; r < 14; r++) { const u = gx + Math.round(dx * r), w = gz + Math.round(dz * r); if (city.solid(u, gy, w) || city.solid(u, gy + 1, w)) break; } sum += r; if (r > far) { far = r; way = a; } } let up = 0; while (up < 6 && !city.solid(gx, gy + up, gz)) up++; const v = sum + far * 2 + up * 3 + (city.deck(gx, Y + 1, gz) ? 0 : 12); if (v > m) { m = v; best = { X: X + i, Y, Z: Z + k, cx: c % N, cz: c >> 3, yaw: way }; } } }
  return best; }
