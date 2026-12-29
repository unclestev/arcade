// Dog Kart race rules: a pure, repeatable simulation. Same course + seed + inputs => the same race on any device.
// No DOM, no clock, no Math.random, no Math.sin/sqrt (see dmath.js). The renderer only reads state and `ev`.
import { clamp, approach, wrapA, dsin, dcos, datan2, dsqrt, makeRng, PI } from './dmath.js';
import { DOGS } from './dogs.js';
import { tuned } from './tune.js';
import { HW } from './track.js';
import { placeHazards, hazardAt, touches, sandH, SAND, BASS, flock } from './hazards.js';

export const RULES = '5';                // bump when a change would alter how a race plays out
export const TICK = 1 / 60, LAPS = 3, COUNT = 3.6, GRAV = 24;
export const CLASSES = [{ id: 'puppy', name: 'Puppy', k: .84, ai: .90 }, { id: 'good', name: 'Good Dog', k: 1, ai: .955 }, { id: 'show', name: 'Best in Show', k: 1.12, ai: .995 }];
export const ITEMS = ['ball', 'squeaky', 'mud', 'zoom', 'zoom3', 'cone', 'bark', 'squirrel'];
export const ITEM_NAMES = { ball: 'Tennis Ball', squeaky: 'Squeaky Toy', mud: 'Mud Puddle', zoom: 'Zoomies', zoom3: 'Triple Zoomies', cone: 'Cone of Shame', bark: 'Big Bark', squirrel: 'Squirrel!' };
export const MAX_BONES = 10, GEARS = 6;

// one integer per racer per tick
export const packInput = o => (Math.round(clamp(o.steer, -1, 1) * 100) + 100) | (Math.round(clamp(o.gas, 0, 1) * 10) << 8) | (Math.round(clamp(o.brake, 0, 1) * 10) << 12) | (o.drift ? 1 << 16 : 0) | (o.item ? 1 << 17 : 0) | (o.back ? 1 << 18 : 0) | ((o.gear & 7) << 19);
const unpack = (u, o) => { o.steer = ((u & 255) - 100) / 100; o.gas = ((u >> 8) & 15) / 10; o.brake = ((u >> 12) & 15) / 10; o.drift = !!(u & 65536); o.item = !!(u & 131072); o.back = !!(u & 262144); o.gear = (u >> 19) & 7; return o; };
export const IDLE = packInput({ steer: 0, gas: 0, brake: 0 });

export function dogStats(k) {
  const [sp, ac, ha, we, off] = DOGS[k].s;
  return { vmax: 25.95 + sp * .36, acc: 9 + ac * 1.55, turn: 1.12 + ha * .085, mass: .7 + we * .2, off: .50 + off * .045, mini: .85 + ac * .08 };
}

/** racers: [{ dog, human, tune }] in grid order (tune: tune.js, ignored in time trials); opts: { cls, laps, trial, wait } (wait: seconds after the first person finishes until the race is called) */
export function createRace(T, seed, racers, opts = {}) {
  const cls = CLASSES[opts.cls ?? 1], rng = makeRng(seed);
  const G = { T, t: 0, tick: 0, phase: 'count', laps: opts.laps || LAPS, trial: !!opts.trial, cls, karts: [], shots: [], muds: [], ev: [], over: false, rng, finished: 0, after: 0, ids: 0, wait: opts.wait || 0 };
  racers.forEach((r, k) => {
    const row = Math.floor(k / 2), i = -5 - row * 3 - (k % 2), lat = k % 2 ? 2.6 : -2.6, p = T.pos(i, lat), idx = ((i % T.n) + T.n) % T.n;
    G.karts.push({
      k, dog: r.dog, human: !!r.human, st: tuned(dogStats(r.dog), opts.trial ? 0 : r.tune), x: p.x, z: p.z, y: p.y, vy: 0, hd: T.hd[idx], vd: T.hd[idx], v: 0, i: idx, f: 0, lat, gy: p.y, prog: i * T.ds, lap: 0, best: 0, lapT: 0, laps: [],
      air: 0, airT: 0, glide: 0, trick: 0, drift: 0, charge: 0, hop: 0, boost: 0, boostK: 0, spin: 0, spinDir: 1, squash: 0, inv: 0, cone: 0, slip: 0, off: false, sand: 0, wade: 0, grab: 0, wall: 0,
      item: null, count: 0, roll: 0, bones: 0, gear: 1, rpm: 0, shift: 0, gasT: 0, stall: 0, place: k + 1, done: 0, steer: 0, prevDrift: false, prevItem: false,
      ai: { lane: (rng() - .5) * 3, skill: rng(), use: 0, wob: rng() * 6, stuck: 0 },
    });
  });
  G.boxes = T.boxes.flatMap(i => [-4.6, -2.3, 0, 2.3, 4.6].map(lat => ({ i, lat, ...T.pos(i, lat), off: 0 })));
  G.bones = T.bones.flatMap(([i, lat, n]) => Array.from({ length: n }, (_, q) => ({ i: (i + q * 2) % T.n, lat, ...T.pos(i + q * 2, lat), off: 0 })));
  G.pads = T.pads.map(([i, c]) => ({ i, lat: c / 100 }));
  G.haz = placeHazards(T).map(h => ({ ...h, at: {} }));                     // each race knocks over its own barrels
  if (G.trial) { G.boxes = []; G.karts.forEach(K => { K.item = 'zoom3'; K.count = 3; }); }
  return G;
}

const inp = {}, loc = {}, loc2 = {}, tmp = {}, sq = v => v * v;                       // not v ** 2: browsers may round that differently
const emit = (G, type, K, x) => G.ev.push({ type, k: K ? K.k : -1, ...x });

export function step(G, inputs) {
  G.ev.length = 0; if (G.over) return;
  const T = G.T, dt = TICK; G.tick++; G.t += dt; for (const h of G.haz) { if (h.off > 0) h.off = Math.max(0, h.off - dt); hazardAt(T, h, G.t, h.at); }
  if (G.phase === 'count') {
    const a = Math.ceil(COUNT - .6 - (G.t - dt)), b = Math.ceil(COUNT - .6 - G.t);
    if (b !== a && b >= 0 && b < 3) emit(G, b ? 'count' : 'go', null, { n: b }); if (G.tick === 1) emit(G, 'count', null, { n: 3 });
    if (G.t >= COUNT - .6) { G.phase = 'race'; for (const K of G.karts) launch(G, K); }
  }
  for (const K of G.karts) {
    if (K.human && !K.done) unpack(inputs[K.k] ?? IDLE, inp); else drive(G, K, inp);
    if (G.phase === 'count') { K.gasT = inp.gas > .3 ? K.gasT + dt : 0; K.steer = inp.steer; K.prevItem = inp.item; if (inp.gear) K.gear = inp.gear; continue; }
    kart(G, K, inp, dt);
  }
  if (G.phase === 'count') return;
  for (let a = 0; a < G.karts.length; a++) for (let b = a + 1; b < G.karts.length; b++) bump(G, G.karts[a], G.karts[b]);
  objects(G, dt); rank(G);
  const people = G.karts.filter(K => K.human); if ((people.length ? people : G.karts).every(K => K.done) || (G.wait && people.some(K => K.done && G.t - (COUNT - .6) - K.done > G.wait))) { G.after = (G.after || 0) + dt; if (G.after > 3) finishRest(G); }
}

function launch(G, K) {
  const g = K.human ? K.gasT : .3 + G.rng() * 1.6;                       // time the gas was held before GO
  if (g > .25 && g < 1.15) { K.boost = 1.1; K.boostK = 1; K.v = 8; emit(G, 'start', K); } else if (g >= 2.2) { K.stall = .6; emit(G, 'stall', K); }
}

function kart(G, K, I, dt) {
  const T = G.T, S = K.st;
  K.inv = Math.max(0, K.inv - dt); K.cone = Math.max(0, K.cone - dt); K.squash = Math.max(0, K.squash - dt); K.hop = Math.max(0, K.hop - dt); K.wall = Math.max(0, K.wall - dt); K.stall = Math.max(0, K.stall - dt); K.shift = Math.max(0, K.shift - dt);
  if (!K.done) K.lapT += dt;
  let gas = K.stall ? 0 : I.gas, steer = I.steer; const spun = K.spin > 0;
  if (spun) { K.spin -= dt; gas = 0; steer = 0; if (K.spin <= 0) { K.spin = 0; K.inv = 1.6; } }
  K.steer = steer;
  // speed
  const ground = K.air === 0; K.off = ground && Math.abs(K.lat) > HW + .3 && !T.bridge[K.i];
  let top = S.vmax * G.cls.k * (1 + K.bones * .006), acc = S.acc;
  if (!K.human) { top *= G.cls.ai * K.ai.pace; acc *= .97; }
  if (T.dirt[K.i] && !K.boost) top *= .90 + S.off * .10;
  if (K.off && !K.boost) top *= S.off;
  const deep = ground ? clamp((sandH(T, K.i, K.f, K.lat) - .12) / .9, 0, 1) : 0, was = K.sand; K.sand = deep > .15 ? 1 : 0; if (K.sand && !was) emit(G, 'sand', K); // loose sand: a boost carries you over
  if (deep && !K.boost) top *= 1 - .42 * deep;
  if (T.shore) { const w = ground ? clamp((T.lvl - K.gy) / .45, 0, 1) : 0, dry = !K.wade; K.wade = w > .35 ? w : 0; if (K.wade && dry && sq(K.v) > 9) emit(G, 'splash', K, { v: K.v }); if (!K.boost) top *= 1 - .22 * w; } // wading
  // gears: 0 = automatic. Manual limits each gear's speed but rewards a well-timed shift.
  if (I.gear && !K.done) {
    if (I.gear !== K.gear) { const up = I.gear === K.gear + 1; if (up && K.rpm > .86 && K.rpm <= 1.04 && gas > .5) { addBoost(K, .7, .6); emit(G, 'shift', K, { good: 1 }); } else emit(G, 'shift', K, { good: 0 }); K.gear = I.gear; K.shift = .12; }
    const lim = top * (.22 + .78 * K.gear / GEARS), low = lim * .45; K.rpm = K.v / lim;
    if (!K.boost) { if (K.v > lim) acc = 0; else if (K.v < low && K.gear > 1) acc *= .35; else acc *= 1.06; if (K.v > lim * 1.02) K.v -= 9 * dt; }
    if (K.shift) acc *= .3;
  } else { const u = clamp(K.v / top, 0, 1) * GEARS; K.gear = clamp(Math.floor(u) + 1, 1, GEARS); K.rpm = .45 + .55 * (u - Math.floor(u)); }
  if (K.boost > 0) { K.boost -= dt; top = Math.max(top, S.vmax * G.cls.k) * (1.22 + .1 * K.boostK); acc = 46; gas = Math.max(gas, 1); if (K.boost <= 0) K.boost = 0; }
  if (K.slip > .8) top *= 1.07;
  if (ground) {
    if (K.v < top) K.v = Math.min(top, K.v + acc * gas * (1 - .62 * clamp(K.v / top, 0, 1)) * dt); else K.v = Math.max(top, K.v - (K.off || K.sand ? 26 : 9) * dt);
    if (gas < .1) K.v = approach(K.v, 0, (spun ? 15 : 5.5) * dt);
    if (I.brake > .05 && !spun) { if (K.v > .3) K.v = Math.max(0, K.v - 30 * I.brake * dt); else if (gas < .1) K.v = Math.max(-6, K.v - 12 * I.brake * dt); }
    else if (K.v < 0) K.v = Math.min(0, K.v + 14 * dt);
  }
  // steering and drifting
  const sp = Math.abs(K.v), grip = clamp(sp / 9, 0, 1), press = I.drift && !K.prevDrift; let w = 0;
  if (press && ground && !spun) { K.hop = .22; emit(G, 'hop', K); }
  if (press && !ground && !K.trick && K.airT > .05) { K.trick = 1; emit(G, 'trick', K); }
  if (ground && !spun) {
    if (!K.drift && I.drift && Math.abs(steer) > .25 && sp > 13 && !K.off) { K.drift = steer > 0 ? 1 : -1; K.charge = 0; }
    if (K.drift && (!I.drift || sp < 9 || K.off)) { endDrift(G, K, !I.drift && !K.off); }
    if (K.drift) {
      const into = steer * K.drift; w = K.drift * S.turn * (.62 + .56 * into); K.v -= K.v * .008 * dt;
      const was = tier(K); K.charge += dt * (.75 + .6 * Math.max(0, into)) * S.mini; const now = tier(K); if (now > was) emit(G, 'spark', K, { n: now });
    } else w = steer * S.turn * (1 - .16 * clamp(sp / S.vmax, 0, 1.2)) * (K.off ? .9 : 1);
  } else if (!spun) w = steer * (K.glide ? .8 : .35);
  K.prevDrift = I.drift;
  K.hd = wrapA(K.hd - w * grip * (K.v < 0 ? -1 : 1) * dt);                // + steer is right, which lowers the angle
  const slide = K.drift ? 5.2 : ground ? 11 : K.glide ? 4 : 0; K.vd = wrapA(K.vd + wrapA(K.hd - K.vd) * Math.min(1, slide * dt));
  K.x += dsin(K.vd) * K.v * dt; K.z += dcos(K.vd) * K.v * dt;
  if (K.grab > 0) { K.grab = Math.max(0, K.grab - dt); K.v = 0; if (K.lat < 10.5) { const h = T.hd[K.i]; K.x -= dcos(h) * 5.5 * dt; K.z += dsin(h) * 5.5 * dt; } if (!K.grab) emit(G, 'splash', K, { v: 20 }); } // the bass carries you off towards the lake
  // where on the course
  const pi = K.i; T.locate(K.x, K.z, K.i, loc); let di = loc.i - pi; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n;
  const base = K.prog - K.f * T.ds; K.i = loc.i; K.f = loc.f; K.lat = loc.lat; K.prog = base + (di + loc.f) * T.ds;
  // fence
  const lim = T.wall - .9;
  if (Math.abs(K.lat) > lim) {
    const s = K.lat > 0 ? 1 : -1, c = dcos(T.hd[K.i]), n = dsin(T.hd[K.i]), push = Math.abs(K.lat) - lim; K.x += c * s * push; K.z -= n * s * push; K.lat = s * lim;
    const into = -dsin(wrapA(K.vd - T.hd[K.i])) * s;                      // 0 = sliding along, 1 = head on
    if (into > .02) { if (!K.wall && into * K.v > 4) emit(G, 'wall', K, { f: into }); K.wall = .3; K.v *= 1 - Math.min(.5, into * .9); const along = dcos(wrapA(K.vd - T.hd[K.i])) < 0 ? PI : 0; K.vd = wrapA(T.hd[K.i] + along + (K.vd === 0 ? 0 : s * .06)); K.hd = wrapA(K.hd + wrapA(K.vd - K.hd) * .25); if (K.drift) endDrift(G, K, false); }
  }
  // height, ramps, jumps
  const g0 = K.gy; K.gy = loc.y + T.rampH(K.i, K.f, K.lat) + sandH(T, K.i, K.f, K.lat) + T.dip(K.i, K.f, K.lat);
  if (K.air === 0 && T.gap[K.i]) {                                         // off the river ramp: always enough speed, and the arc is sized to reach the far bank
    const left = ((T.gapAt[1] - K.i + T.n) % T.n + 7) * T.ds; K.v = Math.max(K.v, 27); K.air = 1; K.airT = 0; K.trick = 0; K.y = g0; const t = left / K.v; K.vy = 8.5; K.glide = 2 * (K.vy * t + Math.max(0, g0 - T.py[(T.gapAt[1] + 7) % T.n])) / (t * t); emit(G, 'glide', K); if (K.drift) endDrift(G, K, false);
  }
  if (K.air === 0) {
    if (g0 - K.gy > .7 && K.v > 8) { K.air = 1; K.airT = 0; K.trick = 0; K.vy = Math.min(9.5, 2.6 + K.v * .20); K.y = g0; emit(G, 'jump', K); if (K.drift) endDrift(G, K, false); } else { K.y = K.gy; K.vy = 0; }
  }
  if (K.air) { K.airT += dt; K.vy -= (K.glide || GRAV) * dt; K.y += K.vy * dt; if (T.gap[K.i]) { K.v = Math.max(K.v, 18); K.y = Math.max(K.y, K.gy + .5); } else if (K.y <= K.gy && K.airT > .06) { K.y = K.gy; K.air = 0; K.glide = 0; K.vy = 0; emit(G, 'land', K, { t: K.airT }); if (K.trick) { addBoost(K, .75, .6); emit(G, 'boost', K); } K.trick = 0; } }
  if (K.grab > 0 && !K.air) K.y = K.gy + 2.1 * dsin(PI * (1 - K.grab / BASS.hold));
  if (ground) for (const p of G.pads) { const q = (K.i - p.i + T.n) % T.n; if (q < 3 && Math.abs(K.lat - p.lat) < 2.3 && K.boost < .8) { addBoost(K, 1.0, 1); emit(G, 'pad', K); } }
  // slipstream
  let tow = false; if (sp > 18) for (const O of G.karts) if (O !== K) { const dx = O.x - K.x, dz = O.z - K.z, a = dx * dsin(K.hd) + dz * dcos(K.hd), b = Math.abs(dx * dcos(K.hd) - dz * dsin(K.hd)); if (a > 3 && a < 14 && b < 1.7) { tow = true; break; } }
  K.slip = clamp(K.slip + (tow ? dt : -dt * 1.5), 0, 1.4);
  // laps
  const lap = Math.floor(K.prog / T.L); if (lap > K.lap && !K.done) { if (K.lap < lap) { K.laps.push(K.lapT); K.best = K.best ? Math.min(K.best, K.lapT) : K.lapT; K.lapT = 0; } K.lap = lap; if (lap >= G.laps) { K.done = G.t - (COUNT - .6); K.fin = ++G.finished; emit(G, 'finish', K, { place: K.fin }); } else emit(G, 'lap', K, { lap: lap + 1 }); }
  // items
  if (K.roll > 0) { K.roll -= dt; if (K.roll <= 0) { K.roll = 0; K.item = pick(G, K); K.count = K.item === 'zoom3' ? 3 : 1; K.ai.use = .8 + G.rng() * 3; emit(G, 'got', K, { item: K.item }); } }
  if (I.item && !K.prevItem && K.item && !spun) use(G, K, I.back);
  K.prevItem = I.item;
}
const tier = K => (K.charge > 2.5 ? 3 : K.charge > 1.45 ? 2 : K.charge > .7 ? 1 : 0);
function endDrift(G, K, pay) { const n = tier(K); if (pay && n) { addBoost(K, [0, .6, 1.05, 1.6][n], [0, .3, .6, 1][n]); emit(G, 'mini', K, { n }); } K.drift = 0; K.charge = 0; }
function addBoost(K, t, k) { K.boostK = K.boost > 0 ? Math.max(K.boostK, k) : k; K.boost = Math.max(K.boost, t); }

// ---- items ----
const ODDS = { // front of the pack .. back of the pack
  ball: [30, 18, 6], mud: [34, 14, 0], cone: [24, 12, 6], squeaky: [8, 24, 14], zoom: [4, 20, 20], bark: [0, 8, 12], zoom3: [0, 4, 30], squirrel: [0, 0, 12],
};
function pick(G, K) { const u = G.karts.length < 2 ? .5 : (K.place - 1) / (G.karts.length - 1) * 2, a = Math.min(1, Math.floor(u)), f = u - a, w = ITEMS.map(n => ODDS[n][a] * (1 - f) + ODDS[n][a + 1] * f); let r = G.rng() * w.reduce((s, v) => s + v, 0); for (let i = 0; i < w.length; i++) if ((r -= w[i]) <= 0) return ITEMS[i]; return 'zoom'; }
function use(G, K, back) {
  const it = K.item, s = dsin(K.hd), c = dcos(K.hd); if (--K.count <= 0) { K.item = null; K.count = 0; } K.ai.use = .7 + G.rng() * 1.5; emit(G, 'use', K, { item: it });
  if (it === 'zoom' || it === 'zoom3') return addBoost(K, 1.25, 1);
  if (it === 'cone') { K.cone = 9; return; }
  if (it === 'mud') { if (back !== false) return void G.muds.push({ x: K.x - s * 2.6, z: K.z - c * 2.6, y: K.gy, i: K.i, o: K.k, t: 0 }); }
  if (it === 'bark') { for (const O of G.karts) if (O !== K && sq(O.x - K.x) + sq(O.z - K.z) < 170) hit(G, O, K, 'bark'); return; }
  if (it === 'ball') { const d = back ? -1 : 1, v = d > 0 ? Math.max(34, K.v + 12) : 24; G.shots.push({ id: ++G.ids, type: it, x: K.x + s * 2.4 * d, z: K.z + c * 2.4 * d, y: K.gy, vx: s * d * v, vz: c * d * v, i: K.i, lat: K.lat, o: K.k, t: 0, n: 0 }); return; }
  let target = -1; if (it === 'squirrel') { for (const O of G.karts) if (O !== K && !O.done && (target < 0 || O.prog > G.karts[target].prog)) target = O.k; } else for (const O of G.karts) if (O.prog > K.prog && !O.done && O !== K && (target < 0 || O.prog < G.karts[target].prog)) target = O.k;
  G.shots.push({ id: ++G.ids, type: it, s: K.prog + 3, lat: K.lat, x: K.x + s * 3, z: K.z + c * 3, y: K.gy, i: K.i, o: K.k, target, t: 0, n: 0 });
}
function hit(G, K, by, how) {
  if (K.inv > 0 || K.spin > 0 || K.done) return false;
  if (K.cone > 0) { K.cone = 0; K.inv = .8; emit(G, 'block', K); return true; }
  const soft = how === 'mud' || how === 'hydrant' || how === 'sprinkler' || flock(how); K.spin = soft ? .95 : 1.25; K.spinDir = K.spinDir > 0 ? -1 : 1; K.v *= soft ? .5 : .3; K.drift = 0; K.charge = 0; K.boost = 0; K.squash = .4;
  if (how === 'bass') { K.grab = K.spin = BASS.hold; K.v = 0; }
  const lost = Math.min(3, K.bones); K.bones -= lost; emit(G, 'hit', K, { by: by ? by.k : -1, how, lost }); return true;
}
function objects(G, dt) {
  const T = G.T;
  for (const h of G.haz) if (h.at.live) for (const K of G.karts) if (K.y - h.at.y < 1.7 && touches(T, h, h.at, K)) {
    if (h.k === 'barrel') { if (K.inv > 0 && !K.spin) continue; h.off = 7; h.at.live = false; if (!K.boost) K.v *= .62; if (K.drift) endDrift(G, K, false); emit(G, 'bonk', K, { x: h.at.x, y: h.at.y, z: h.at.z, v: K.v }); break; } // a boosting kart ploughs through
    hit(G, K, null, h.k);
  }
  for (const b of G.boxes) { if (b.off > 0) { b.off -= dt; continue; } for (const K of G.karts) if (sq(K.x - b.x) + sq(K.z - b.z) < 2.9 && K.y - b.y < 2.4) { b.off = 4; emit(G, 'box', K, { x: b.x, y: b.y, z: b.z }); if (!K.item && !K.roll && !K.done) K.roll = 1.5; break; } }
  for (const b of G.bones) { if (b.off > 0) { b.off -= dt; continue; } for (const K of G.karts) if (sq(K.x - b.x) + sq(K.z - b.z) < 2.4 && K.y - b.y < 2.4) { b.off = 12; if (K.bones < MAX_BONES) K.bones++; emit(G, 'bone', K); break; } }
  for (let q = G.muds.length - 1; q >= 0; q--) { const m = G.muds[q]; m.t += dt; let gone = m.t > 45; for (const K of G.karts) if (!K.air && (m.t > .6 || K.k !== m.o) && sq(K.x - m.x) + sq(K.z - m.z) < 3 && hit(G, K, G.karts[m.o], 'mud')) { gone = true; break; } if (gone) G.muds.splice(q, 1); }
  for (let q = G.shots.length - 1; q >= 0; q--) {
    const s = G.shots[q]; s.t += dt; let gone = s.t > (s.type === 'squirrel' ? 22 : 9);
    if (s.type === 'ball') {
      s.x += s.vx * dt; s.z += s.vz * dt; T.locate(s.x, s.z, s.i, loc); s.i = loc.i; s.lat = loc.lat; s.y = loc.y + sandH(T, loc.i, loc.f, loc.lat) + T.dip(loc.i, loc.f, loc.lat);
      if (Math.abs(s.lat) > T.wall - .5) { const h = T.hd[s.i], rx = -dcos(h), rz = dsin(h), d = s.vx * rx + s.vz * rz; if (d * s.lat > 0) { s.vx -= 2 * d * rx; s.vz -= 2 * d * rz; if (++s.n > 4) gone = true; emit(G, 'bounce', null, { x: s.x, z: s.z }); } }
    } else {
      const O = s.target >= 0 ? G.karts[s.target] : null, gap = O ? O.prog - s.s : 99; s.s += (s.type === 'squirrel' ? 46 : 38) * dt;
      s.lat = approach(s.lat, O && gap < 40 ? O.lat : T.line[s.i] * .5, (gap < 16 ? 16 : 6) * dt); const u = s.s / T.ds, i = Math.floor(u), f = u - i, a = T.pos(i, s.lat, tmp), ax = a.x, ay = a.y, az = a.z, b = T.pos(i + 1, s.lat, tmp); s.px = s.x; s.pz = s.z; s.x = ax + (b.x - ax) * f; s.z = az + (b.z - az) * f; s.y = ay + (b.y - ay) * f + sandH(T, ((i % T.n) + T.n) % T.n, f, s.lat); s.i = ((i % T.n) + T.n) % T.n;
      if (O && (gap < -4 || O.done)) gone = true;
    }
    if (!gone) for (const K of G.karts) { if ((K.k === s.o && (s.type !== 'ball' || s.t < .5)) || K.y - s.y > 2.6) continue; if (s.type === 'squirrel' && K.k !== s.target) continue; if (sq(K.x - s.x) + sq(K.z - s.z) < 3.4 && hit(G, K, G.karts[s.o], s.type)) { gone = true; break; } }
    if (!gone && s.type !== 'squirrel') for (let m = G.muds.length - 1; m >= 0; m--) if (sq(G.muds[m].x - s.x) + sq(G.muds[m].z - s.z) < 2) { G.muds.splice(m, 1); gone = true; break; }
    if (gone) { emit(G, 'poof', null, { x: s.x, y: s.y, z: s.z }); G.shots.splice(q, 1); }
  }
}
function bump(G, A, B) {
  const dx = B.x - A.x, dz = B.z - A.z, q = dx * dx + dz * dz; if (q > 4.4 || q < 1e-6 || Math.abs(A.y - B.y) > 1.6) return;
  const d = dsqrt(q), nx = dx / d, nz = dz / d, o = 2.1 - d; if (o <= 0) return; const ma = A.st.mass * (A.boost ? 1.4 : 1), mb = B.st.mass * (B.boost ? 1.4 : 1), a = mb / (ma + mb), b = 1 - a;
  A.x -= nx * o * a; A.z -= nz * o * a; B.x += nx * o * b; B.z += nz * o * b;
  const avx = dsin(A.vd) * A.v, avz = dcos(A.vd) * A.v, bvx = dsin(B.vd) * B.v, bvz = dcos(B.vd) * B.v, rel = (avx - bvx) * nx + (avz - bvz) * nz; if (rel <= 0) return;
  shove(A, avx, avz, -nx * rel * a * 1.2, -nz * rel * a * 1.2); shove(B, bvx, bvz, nx * rel * b * 1.2, nz * rel * b * 1.2); if (rel > 2.5) emit(G, 'bump', A, { b: B.k, f: rel });
}
function shove(K, vx, vz, ax, az) { if (K.v < 1) return; vx += ax; vz += az; const v = dsqrt(vx * vx + vz * vz); K.v = Math.max(K.v * .8, Math.min(K.v * 1.1, v)); if (v > 1) K.vd = wrapA(K.vd + clamp(wrapA(datan2(vx, vz) - K.vd), -.35, .35)); }
function rank(G) { const o = G.karts.slice().sort((a, b) => (a.done && b.done ? a.fin - b.fin : a.done ? -1 : b.done ? 1 : b.prog - a.prog) || a.k - b.k); o.forEach((K, i) => { K.place = i + 1; }); }
function finishRest(G) { const left = G.karts.filter(K => !K.done).sort((a, b) => b.prog - a.prog || a.k - b.k); for (const K of left) { K.done = G.t - (COUNT - .6) + Math.max(.05, (G.laps * G.T.L - K.prog) / (K.st.vmax * .9)); K.fin = ++G.finished; } rank(G); G.over = true; emit(G, 'over', null); }

// ---- computer drivers (also takes the wheel for you after the finish) ----
function drive(G, K, o) {
  const T = G.T, A = K.ai; o.gas = 1; o.brake = 0; o.item = false; o.back = false; o.gear = 0; o.drift = false; o.steer = 0;
  if (G.phase === 'count') { A.pace = 1; return; }
  // stay in touch with the best human: a little slower when far ahead, a little quicker when far behind
  let h = -1e9; for (const O of G.karts) if (O.human && !O.done && O.prog > h) h = O.prog; const gap = h < -1e8 ? 0 : h - K.prog;
  A.pace = K.done ? .8 : .985 + A.skill * .045 + clamp(gap / 260, -.075, .06);
  const look = 5 + Math.floor(Math.max(0, K.v) * .24), j = (K.i + look) % T.n; let lat = T.line[j] * .8 + A.lane;
  for (const m of G.muds) { const q = (m.i - K.i + T.n) % T.n; if (q > 0 && q < 14) { T.locate(m.x, m.z, m.i, loc); if (Math.abs(loc.lat - lat) < 2) lat = loc.lat + (loc.lat > 0 ? -2.6 : 2.6); } }
  for (const h of T.sand) { const q = (h.i + SAND.n - K.i + T.n) % T.n; if (q < SAND.n + 16 && A.skill > .2) lat = -h.s * 5.2; }
  for (const h of G.haz) { const q = (h.at.i - K.i + T.n) % T.n; if (q < 1 || q > (h.len ? 24 : 18)) continue; const o = hazardAt(T, h, G.t + q * T.ds / Math.max(9, K.v), loc2); if (!o.live && h.k !== 'barrel') continue; if (h.k === 'barrel' && h.off > 0) continue; const w = h.k === 'hydrant' || h.k === 'sprinkler' ? 5.4 : h.len || h.k === 'bass' ? 4.2 : h.k === 'bear' ? 3.4 : 2.7; if (Math.abs(o.lat - lat) < w) lat = o.lat + (o.lat > 0 ? -w : w); }
  if (!K.item && !K.roll) for (const b of G.boxes) { const q = (b.i - K.i + T.n) % T.n; if (q > 2 && q < 22 && !b.off && Math.abs(b.lat - K.lat) < 2.4) { lat = b.lat; break; } }
  for (const r of T.ramps) { const q = (r.i - K.i + T.n) % T.n; if (q < 16) lat = clamp(lat, -3, 3); }
  const p = T.pos(j, clamp(lat, -5.6, 5.6), tmp), want = datan2(p.x - K.x, p.z - K.z), err = wrapA(want - K.hd); o.steer = clamp(-err * 3.2, -1, 1);
  const bend = Math.abs(T.cv[(K.i + 6) % T.n]) + Math.abs(T.cv[(K.i + 14) % T.n]);
  if (A.skill > .35 && bend > .05 && K.v > 15 && Math.abs(err) > .1 || K.drift && bend > .03 && K.charge < 2.7) o.drift = !(K.drift && err * K.drift > .35);
  if (Math.abs(err) > .7) { o.gas = .5; if (Math.abs(err) > 1.4 && K.v > 9) o.brake = .7; }
  A.stuck = K.v < 2.5 && !K.spin ? A.stuck + TICK : 0; if (A.stuck > 1.2) { o.gas = 0; o.brake = 1; o.steer = -o.steer; if (A.stuck > 2.2) A.stuck = 0; }
  if (K.item && !K.done && (A.use -= TICK) <= 0 && !K.prevItem) {
    const it = K.item, straight = bend < .03; let ahead = 1e9, behind = 1e9; for (const O of G.karts) if (O !== K) { const g = O.prog - K.prog; if (g > 0) ahead = Math.min(ahead, g); else behind = Math.min(behind, -g); }
    if (it === 'ball') { if (ahead < 24 && straight) o.item = true; else if (behind < 12) { o.item = true; o.back = true; } } else if (it === 'mud') o.item = behind < 25; else if (it === 'bark') o.item = Math.min(ahead, behind) < 11; else if (it === 'cone') o.item = true; else if (it === 'squeaky') o.item = ahead < 90; else o.item = straight;
    if (A.use < -9) o.item = true;
  }
}

// ---- saving, rewinding and comparing (online races) ----
const cloneKart = (o, K) => { const laps = o.laps, ai = o.ai; Object.assign(o, K); o.laps = laps; laps.length = 0; for (const v of K.laps) laps.push(v); o.ai = Object.assign(ai, K.ai); };
/** Makes race D exactly like race S (both made by createRace with the same course and racers). */
export function copyRace(D, S) {
  for (const k of ['tick', 't', 'phase', 'over', 'finished', 'after', 'ids']) D[k] = S[k]; D.rng.set(S.rng.get()); D.ev.length = 0;
  S.karts.forEach((K, i) => cloneKart(D.karts[i], K)); S.boxes.forEach((b, i) => { D.boxes[i].off = b.off; }); S.bones.forEach((b, i) => { D.bones[i].off = b.off; }); S.haz.forEach((h, i) => { D.haz[i].off = h.off; }); D.muds = S.muds.map(m => ({ ...m })); D.shots = S.shots.map(m => ({ ...m }));
}
const F = new Float64Array(1), U = new Int32Array(F.buffer);
export function hashRace(G) { let h = G.tick | 0; const add = v => { F[0] = v; h = Math.imul(h ^ U[0], 16777619); h = Math.imul(h ^ U[1] ^ (h >>> 13), 16777619); }; for (const K of G.karts) { add(K.x); add(K.z); add(K.y); add(K.v); add(K.hd); add(K.prog); add(K.bones); add(K.spin); } for (const s of G.shots) { add(s.x); add(s.z); } for (const h of G.haz) if (h.off > 0) add(h.off); for (const v of G.rng.get()) add(v); return h | 0; }
