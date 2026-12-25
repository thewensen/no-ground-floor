// The song search. You carry the first half of a song. One resident, somewhere within a long walk, hums the other half.
// Hum yours to anyone and they tell you which way to go. Every player has their own song. No drawing in this file.
import { hash } from './city.js'; import { locals } from './people.js';
const KEY = 'no-ground-floor-song', SCALE = [0, 2, 4, 7, 9], ROOT = 196, hz = d => ROOT * 2 ** ((SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12), side = (v, a, b) => (v < 0 ? b : a) + Math.abs(v);
export const spot = (X, Y, Z) => `${side(X, 'E', 'W')} ${side(Y, 'U', 'D')} ${side(Z, 'S', 'N')}`;
// Two halves of one song: yours stops on an open note, theirs brings it home.
export function halves(seed) { const h = s => hash(seed, s, 0, 230), part = (s, end, d) => { const out = [], n = 4 + Math.floor(h(s) * 3); for (let i = 0; i < n; i++) { out.push([hz(d), [1, 1, .5, .5, 1.5, 2][Math.floor(h(s + 1 + i) * 6)]]); const step = [-2, -1, -1, 1, 1, 2][Math.floor(h(s + 11 + i) * 6)]; d = Math.max(-1, Math.min(7, d + step)); } out.push([hz(end), 2.5], [0, .8]); return out; }; const start = Math.floor(h(1) * 3) * 2, a = part(20, 2, start), b = part(40, 3, start), c = part(60, 1, 4), d = part(80, 0, start); return { beat: .36 + h(2) * .12, mine: [...a, ...b], theirs: [...c, ...d] }; }
// Who has the other half: a resident a fair walk from where the song came to you. Later songs live further away.
export function partner(city, seed, from, n) { for (let t = 0; t < 400; t++) { const h = s => hash(seed, t, s, 231), a = h(0) * 6.283, r = 5 + Math.min(n, 6) * 2 + h(1) * 4, X = from[0] + Math.round(Math.cos(a) * r), Z = from[2] + Math.round(Math.sin(a) * r), Y = from[1] + (h(2) < .5 ? -1 : 1) * (1 + Math.floor(h(3) * 3)), L = locals(city, X, Y, Z).people; if (L.length) return L[Math.floor(h(4) * L.length)]; } return null; }
// What someone at a block says when you hum to them.
export function clue(o, goal) { const dx = goal.X - o.X, dy = goal.Y - o.Y, dz = goal.Z - o.Z, flat = Math.hypot(dx, dz), up = dy > 0 ? 'higher up' : 'lower down', say = l => l[(o.n + Math.abs(o.X + o.Y * 3 + o.Z * 5)) % l.length], ns = dz > 0 ? 'south' : 'north', ew = dx > 0 ? 'east' : 'west', way = Math.abs(dx) < flat * .38 ? ns : Math.abs(dz) < flat * .38 ? ew : ns + '-' + ew;
  if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) > 60) return 'Never heard it. That song is not from around here.';
  if (!dx && !dy && !dz) return say([`That is ${goal.first}’s song. Right here, on this very street.`, `Oh, ${goal.first} hums that all day. Just around the corner.`]);
  if (flat < 1.5 && Math.abs(dy) < 2) return `That is ${goal.first}’s song. Next door, at ${spot(goal.X, goal.Y, goal.Z)}.`;
  const lvl = dy === 0 ? 'on this level' : Math.abs(dy) === 1 ? (dy > 0 ? 'one level up' : 'one level down') : `${['', '', 'two', 'three', 'four', 'five', 'six'][Math.abs(dy)] || Math.abs(dy)} levels ${dy > 0 ? 'up' : 'down'}`;
  if (flat < 1) return say([`The rest of that comes through the floor. Straight ${dy > 0 ? 'up' : 'down'}, ${lvl}.`, `Same spot, ${lvl}.`]);
  if (flat < 5) return say([`Close. I hear the rest of it at night, from ${side(goal.X, 'E', 'W')} ${side(goal.Z, 'S', 'N')}, ${lvl}.`, `Not far now. ${side(goal.X, 'E', 'W')} ${side(goal.Z, 'S', 'N')}, ${lvl}.`]);
  const mark = Math.abs(dx) > Math.abs(dz) ? side(goal.X, 'E', 'W') : side(goal.Z, 'S', 'N');
  return say([`I know that one. Somebody sings the rest, ${way} of here${dy ? ', ' + up : ''}. Around ${mark}.`, `It goes on after that. You want ${way}${dy ? ' and ' + up : ''}. Try ${side(goal.X, 'E', 'W')} ${side(goal.Z, 'S', 'N')}.`, `Pretty. The ending lives ${way}${dy ? ', ' + up : ''}, near ${mark}.`]); }
export function createSong(city) {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* private window */ } const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { try { localStorage.setItem(KEY, JSON.stringify({ ...s, done: s.done.map(d => ({ ...d, pic: '' })) })); } catch { /* no room */ } } }; let goal = null, tune = null;
  const S = { get on() { return !!s && !s.whole; }, get whole() { return !!s?.whole; }, get known() { return !!s; }, get done() { return s?.done || []; }, get last() { return s?.last || ''; }, get from() { return s?.from; }, get tune() { return tune; }, get goal() { return goal; },
    begin(at, seed = Math.floor(Math.random() * 2 ** 31)) { s = { seed, n: s ? s.n + 1 : 0, from: at, last: '', whole: false, done: s?.done || [] }; keep(); S.find(); },
    find() { if (!s) return; tune = halves(s.seed); goal = partner(city, s.seed, s.from, s.n); },
    // The partner hums the other half until you meet, and the whole song after that.
    hums(o) { if (goal && o.id === goal.id) return { beat: tune.beat, notes: s.whole ? [...tune.mine, ...tune.theirs, [0, 4]] : [...tune.theirs, [0, 3]] }; const d = s?.done.find(q => q.id === o.id); if (d) { const t = halves(d.seed); return { beat: t.beat, notes: [...t.mine, ...t.theirs, [0, 4]] }; } return o.tune; },
    is: o => !!goal && o.id === goal.id, ask(o) { s.last = clue(o, goal); keep(); return s.last; },
    finish(at, pic) { s.whole = true; s.last = ''; s.done.push({ id: goal.id, name: goal.name, seed: s.seed, at, pic }); keep(); } };
  S.find(); return S;
}
