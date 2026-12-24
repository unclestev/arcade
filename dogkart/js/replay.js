// A finished time trial as a small text: every tick's steering, squeezed. Used by the game and by the arcade's referee.
import { loadTrack } from './track.js';
import { createRace, step, COUNT } from './sim.js';
import { DOGS } from './dogs.js';

export const START = Math.round((COUNT - .6) * 60), MAX_TICKS = 36000 + START;                // ticks before GO; ten minutes is the limit
/** Leaderboards want more = better: the ticks (1/60 s) left of ten minutes. The arcade's kit shows it as a time again. */
export const scoreOf = ticks => 36000 - (ticks - START);
const b64 = a => { let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }, un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function pipe(bytes, stream, cap) { const rd = new Blob([bytes]).stream().pipeThrough(stream).getReader(), L = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; n += value.length; if (n > cap) { rd.cancel().catch(() => {}); throw new Error('replay too large'); } L.push(value); } const out = new Uint8Array(n); let o = 0; for (const c of L) { out.set(c, o); o += c.length; } return out; }

/** inputs: packInput() of every tick from the first to the one that crossed the line. */
export async function encodeReplay({ board, seed, dog, cls, inputs }) {
  const n = inputs.length, raw = new Uint8Array(n * 3); let p = 100; inputs.forEach((u, i) => { const s = u & 255; raw[i] = s - p; p = s; raw[n + i] = u >> 8; raw[2 * n + i] = u >> 16; });
  return { v: 1, board, seed, dog, cls, n, u: b64(await pipe(raw, new CompressionStream('deflate-raw'), Infinity)) };
}
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
/** Checks the shape and unpacks the bytes, without running the race. */
export async function openReplay(r) {
  if (!r || r.v !== 1 || typeof r.u !== 'string' || r.u.length > MAX_TICKS * 4 || !int(r.n, START + 1, MAX_TICKS) || !int(r.dog, 0, DOGS.length - 1) || !int(r.cls, 0, 2)) throw new Error('bad replay');
  const raw = await pipe(un64(r.u), new DecompressionStream('deflate-raw'), r.n * 3); if (raw.length !== r.n * 3) throw new Error('input count mismatch'); return raw;
}
export async function decodeReplay(r) {
  const raw = await openReplay(r), n = r.n, out = new Array(n); let s = 100;
  for (let i = 0; i < n; i++) { s = (s + raw[i]) & 255; const p = raw[n + i], b = raw[2 * n + i]; if (s > 200 || (p & 15) > 10 || p >> 4 > 10 || b > 63 || b >> 3 > 6) throw new Error('bad replay data'); out[i] = s | (p << 8) | (b << 16); }
  return out;
}
/** Runs the time trial again. trackData: the course file's contents. */
export function runTrial(trackData, seed, { dog, cls }, inputs) {
  const G = createRace(loadTrack(trackData), seed, [{ dog, human: true }], { cls, trial: true }), K = G.karts[0], I = [0];
  for (const u of inputs) { if (K.done) return { finished: false, ticks: G.tick }; I[0] = u; step(G, I); }      // nothing may follow the finish
  return { finished: !!K.done, ticks: G.tick, lap: Math.round(K.best * 60) };
}
