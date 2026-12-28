// What time it is and what the weather does, and how both change the light. No drawing in this file.
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), times = (a, k) => a.map(v => v * k), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// hour: 0 to 24. low: how close the light is to dawn or dusk, dark: how much it is night
export function light(hour) { const h = ((hour % 24) + 24) % 24, day = sm(5, 7.6, h) * (1 - sm(18.2, 20.8, h)), low = Math.max(1 - Math.abs(h - 6.6) / 1.9, 1 - Math.abs(h - 19) / 1.9, 0); return { dark: 1 - day, low: Math.min(1, low * 1.4), dusk: h > 12 }; }
// air: [light from above, from below, sun, how much like night, lamps], as in regions.js. sky: { hour, rain, snow }
export function mood(air, { hour = 12, rain = 0, snow = 0 }) { const { dark, low, dusk } = light(hour), own = .35 + .65 * (1 - air[3]); // places where it is always night change less
  const grey = c => { const m = c[0] * .3 + c[1] * .5 + c[2] * .2; return [m, m, m]; };
  air[0] = mix(air[0], [.045, .075, .21], dark * own * .93); air[1] = mix(air[1], [.045, .038, .075], dark * own * .88); air[2] = mix(air[2], [.20, .30, .60], dark * own);
  air[0] = mix(air[0], dusk ? [.20, .135, .29] : [1.30, .70, .50], low * own * .9); air[1] = mix(air[1], dusk ? [.105, .062, .09] : [.95, .50, .52], low * own * .85); air[2] = mix(air[2], dusk ? [2.3, .85, .35] : [2.6, 1.30, .72], low * own * .85);
  if (rain) { air[0] = mix(air[0], times(mix(grey(air[0]), [.30, .38, .46], .5), .72), rain * .8); air[1] = mix(air[1], times(grey(air[1]), .75), rain * .7); air[2] = times(air[2], 1 - .9 * rain); }
  if (snow) { const k = 1 - dark * .8; air[0] = mix(air[0], times([.74, .82, .95], k), snow * .7); air[1] = mix(air[1], times([.46, .54, .68], k), snow * .6); air[2] = times(air[2], 1 - .7 * snow); }
  const day = (1 - dark) * (1 - low * .7) * (1 - rain * .5) * own; air[4] = times(air[4], 1 - .72 * day); air[0] = times(air[0], 1 + 1.15 * day); air[1] = times(air[1], 1 + .7 * day); air.day = day;
  air[3] = Math.max(air[3], dark * .95, low * .35, rain * .4); air.lit = Math.max(dark, low * .55, rain * .45, snow * .3); return air; }
