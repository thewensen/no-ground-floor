// How you move: walking, jumping, ladders, spiral stairs and falling. No drawing, so tests can play it.
import { N, CELL, UP, SIZE, RISE, CORNER, details, stairHeights, stairSide } from './city.js';
import { REGIONS } from './regions.js'; import { under } from './deep.js';
const R = .32, TALL = 1.72, STEP = .56, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const EYE = 1.6, FASTEST = 46;
export function createBody(city) {
  const me = { X: 0, Y: 0, Z: 0, x: 16, y: 0, z: 16, vx: 0, vy: 0, vz: 0, ground: false, climb: false, from: 0, stride: 0, coyote: 0 }; let near = [], tall = TALL;
  const heights = []; // stair surfaces under and over a point, in this block's metres
  const stairs = (x, z) => { heights.length = 0; const b = city.block(me.X, me.Y, me.Z); for (const [s, base] of [[b.up, 0], [b.down, -RISE]]) { if (s < 0) continue; const dx = x - CORNER[s][0] * 4 - 4, dz = z - CORNER[s][1] * 4 - 4; if (Math.abs(dx) < 4 && Math.abs(dz) < 4) for (const h of stairHeights(dx, dz, stairSide(s))) heights.push(h + base); } if (me.y > RISE - 3) { const u = city.block(me.X, me.Y + 1, me.Z); if (u.up >= 0) { const s = u.up, dx = x - CORNER[s][0] * 4 - 4, dz = z - CORNER[s][1] * 4 - 4; if (Math.abs(dx) < 4 && Math.abs(dz) < 4) for (const h of stairHeights(dx, dz, stairSide(s))) heights.push(h + RISE); } } return heights; };
  function gather(reach) { // every solid thing close by
    near = []; const { x, y, z } = me, gx0 = me.X * N, gy0 = me.Y * UP, gz0 = me.Z * N, c0 = Math.floor((x - reach) / 4), c1 = Math.floor((x + reach) / 4), d0 = Math.floor((z - reach) / 4), d1 = Math.floor((z + reach) / 4), s0 = Math.floor((y - reach) / 4), s1 = Math.floor((y + TALL + reach) / 4);
    for (let c = c0; c <= c1; c++) for (let d = d0; d <= d1; d++) for (let s = s0; s <= s1; s++) { if (city.solid(gx0 + c, gy0 + s, gz0 + d)) near.push({ x0: c * 4, x1: c * 4 + 4, y0: s * 4, y1: s * 4 + 4, z0: d * 4, z1: d * 4 + 4 }); if (((s + 600) % UP) === 0 || ((s + 601) % UP) === 0) { const L = Math.round((s % UP === 0 ? s : s + 1) / UP); if (city.deck(gx0 + c, me.Y + L, gz0 + d)) { const X = Math.floor(c / N), Z = Math.floor(d / N), k = city.block(me.X + X, me.Y + L, me.Z + Z).kind[(d - Z * N) * N + c - X * N]; near.push({ x0: c * 4, x1: c * 4 + 4, y0: L * RISE - REGIONS[k].thick, y1: L * RISE, z0: d * 4, z1: d * 4 + 4 }); } } }
    for (let i = Math.floor((x - reach) / SIZE); i <= Math.floor((x + reach) / SIZE); i++) for (let k = Math.floor((z - reach) / SIZE); k <= Math.floor((z + reach) / SIZE); k++) for (let j = Math.floor((y - reach) / RISE); j <= Math.floor((y + TALL + reach) / RISE) + (under(me.Y + 1) > 0 || under(me.Y + 2) > 0 ? 1 : 0); j++) { const ox = i * SIZE, oy = j * RISE, oz = k * SIZE, D = details(city, me.X + i, me.Y + j, me.Z + k), b = city.block(me.X + i, me.Y + j, me.Z + k);
      for (const o of D.boxes) if (o.x0 + ox < x + reach && o.x1 + ox > x - reach && o.z0 + oz < z + reach && o.z1 + oz > z - reach && o.y0 + oy < y + TALL + reach && o.y1 + oy > y - reach) near.push({ x0: o.x0 + ox, x1: o.x1 + ox, y0: o.y0 + oy, y1: o.y1 + oy, z0: o.z0 + oz, z1: o.z1 + oz });
      if (D.hang.length) for (const o of D.hang) if (o.x0 + ox < x + reach && o.x1 + ox > x - reach && o.z0 + oz < z + reach && o.z1 + oz > z - reach && o.y0 + oy < y + TALL + reach && o.y1 + oy > y - reach) near.push({ x0: o.x0 + ox, x1: o.x1 + ox, y0: o.y0 + oy, y1: o.y1 + oy, z0: o.z0 + oz, z1: o.z1 + oz });
      if (j > Math.floor((y + TALL + reach) / RISE)) continue;
      if (b.up >= 0) { const a = CORNER[b.up][0] * 4 + 4 + ox, c = CORNER[b.up][1] * 4 + 4 + oz; near.push({ x0: a - .5, x1: a + .5, y0: oy, y1: oy + RISE + 1, z0: c - .5, z1: c + .5 }); } }
  }
  const hit = (x, y, z, h = tall) => { for (const o of near) if (x + R > o.x0 && x - R < o.x1 && z + R > o.z0 && z - R < o.z1 && y + h > o.y0 && y < o.y1 - 1e-6) return o; return null; };
  const stairBlock = (x, y, z) => stairs(x, z).some(h => h > y + STEP && h - .5 < y + tall && h > .05 - RISE);
  function slide(ax, d) { // one axis at a time, stepping up small things
    if (!d) return; const was = me[ax]; me[ax] += d; let o = hit(me.x, me.y, me.z);
    if (o && (me.ground || me.climb) && o.y1 - me.y <= STEP && !hit(me.x, o.y1, me.z)) { me.y = o.y1; o = null; }
    if (!o && stairBlock(me.x, me.y, me.z) && !(((me[ax] = was), stairBlock(me.x, me.y, me.z)))) { me['v' + ax] = 0; return; } if (!o) { me[ax] = was + d; return; }
    const lo = o[ax + '0'], hi = o[ax + '1'], q = d > 0 ? lo - R - 1e-4 : hi + R + 1e-4; me[ax] = d > 0 ? Math.max(was, Math.min(was + d, q)) : Math.min(was, Math.max(was + d, q)); if (hit(me.x, me.y, me.z)) me[ax] = was; me['v' + ax] = 0;
  }
  const ladder = (fx, fz) => { for (const dy of [0, -1]) { const D = details(city, me.X, me.Y + dy, me.Z); for (const l of D.ladders) { const [a, c] = DIR[l.d], wx = l.x * 4 + 2 + a * 2, wz = l.z * 4 + 2 + c * 2, y0 = l.y0 + dy * RISE, y1 = l.y1 + dy * RISE, away = (wx - me.x) * a + (wz - me.z) * c, side = Math.abs(a ? me.z - wz : me.x - wx); if (away > -.1 && away < .62 && side < .55 && me.y > y0 - .1 && me.y < y1 + .02) return { a, c, y1, push: fx * a + fz * c }; } } return null; };
  // A wall to climb with bare hands: the one you push into, or the one you already hang on.
  const wall = (fx, fz) => { const at = (a, c, over) => near.some(o => me.x + a * .14 + R > o.x0 && me.x + a * .14 - R < o.x1 && me.z + c * .14 + R > o.z0 && me.z + c * .14 - R < o.z1 && me.y + tall > o.y0 && o.y1 > me.y + over), ways = [[Math.sign(fx), 0, Math.abs(fx)], [0, Math.sign(fz), Math.abs(fz)]].sort((p, q) => q[2] - p[2]); gather(1.2);
    for (const [a, c, k] of ways) if (k > (me.hang ? .3 : .6) && at(a, c, me.climb ? .01 : STEP)) { me.hang = [a, c]; return { a, c, push: k, wall: true }; } if (me.hang && me.climb && at(...me.hang, .01)) return { a: me.hang[0], c: me.hang[1], push: fx * me.hang[0] + fz * me.hang[1], wall: true }; me.hang = null; return null; };
  function rebase() { let moved = false; const f = (p, P, s) => { const n = Math.floor(me[p] / s + (p === 'y' ? 1e-3 : 0)); if (n) { me[P] += n; me[p] -= n * s; moved = true; if (p === 'y') me.from -= n * s; } }; f('x', 'X', SIZE); f('y', 'Y', RISE); f('z', 'Z', SIZE); return moved; }
  // One step. wish: direction to move in the world, length 0 to 1. Returns what happened.
  // can: what the resident you are is good at. hold: is the jump button held down?
  me.step = (dt, wish, jump, run = 1, can = '', hold = false) => {
    const ev = { land: 0, step: false, moved: false }; const parts = Math.max(1, Math.ceil(Math.max(Math.abs(me.vy), Math.hypot(me.vx, me.vz) * .9, 8) * dt / .3)), h = dt / parts, reach = 1.2;
    const floats = can === 'float' && hold && !me.ground && !me.climb, speed = 5.4 * (floats ? 1.7 : can === 'slide' && me.ground ? run * 1.75 : run), tx = wish.x * speed, tz = wish.z * speed; const L = !(me.vy < -9) && (ladder(wish.x, wish.z) || (can === 'climb' || can === 'crawl') && wall(wish.x, wish.z)), was = me.climb; me.climb = !!L && (L.push > .25 || was || (!me.ground && me.vy < 1)) && !jump;
    const k = 1 - Math.exp(-dt * (me.ground ? 13 : me.climb ? 16 : 2.6)); me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k; if (can === 'crawl' && was && !L && me.vy > 0) { me.vy = 4.8; me.vx = wish.x * 3.4; me.vz = wish.z * 3.4; } // slow climbers get a push over the top
    if (me.climb) { if (me.ground && L.push < .25) me.climb = false; else { me.vy = L.push > .2 ? (can === 'crawl' ? 2.9 : L.wall ? 5.2 : 3.7) : L.push < -.2 && !me.ground ? -3.7 : 0; me.from = me.y; if (L.push < .2) { me.vx *= .2; me.vz *= .2; } } }
    if (jump && (me.ground || me.coyote > 0 || was)) { me.vy = can === 'leap' && !was ? 17 : 6.9; me.ground = false; me.coyote = 0; ev.jump = true; if (was && !me.ground && L) { me.vx = -L.a * 3; me.vz = -L.c * 3; } }
    for (let p = 0; p < parts; p++) {
      gather(reach); slide('x', me.vx * h); slide('z', me.vz * h); const g0 = me.ground; if (!me.climb) { me.vy = Math.max(-FASTEST, me.vy - 18.5 * h); if (floats && me.vy < -3.4) { me.vy += (-3.4 - me.vy) * (1 - Math.exp(-h * 9)); me.from = me.y; } }
      const y0 = me.y; let y1 = y0 + me.vy * h, landed = false;
      if (me.vy > 0) { const o = hit(me.x, y1, me.z); if (o) { y1 = Math.max(y0, Math.min(y1, o.y0 - TALL - 1e-4)); me.vy = 0; } }
      else { let floor = -1e9; for (const o of near) if (me.x + R > o.x0 && me.x - R < o.x1 && me.z + R > o.z0 && me.z - R < o.z1 && o.y1 <= y0 + .02 && o.y1 > floor) floor = o.y1; for (const s of stairs(me.x, me.z)) if (s <= y0 + (g0 ? STEP : .12) && s > floor) floor = s; if (y1 <= floor || (g0 && !me.climb && y0 - floor < .5)) { y1 = floor; landed = true; } }
      me.y = y1; if (landed) { if (!g0) { ev.land = Math.max(ev.land, me.from - me.y); } me.vy = 0; me.from = me.y; me.coyote = .1; } else me.from = Math.max(me.from, me.y); me.ground = landed; if (rebase()) ev.moved = true;
    }
    if (!me.ground) me.coyote -= dt; if (me.ground || me.climb) { me.stride += me.climb ? Math.abs(me.vy) * dt : Math.hypot(me.vx, me.vz) * dt; if (me.stride > (me.climb ? .8 : 1.9)) { me.stride = 0; ev.step = true; } } return ev;
  };
  // One step as a bird: straight along v, sliding off whatever is in the way. Nothing pulls you down.
  me.fly = (dt, v, room = .3) => { const parts = Math.max(1, Math.ceil(Math.hypot(v[0], v[1], v[2]) * dt / .25)), h = dt / parts; let bump = false; tall = room; { gather(1.2 + room); const o = room > .3 && hit(me.x, me.y, me.z); if (o) tall = room = .3; } me.climb = false; me.ground = false; me.vx = v[0]; me.vy = v[1]; me.vz = v[2]; for (let p = 0; p < parts; p++) { gather(1.2 + room); slide('x', me.vx * h); slide('z', me.vz * h); const y0 = me.y, y1 = y0 + me.vy * h; let stop = hit(me.x, y1, me.z, room); if (!stop) for (const s of stairs(me.x, me.z)) if (y1 < s && y0 + room > s - .5) stop = true; if (stop) { bump = true; if (me.vy < 0) me.ground = true; me.vy = 0; } else me.y = y1; me.from = me.y; rebase(); } gather(2.2); tall = TALL; return bump; };
  me.settle = () => { rebase(); me.from = me.y; gather(2.2); };
  // Is there room for a bird here? For keeping the view out of walls.
  me.open = (x, y, z) => { for (const o of near) if (x > o.x0 - .15 && x < o.x1 + .15 && z > o.z0 - .15 && z < o.z1 + .15 && y > o.y0 - .15 && y < o.y1 + .15) return false; return true; };
  // Back on two legs: find the nearest spot with room to stand up in.
  me.fit = () => { gather(3); for (const r of [0, .35, .7]) for (const dy of [0, -.4, -.8, -1.2, -1.6, .4, .8]) for (const [a, c] of r ? [...DIR, [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]] : [[0, 0]]) if (!hit(me.x + a * r, me.y + dy, me.z + c * r) && !stairBlock(me.x + a * r, me.y + dy, me.z + c * r)) { me.x += a * r; me.y += dy; me.z += c * r; me.from = me.y; me.vy = Math.min(0, me.vy); rebase(); return true; } me.stand(me.X, me.Y, me.Z, Math.max(0, Math.min(7, Math.floor(me.x / 4))), Math.max(0, Math.min(7, Math.floor(me.z / 4))), Math.max(0, Math.min(5, Math.floor(me.y / 4)))); return false; };
  // Stand somewhere: a column of a block, on the first floor at or under storey s.
  me.stand = (X, Y, Z, cx, cz, s = 0) => { if (city.block(X, Y, Z).wonder && cx > 2 && cx < 5 && cz > 2 && cz < 5) cz = 1; // never inside a wonder
    let g = city.ground(X * N + cx, Y * UP + s, Z * N + cz); Object.assign(me, { X, Y, Z, x: cx * 4 + 2, y: (g - Y * UP) * 4, z: cz * 4 + 2, vx: 0, vy: 0, vz: 0, ground: true, climb: false }); const b = city.block(X, Y, Z); if (s === 0 && b.lo[cz * N + cx] === 0 && b.h[cz * N + cx]) me.y = b.h[cz * N + cx] * 4; me.from = me.y; rebase(); };
  return me;
}
