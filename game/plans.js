// How a made biome is put together: not what it looks like, but where its floors, walls, holes and heights are.
// Every plan keeps the promises city.js makes: streets, doorways and stairs are laid first and nothing here may close them.
// A plan is asked about one column of one block. gx, gz: the column in the whole city. x, z: in its block. Y: the floor.
//   mass   the column is solid right through this block, so walls, towers and columns run up through many floors
//   air    no floor here, except where a street needs one
//   rise   storeys of house standing here.  over: [chance, from, to] for a street that runs under something
export const PLANS = ['town', 'towers', 'halls', 'canyon', 'warren', 'fields', 'stilts', 'wells', 'steps', 'rows', 'bridges'];
const mod = (a, n) => ((a % n) + n) % n, tri = (v, n) => { const q = mod(v, n); return Math.min(q, n - q); };
// Open plans still have a whole floor every so often, at the same heights everywhere, so that a fall always lands.
const base = (Y, n = 7) => mod(Y, n) === 3;
// p: { plan, a, b, c } with a, b, c between 0 and 1, the biome's own proportions.
export function massAt(p, gx, gz, Y, hash) {
  const x = mod(gx, 8), z = mod(gz, 8), cx = Math.min(x + 1, 8 - x), cz = Math.min(z + 1, 8 - z), corner = Math.max(cx, cz); // 1 at the seams between blocks, 4 in the middle
  const X = Math.floor((gx + 4) / 8), Z = Math.floor((gz + 4) / 8);
  switch (p.plan) {
    case 'towers': return corner <= (hash(X, Z, 0, 300) < .5 ? 2 : 1) && hash(X, Z, 1, 301) < .9;
    case 'halls': return corner <= 1 && (p.a < .5 || mod(X + Z, 2) === 0);
    case 'canyon': { const [u, U] = p.a < .5 ? [cz, Z] : [cx, X]; return u <= (hash(U, 5, 0, 302) < .5 ? 2 : 1); }
    case 'wells': { const [d] = well(p, gx, gz); return d > 0 && d < 1.6 && mod(Math.floor(gx / 2) + Math.floor(gz / 2), 3) === 0; }
    case 'steps': return mod(Y, 2) === 0 && hill(p, gx, gz) > 5;
    case 'bridges': return corner <= 1 && hash(X, Z, 2, 303) < .3;
    default: return false;
  }
}
// Round wells: how far a column is outside the rim, in columns.
function well(p, gx, gz) { const n = 30 + Math.round(p.b * 10), u = tri(gx - 8, n), w = tri(gz - 8, n), r = 7 + p.a * 5; return [Math.hypot(u + .5, w + .5) - r, r]; }
// Stepped hills, two floors high: how many storeys tall one is at a column.
function hill(p, gx, gz) { const n = 22 + Math.round(p.a * 6), u = tri(gx - 4, n), w = tri(gz - 4, n), d = p.b < .5 ? Math.max(u, w) : u + w > n / 2 ? Math.min(u, w) + 3 : Math.max(u, w); return Math.min(11, Math.floor((p.c < .6 ? d : n / 2 - d) * 1.05) - 1); }
export function planAt(p, gx, gz, Y, r, hash) {
  const x = mod(gx, 8), z = mod(gz, 8), low = r < .3 ? 0 : 1 + Math.floor((r - .3) * 3);
  switch (p.plan) {
    case 'towers': return base(Y) ? { rise: r < .75 ? 0 : 1 + Math.floor((r - .75) * 8), over: [.1, 2, 3] } : { air: true, rise: 0, over: [.12, 1, 2] };
    case 'halls': { const n = p.b < .5 ? 3 : 2, q = mod(Y, n); return q === 0 ? { rise: r < .9 ? 0 : 1, over: [0, 1, 1] } : { air: true, rise: 0, over: [0, 1, 1] }; }
    case 'canyon': return base(Y, 6) ? { rise: r < .6 ? 0 : 1, over: [.1, 1, 2] } : { air: r > .12, rise: 1, over: [.16, 1, 2] };
    case 'warren': return { rise: 3 + Math.floor(r * 2.99), over: [.93, 1, 2], air: r > .95 };
    case 'fields': return mod(Y, 2) === 0 ? { rise: r < .9 ? 0 : 1, over: [0, 1, 1] } : { air: true, rise: 0, over: [.05, 1, 2] };
    case 'stilts': return { lift: r < .55 ? 2 + Math.floor(r * 100) % 2 : 0, rise: r < .55 ? 5 : 0, air: r > .8, over: [.5, 2, 3] };
    case 'wells': { const [d, R] = well(p, gx, gz); return d < 0 ? { air: !base(Y), rise: 0, over: [0, 1, 1] } : { rise: d < 1.6 ? 0 : Math.max(0, 5 - Math.floor((d - 1.6) / 2)) + (r < .3 ? -1 : 0), over: [.2, 1, 2] }; }
    case 'steps': { const t = hill(p, gx, gz); return mod(Y, 2) === 0 ? { rise: Math.max(0, Math.min(5, t)), over: [t > 2 ? .8 : 0, 1, 2] } : t > 5 ? { rise: Math.max(0, t - 6), over: [t > 8 ? .8 : 0, 1, 2] } : { air: true, rise: 0, over: [0, 1, 1] }; }
    case 'rows': { const v = p.a < .5 ? z : x, bar = v === 0 || v === 7 || v === 2 || v === 5; return bar ? { rise: 4 + (hash(Math.floor((p.a < .5 ? gz : gx) / 2), Y, 0, 304) < .5 ? 1 : 0), over: [.7, 1, 1] } : { rise: 0, air: r > .75, over: [0, 1, 1] }; }
    case 'bridges': return base(Y, 5) ? { rise: 0, over: [0, 1, 1] } : { air: true, rise: 0, over: [.45, 1, 1] };
  }
  return null;
}
