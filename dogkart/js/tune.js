// Kart tuning: three parts, each stock or one of two trade-offs. A tune is one whole number, 0 = stock.
// The numbers here are race rules: every device in a room must have the same ones, so change ROOM_RULES (net.js) with them. Never raise RULES for
// them: a stock kart drives as if this file did not exist, and time trials are always stock (createRace), so the leaderboards never see a part.
/** The medal points that open the garage. */
export const TUNE_AT = 30;
/** d: what it adds to dogStats(). good, bad: what the player reads. */
export const PARTS = [
  { id: 'tires', name: 'Tires', o: [{ name: 'Stock tires' }, { name: 'Mud tires', good: 'Faster on grass, sand and dirt', bad: 'Slower on pavement', d: { off: .13, vmax: -.14 } }, { name: 'Slick tires', good: 'Faster on pavement', bad: 'Much slower on grass, sand and dirt', d: { vmax: .14, off: -.13 } }] },
  { id: 'gears', name: 'Gears', o: [{ name: 'Stock gears' }, { name: 'Short gears', good: 'Quicker pickup', bad: 'Lower top speed', d: { acc: 2.6, vmax: -.13 } }, { name: 'Tall gears', good: 'Higher top speed', bad: 'Slower pickup', d: { vmax: .17, acc: -2.3 } }] },
  { id: 'frame', name: 'Frame', o: [{ name: 'Stock frame' }, { name: 'Light frame', good: 'Turns tighter', bad: 'Gets shoved around', d: { turn: .09, mass: -.3 } }, { name: 'Heavy frame', good: 'Shoves others aside', bad: 'Turns wider', d: { mass: .4, turn: -.09 } }] },
];
export const TUNES = 27;
export const cleanTune = v => (Number.isInteger(v) && v > 0 && v < TUNES ? v : 0);
/** Which choice (0, 1, 2) a tune has for each part, and back. */
export const split = t => [t % 3, Math.floor(t / 3) % 3, Math.floor(t / 9) % 3];
export const join = ([a, b, c]) => a + b * 3 + c * 9;
/** A dog's numbers with the parts on. Stock comes back untouched. */
export function tuned(st, t) { t = cleanTune(t); if (!t) return st; const s = { ...st }; split(t).forEach((c, i) => { const d = PARTS[i].o[c].d; for (const k in d) s[k] += d[k]; }); return s; }
/** The tune somebody with this many medal points may race with. */
export const allowed = (t, points) => (points >= TUNE_AT ? cleanTune(t) : 0);
