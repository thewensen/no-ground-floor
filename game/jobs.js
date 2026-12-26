// What a resident can do for you once you are them. The thing they carry decides it, so you can tell from a distance.
// Also the hidden doors, which only lantern light shows. No drawing in this file.
import { N, CORNER, SIZE, RISE, hash, details, wondersFrom } from './city.js';
export const CAN = {
  climb: { can: 'Climbs any wall', touch: 'Walk into a wall to climb it.', keys: 'Walk into a wall to climb it.' },
  leap: { can: 'Leaps over houses', touch: 'Jump goes sky high.', keys: 'Space: jump sky high.' },
  float: { can: 'Floats down', touch: 'Jump off something, then hold Jump to float.', keys: 'Jump off something, then hold Space to float.' },
  slide: { can: 'Slides along streets', touch: 'Run, and you slide twice as fast.', keys: 'Run, and you slide twice as fast.' },
  light: { can: 'Lights the dark', touch: 'Your light shows hidden doors on the walls. Walk into one.', keys: 'Your light shows hidden doors on the walls. Walk into one.' },
  guide: { can: 'Knows the way', touch: 'Follow the sign to a wonder you have not seen.', keys: 'Follow the sign to a wonder you have not seen.' },
};
const BY_PROP = ['climb', 'leap', 'float', 'light', 'guide', 'slide', 'float']; // nothing, broom, basket, lantern, books, bucket, umbrella
export const gift = o => (o && !o.bird ? BY_PROP[o.now ?? o.look.prop] : '');
// The hidden door of a block, or null: { x, z } on the wall at street level, (dx, dz) pointing into the wall.
export function secret(city, X, Y, Z) {
  const b = city.block(X, Y, Z); if (b.secret !== undefined) return b.secret; b.secret = null; if (b.wonder || hash(X, Y, Z, 210) > .3) return null;
  const D = details(city, X, Y, Z), stair = (x, z) => [b.up, b.down].some(s => s >= 0 && x >= CORNER[s][0] && x < CORNER[s][0] + 2 && z >= CORNER[s][1] && z < CORNER[s][1] + 2); let m = 2;
  for (let i = 0; i < 64; i++) { const x = i % N, z = i >> 3; if (!b.street[i] || !b.deck[i] || stair(x, z)) continue; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz], d) => {
    if (!city.solid(X * N + x + dx, Y * 6, Z * N + z + dz) || x + dx < 0 || z + dz < 0 || x + dx >= N || z + dz >= N || D.ladders.some(l => l.x === x && l.z === z && l.d === d) || D.lamps.some(l => l.wall && l.dx === dx && l.dz === dz && Math.floor(l.x / 4) === x && Math.floor(l.z / 4) === z)) return;
    const wx = x * 4 + 2 + dx * 2, wz = z * 4 + 2 + dz * 2, cx = wx - dx * .8, cz = wz - dz * .8; if (D.boxes.some(o => o.y0 < 2.4 && o.y1 > .1 && o.x1 > cx - 1.1 && o.x0 < cx + 1.1 && o.z1 > cz - 1.1 && o.z0 < cz + 1.1)) return;
    const h = hash(X * N + x, Y * 6 + d, Z * N + z, 211); if (h < m) { m = h; b.secret = { X, Y, Z, x: wx, z: wz, dx, dz, id: `${X},${Y},${Z}` }; } }); }
  return b.secret;
}
// Where it leads: the foot of a wonder some way off, more often below than above. The same door always leads to the same place.
export function beyond(q) { const h = s => hash(q.X, q.Y, q.Z, 212 + s), a = h(0) * 6.283, x = q.X + Math.round(Math.cos(a) * 14), y = q.Y - Math.round(h(1) * 14 - 3), z = q.Z + Math.round(Math.sin(a) * 14); return wondersFrom(x, y, z)[0]; }
// The nearest wonder that has not been seen. Going down is easy, so those above count as further away.
export function wayTo(X, Y, Z, seen) { const far = w => Math.hypot((w.X - X) * SIZE, (w.Y - Y) * RISE * (w.Y > Y ? 2.5 : 1), (w.Z - Z) * SIZE); return wondersFrom(X, Y, Z).sort((a, b) => far(a) - far(b)).find(w => !seen(w.kind < 10 ? 'w' + w.kind : 'v' + w.key)) || null; }
