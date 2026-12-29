// Trouble on the road. Part of the race rules: where everything is depends only on the course and the race clock, so it is the same on every device.
// (No Math.random, clock or browser maths: see dmath.js.) The only thing remembered is which barrels are knocked away (h.off).
import { clamp, dsin, PI } from './dmath.js';
export const HAZ = { // r: how close is a hit; what the pack calls it
  geese: { r: 1.25, name: 'Geese' }, swans: { r: 1.3, name: 'Swans' }, sand: { r: 0, name: 'Sandy hill' }, skunk: { r: 1.3, name: 'Skunk' }, van: { r: 2.3, name: 'Mail truck' }, garbage: { r: 2.4, name: 'Garbage truck' }, tractor: { r: 2.4, name: 'Tractor' }, hydrant: { r: 1.9, name: 'Burst hydrant' }, sprinkler: { r: 1.9, name: 'Sprinkler' }, barrel: { r: 1.45, name: 'Roadworks' },
  frogs: { r: .8, name: 'Frogs' }, turtle: { r: 1.05, name: 'Snapping turtle' }, bear: { r: 1.6, name: 'Black bear' }, bass: { r: 2, name: 'Giant bass' },
};
const PLAN = { // [kind, how far around the course 0..1]; each is moved to the nearest stretch with room
  springlake: [['swans', .12], ['sand', .205], ['sprinkler', .24], ['barrel', .36], ['tractor', .50], ['swans', .66], ['sprinkler', .78], ['barrel', .90]],
  addison: [['van', .10], ['hydrant', .24], ['barrel', .36], ['skunk', .48], ['garbage', .60], ['hydrant', .74], ['barrel', .88]],
  bensenville: [['garbage', .12], ['barrel', .24], ['hydrant', .36], ['skunk', .50], ['van', .62], ['barrel', .76], ['hydrant', .88]],
  oswego: [['van', .08], ['hydrant', .22], ['geese', .36], ['barrel', .50], ['garbage', .62], ['skunk', .76], ['hydrant', .88]],
  yorkville: [['hydrant', .10], ['van', .24], ['barrel', .38], ['geese', .52], ['tractor', .64], ['hydrant', .78], ['barrel', .90]],
  lakeshore: [['bear', .05], ['frogs', .155], ['turtle', .30], ['bass', .345], ['frogs', .43], ['bear', .515], ['turtle', .60], ['bass', .70], ['frogs', .785], ['bear', .84], ['bass', .925]],
};
export const flock = k => k === 'geese' || k === 'swans' || k === 'frogs';
const WALK = { skunk: [1.7, 1.5], turtle: [.85, 1.5], bear: [2.5, 3.5], frogs: [2.8, 2] };       // animals that cross: metres a second, seconds of rest on each side
export const BASS = { every: 7, warn: 1.5, leap: 1.7, far: 14.5, reach: 11.5, hold: 1.5 };       // the giant bass: bubbles, then a leap over the path and back
export const SAND = { n: 16, h: 3 };                                         // a dune spilled over one side of the road: samples long, metres high at the fence
const RUN = { van: 9, garbage: 6.5, tractor: 5.5 };                         // metres a second along the right-hand lane
export function placeHazards(T) {
  if (T.haz) return T.haz; const n = T.n, bad = new Uint8Array(n), block = (i, a, b) => { for (let k = -a; k <= b; k++) bad[((i + k) % n + n) % n] = 1; };
  block(0, 26, 22); for (const i of T.boxes) block(i, 7, 7); for (const [i] of T.pads) block(i, 7, 9); for (const r of T.ramps) block(r.i, 12, r.len + 22); for (let i = 0; i < n; i++) if (T.gap[i] || T.bridge[i]) block(i, 6, 6);
  const L = []; let id = 0; T.sand = [];
  for (const [k, u] of T.rev ? PLAN[T.id].map(([k, u]) => [k, 1 - u]).reverse() : PLAN[T.id] || []) {
    const run = RUN[k], want = run ? 34 : k === 'barrel' ? 9 : k === 'sand' ? SAND.n : 3, bend = run || k === 'sand' ? .05 : k === 'bass' ? .04 : .024, i0 = Math.round(u * n); let at = -1;
    for (let q = 0; q < n / 9 && at < 0; q++) for (const i of q ? [i0 + q, i0 - q] : [i0]) { let ok = true; for (let e = 0; e < want && ok; e++) { const j = ((i + e) % n + n) % n; ok = !bad[j] && Math.abs(T.cv[j]) < bend && !(run && T.dirt[j]) && !(k === 'bass' && T.shore[j] > 10); } if (ok) { at = ((i % n) + n) % n; break; } }
    if (at < 0) continue; block(at, 9, want + 9); const s = id % 2 ? 1 : -1;
    if (run) L.push({ id: id++, k, i: at, len: want * T.ds, v: run, lat: 3.6, ph: at % 7 });
    else if (k === 'sand') { const h = { id: id++, k, i: at, lat: s * 5, s }; L.push(h); T.sand.push(h); }
    else if (flock(k)) for (let q = 0; q < 4; q++) L.push({ id: id++, k, i: at, along: (q - 1.5) * (k === 'frogs' ? 1.5 : .7), s, ph: q * .75, v: WALK[k]?.[0] || 2.3, q });
    else if (k === 'barrel') for (let q = 0; q < 5; q++) L.push({ id: id++, k, i: (at + q * 2) % n, lat: s * (6.1 - q * 1.15), s, off: 0, q });
    else L.push({ id: id++, k, i: at, along: 0, s, ph: at % 5, v: WALK[k]?.[0] || 1.7 });
  }
  return (T.haz = L);
}
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
/** How high the sand lies on the road at sample i + f, `lat` metres right of the middle. The far side stays packed and clear. */
export function sandH(T, i, f, lat) {
  let y = 0; for (const h of T.sand || []) { let d = i - h.i; if (d > T.n / 2) d -= T.n; if (d < -T.n / 2) d += T.n; const u = (d + f) / SAND.n; if (u <= 0 || u >= 1) continue; y += SAND.h * smooth(1 - Math.abs(u * 2 - 1)) * smooth((lat * h.s + 3.5) / 12.5); }
  return y;
}
const A = {}, B = {};
/** Where hazard h is at race time t: o = { x, y, z, lat, i, on (0..1: how much it is there), dir, live (can it hit you?) } */
export function hazardAt(T, h, t, o) {
  o.on = 1; o.dir = 0; o.live = true; let i = h.i, f = 0, lat = h.lat || 0;
  if (h.v && h.len) { const span = h.len + h.v * 2, s = (t * h.v + h.ph * 5) % span, u = Math.min(s, h.len) / T.ds; o.on = s > h.len ? 0 : clamp(Math.min(s, h.len - s) / 5, 0, 1); o.live = o.on > .75; i = h.i + Math.floor(u); f = u - Math.floor(u); }
  else if (h.k === 'bass') { const c = (t + h.ph) % BASS.every, u = (c - BASS.warn) / BASS.leap; o.on = c < BASS.warn ? c / BASS.warn : 0; o.live = u > .2 && u < .8; o.u = u > 0 && u < 1 ? u : 0; lat = BASS.far - (o.u ? BASS.reach * dsin(o.u * PI) : 0); }
  else if (flock(h.k) || WALK[h.k]) { const W = T.wall + 1.2, go = 2 * W / h.v, rest = WALK[h.k]?.[1] || 1.5, c = ((t - h.ph + 40 * (go + rest)) % (2 * (go + rest))), back = c >= go + rest, u = Math.min(1, (back ? c - go - rest : c) / go); lat = (back ? -h.s : h.s) * (-W + 2 * W * u); o.dir = u < 1 ? (back ? -h.s : h.s) : 0; f = h.along / T.ds; }
  else if (h.k === 'hydrant' || h.k === 'sprinkler') { const c = (t + h.ph) % 5.2; o.on = c < 2.5 ? clamp(Math.min(c / .35, (2.5 - c) / .35), 0, 1) : 0; o.dir = c > 4.5 ? 1 : 0; o.live = o.on > .6; lat = h.s * 3.4; }
  else if (h.k === 'sand') o.live = false;                                 // it slows, it doesn't hit: see kart() in sim.js
  else if (h.k === 'barrel') { o.on = h.off > 0 ? 0 : 1; o.live = !(h.off > 0); }
  T.pos(i, lat, A); if (f) { T.pos(i + (f > 0 ? 1 : -1), lat, B); const e = Math.abs(f); o.x = A.x + (B.x - A.x) * e; o.y = A.y + (B.y - A.y) * e; o.z = A.z + (B.z - A.z) * e; } else { o.x = A.x; o.y = A.y; o.z = A.z; }
  o.lat = lat; o.i = ((i % T.n) + T.n) % T.n; return o;
}
/** Does it touch a kart at x, z? A water jet reaches from the kerb to the middle of the road. */
export function touches(T, h, o, K) {
  const dx = K.x - o.x, dz = K.z - o.z; if (h.k !== 'hydrant' && h.k !== 'sprinkler') { const r = HAZ[h.k].r + .35; return dx * dx + dz * dz < r * r; }
  let d = K.i - h.i; if (d > T.n / 2) d -= T.n; if (d < -T.n / 2) d += T.n; return Math.abs((d + K.f) * T.ds) < 1.9 && K.lat * h.s > -.2 && K.lat * h.s < 8;
}
