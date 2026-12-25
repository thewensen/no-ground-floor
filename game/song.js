// The song search. You carry the first half of a song. One resident, a short walk away and never above you, hums the other half.
// Hum yours to anyone and they tell you where; from then on a sign shows the way. Every player has their own song. No drawing in this file.
import { hash } from './city.js'; import { locals } from './people.js';
const KEY = 'no-ground-floor-song', SCALE = [0, 2, 4, 7, 9], ROOT = 196, hz = d => ROOT * 2 ** ((SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5)) / 12);
// Two halves of one song: yours stops on an open note, theirs brings it home.
export function halves(seed) { const h = s => hash(seed, s, 0, 230), part = (s, end, d) => { const out = [], n = 4 + Math.floor(h(s) * 3); for (let i = 0; i < n; i++) { out.push([hz(d), [1, 1, .5, .5, 1.5, 2][Math.floor(h(s + 1 + i) * 6)]]); const step = [-2, -1, -1, 1, 1, 2][Math.floor(h(s + 11 + i) * 6)]; d = Math.max(-1, Math.min(7, d + step)); } out.push([hz(end), 2.5], [0, .8]); return out; }; const start = Math.floor(h(1) * 3) * 2, a = part(20, 2, start), b = part(40, 3, start), c = part(60, 1, 4), d = part(80, 0, start); return { beat: .36 + h(2) * .12, mine: [...a, ...b], theirs: [...c, ...d] }; }
// Who has the other half: a resident a short walk from where the song came to you, on the same level or below, because dropping is easy. Later songs live a little further away.
export function partner(city, seed, from, n) { for (let t = 0; t < 400; t++) { const h = s => hash(seed, t, s, 231), a = h(0) * 6.283, r = 2 + Math.min(n, 5) * .8 + h(1) * 1.6, X = from[0] + Math.round(Math.cos(a) * r), Z = from[2] + Math.round(Math.sin(a) * r), Y = from[1] - Math.floor(h(3) * 3), L = locals(city, X, Y, Z).people; if (L.length) return L[Math.floor(h(4) * L.length)]; } return null; }
// Has the player wandered or fallen so far that it is kinder to look for somebody nearer?
export const strayed = (X, Y, Z, goal) => Math.hypot(goal.X - X, goal.Z - Z) > 9 || goal.Y - Y > 1 || Y - goal.Y > 8;
// What someone at a block says when you hum to them.
export function clue(o, goal) { const dx = goal.X - o.X, dy = goal.Y - o.Y, dz = goal.Z - o.Z, flat = Math.hypot(dx, dz), say = l => l[(o.n + Math.abs(o.X + o.Y * 3 + o.Z * 5)) % l.length];
  if (!dx && !dy && !dz) return say([`That is ${goal.first}’s song. Right here, on this very street.`, `Oh, ${goal.first} hums that all day. Just around the corner.`]);
  const lvl = dy === 0 ? 'on this level' : Math.abs(dy) === 1 ? (dy > 0 ? 'one level up' : 'one level down') : `${['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][Math.abs(dy)] || Math.abs(dy)} levels ${dy > 0 ? 'up' : 'down'}`;
  if (flat < 1) return say([`That is ${goal.first}. Straight ${dy > 0 ? 'up' : 'down'}, ${lvl}.`, `${goal.first} sings the rest. Same spot, ${lvl}.`]);
  const m = `${Math.round(flat * 3.2) * 10} m away`; return say([`I know that one. ${goal.first} sings the rest, ${m}, ${lvl}.`, `It goes on after that. Ask ${goal.first}, ${m}, ${lvl}.`, `Pretty. ${goal.first} knows the ending. ${m[0].toUpperCase() + m.slice(1)}, ${lvl}.`]); }
export function createSong(city) {
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { /* private window */ } const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { try { localStorage.setItem(KEY, JSON.stringify({ ...s, done: s.done.map(d => ({ ...d, pic: '' })) })); } catch { /* no room */ } } }; let goal = null, tune = null;
  const S = { get on() { return !!s && !s.whole; }, get whole() { return !!s?.whole; }, get known() { return !!s; }, get done() { return s?.done || []; }, get last() { return s?.last || ''; }, get from() { return s?.from; }, get tune() { return tune; }, get goal() { return goal; },
    begin(at, seed = Math.floor(Math.random() * 2 ** 31)) { s = { seed, n: s ? s.n + 1 : 0, from: at, last: '', whole: false, done: s?.done || [] }; keep(); S.find(); },
    find() { if (!s) return; tune = halves(s.seed); goal = null; const d = s.whole && s.done.at(-1), at = d && d.id.split(',').map(Number); goal = d ? locals(city, at[0], at[1], at[2]).people.find(o => o.id === d.id) || null : partner(city, s.seed, s.from, s.n); },
    // Once somebody has told you, where to go stays known.
    get told() { return S.on && !!s.last && !!goal; },
    // The partner hums the other half until you meet, and the whole song after that.
    hums(o) { if (goal && o.id === goal.id) return { beat: tune.beat, notes: s.whole ? [...tune.mine, ...tune.theirs, [0, 4]] : [...tune.theirs, [0, 3]] }; const d = s?.done.find(q => q.id === o.id); if (d) { const t = halves(d.seed); return { beat: t.beat, notes: [...t.mine, ...t.theirs, [0, 4]] }; } return o.tune; },
    is: o => !!goal && o.id === goal.id, ask(o) { if (strayed(o.X, o.Y, o.Z, goal)) { s.from = [o.X, o.Y, o.Z]; S.find(); } s.last = clue(o, goal); keep(); return s.last; },
    finish(at, pic) { s.whole = true; s.last = ''; s.done.push({ id: goal.id, name: goal.name, seed: s.seed, at, pic }); keep(); } };
  S.find(); return S;
}
