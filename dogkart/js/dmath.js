// Repeatable maths: only + - * / and Math.abs/min/max/floor/round/imul, which every browser computes identically.
// (Same approach as the arcade's Dirtbox Rally, so runs can be replayed and verified later.)
export const PI = 3.141592653589793, TAU = 2 * PI;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const approach = (v, t, s) => (v < t ? Math.min(v + s, t) : Math.max(v - s, t));
export const wrapA = a => a - TAU * Math.floor((a + PI) / TAU);
const N = 4096, SIN = new Float64Array(N + 1);
for (let i = 0; i <= N; i++) { let x = i / N * TAU; if (x > PI) x -= TAU; let t = x, s = x; for (let k = 1; k < 16; k++) { t = -t * x * x / ((2 * k) * (2 * k + 1)); s += t; } SIN[i] = s; }
export function dsin(a) { const u = a * (N / TAU), f = Math.floor(u), i = ((f % N) + N) % N, t = u - f; return SIN[i] + (SIN[i + 1] - SIN[i]) * t; }
export const dcos = a => dsin(a + PI / 2);
const at = z => { const q = z * z; return z * (0.9998660 + q * (-0.3302995 + q * (0.1801410 + q * (-0.0851330 + q * 0.0208351)))); };
export function datan2(y, x) { const ax = Math.abs(x), ay = Math.abs(y); if (!ax && !ay) return 0; let a = ax >= ay ? at(ay / ax) : PI / 2 - at(ax / ay); if (x < 0) a = PI - a; return y < 0 ? -a : a; }
export function dsqrt(x) { if (!(x > 0)) return 0; let y = x, g = 1; while (y > 4) { y *= .25; g *= 2; } while (y < .25) { y *= 4; g *= .5; } let r = .5 + .5 * y; for (let i = 0; i < 6; i++) r = .5 * (r + y / r); return r * g; }
export function makeRng(hex) {
  const h = String(hex).padEnd(32, '0'); let a = parseInt(h.slice(0, 8), 16) | 0, b = parseInt(h.slice(8, 16), 16) | 0, c = parseInt(h.slice(16, 24), 16) | 0, d = parseInt(h.slice(24, 32), 16) | 0;
  const next = () => { const t = (((a + b) | 0) + d) | 0; d = (d + 1) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); c = (c + t) | 0; return (t >>> 0) / 4294967296; };
  for (let i = 0; i < 15; i++) next(); next.get = () => [a, b, c, d]; next.set = v => { [a, b, c, d] = v; }; return next;
}
