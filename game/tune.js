// far: metres drawn. sun: size of the shadow picture. near, mid: how far the finest and the second finest shapes reach.
// Picks how much picture a phone can carry. It lowers quality only while that makes frames faster:
// a phone held at 30 frames by its browser or battery saver gains nothing from a blurrier picture.
export const PHONE = [{ ratio: 2, far: 140, sun: 2048, near: 17, mid: 38 }, { ratio: 1.75, far: 130, sun: 1536, near: 17, mid: 36 }, { ratio: 1.5, far: 125, sun: 1024, near: 17, mid: 34 }, { ratio: 1.5, far: 105, sun: 1024, near: 13, mid: 30 }, { ratio: 1.25, far: 100, sun: 0, near: 13, mid: 26 }, { ratio: 1.25, far: 80, sun: 0, near: 10, mid: 22 }];
export const DESK = [{ ratio: 2, far: 170, sun: 2048, near: 40, mid: 52 }, { ratio: 1.5, far: 160, sun: 2048, near: 34, mid: 48 }, { ratio: 1.25, far: 150, sun: 2048, near: 34, mid: 46 }, { ratio: 1, far: 140, sun: 2048, near: 30, mid: 44 }, { ratio: 1, far: 105, sun: 1024, near: 23, mid: 38 }, { ratio: .8, far: 85, sun: 0, near: 16, mid: 30 }];
export function createTuner(levels, start, size = 60) {
  let at = start, wait = 90, times = [], calm = 0, top = 0, low = false, from = null, up = null;
  const go = n => { at = n; wait = 30; return levels[at]; };
  return {
    get at() { return at; },
    // Takes one frame time in ms. Returns the new level when it changes, or null.
    feed(ms) {
      if (ms > 400 || wait-- > 0) return null; times.push(ms); if (times.length < size) return null;
      const t = times.sort((a, b) => a - b)[size >> 1]; times = [];
      if (up !== null) { const was = up; up = null; if (t > was * 1.15) { top = at + 1; return go(at + 1); } }
      if (from && t > from.t * .9 && (at - from.at >= 2 || at === levels.length - 1)) { const b = from.at; from = null; low = true; return go(b); }
      if (from && t <= from.t * .9) from = null;
      if (t > 26 && !low && at < levels.length - 1) { calm = 0; from ||= { at, t }; top = Math.max(top, from.at); return go(at + 1); }
      calm = t < 18.5 ? calm + 1 : 0; if (calm >= 4 && at > top) { calm = 0; up = t; return go(at - 1); }
      return null;
    },
  };
}
