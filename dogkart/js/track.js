// A course's data unpacked for the rules and the renderer. Heading convention: angle a points to (sin a, cos a) in (x, z).
import { datan2, dsqrt, dsin, dcos, wrapA, clamp } from './dmath.js';
export const HW = 7;                     // half the road's width, metres
export function loadTrack(d) {
  const n = d.n, T = { ...d, n, L: n * d.ds, px: new Float64Array(n), pz: new Float64Array(n), py: new Float64Array(n), hd: new Float64Array(n), cv: new Float64Array(n), roadAt: new Uint8Array(n), dirt: new Uint8Array(n) };
  for (let i = 0; i < n; i++) { T.px[i] = d.x[i] / 100; T.pz[i] = d.z[i] / 100; T.py[i] = d.y[i] / 100; }
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; T.hd[i] = datan2(T.px[b] - T.px[a], T.pz[b] - T.pz[a]); }
  for (let i = 0; i < n; i++) T.cv[i] = wrapA(T.hd[(i + 3) % n] - T.hd[(i + n - 3) % n]) / (6 * d.ds);
  d.road.forEach(([i, r], k) => { const e = k + 1 < d.road.length ? d.road[k + 1][0] : n; for (let q = i; q < e; q++) T.roadAt[q] = r; });
  if (d.trail) for (let i = d.trail[0]; i <= d.trail[1]; i++) T.dirt[i] = 1;
  if (d.off) T.dirt.fill(1);
  // gap = a stretch of open water karts glide over: [first, last] samples. bridge = samples where the road is a real bridge.
  T.gap = new Uint8Array(n); T.gapAt = d.gap || null; if (d.gap) for (let i = d.gap[0]; i <= d.gap[1]; i++) T.gap[i % n] = 1;
  T.bridge = new Uint8Array(n); for (const [a, b] of d.bridges || []) for (let i = a; i <= b; i++) T.bridge[i % n] = 1;
  T.ramps = d.ramps.map(r => ({ i: r.i, len: r.len, h: r.h / 100, glide: !!r.glide }));
  T.rampAt = new Int8Array(n).fill(-1); T.ramps.forEach((r, k) => { for (let q = 0; q < r.len; q++) T.rampAt[(r.i + q) % n] = k; });
  // a course along a lake: the ground slopes down into the water, which begins `shore` metres right of the middle. hi = the dry side, lvl = the water
  if (d.shore) { T.lvl = d.lvl / 100; T.hi = Float64Array.from(d.hi, v => v / 100); T.shore = Float64Array.from(d.shore, v => v / 100); }
  T.bank = (i, lat) => { const u = clamp((lat - T.shore[i] + 3.5) / 7, 0, 1), h = T.hi[i]; return h + (Math.min(h, T.lvl - .45) - h) * (u * u * (3 - 2 * u)); };
  /** How much higher (or lower) the ground is `lat` metres to the side than in the middle. */
  T.dip = (i, f, lat) => { if (!T.shore) return 0; const j = f >= 0 ? (i + 1) % n : (i + n - 1) % n, a = T.bank(i, lat) - T.bank(i, 0), b = T.bank(j, lat) - T.bank(j, 0); return a + (b - a) * Math.abs(f); };
  // nearest point on the centre line, searched only near the last known sample (so nobody can skip road)
  T.locate = (x, z, i0, out) => {
    let bi = i0, bd = 1e18;
    for (let k = -6; k <= 9; k++) { const i = (i0 + k + n) % n, dx = x - T.px[i], dz = z - T.pz[i], q = dx * dx + dz * dz; if (q < bd) { bd = q; bi = i; } }
    const dx = x - T.px[bi], dz = z - T.pz[bi], s = dsin(T.hd[bi]), c = dcos(T.hd[bi]);
    out.i = bi; out.f = clamp((dx * s + dz * c) / d.ds, -.5, .5); out.lat = -(dx * c - dz * s); // + is right of travel
    const j = out.f >= 0 ? (bi + 1) % n : (bi + n - 1) % n; out.y = T.py[bi] + (T.py[j] - T.py[bi]) * Math.abs(out.f);
    return out;
  };
  T.rampH = (i, f, lat) => { const k = T.rampAt[i]; if (k < 0) return 0; const r = T.ramps[k]; if (!r.glide && Math.abs(lat) > 5) return 0; const u = ((i - r.i + n) % n) + f + .5; return r.h * clamp(u / r.len, 0, 1); };
  // world position of a point `lat` metres right of the line at sample i
  T.pos = (i, lat, out = {}) => { i = ((i % n) + n) % n; out.x = T.px[i] - dcos(T.hd[i]) * lat; out.z = T.pz[i] + dsin(T.hd[i]) * lat; out.y = T.shore ? T.py[i] + T.dip(i, 0, lat) : T.py[i]; return out; };
  // a kart line: inside of bends, clear of the edges
  const line = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = -10; k <= 14; k++) s += T.cv[(i + k + n) % n]; line[i] = clamp(-s / 25 * 170, -4.4, 4.4); }
  T.line = line;
  return T;
}
export { dsqrt };
