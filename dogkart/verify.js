// Dog Kart's referee module: how UncleStev Arcade's referee checks a time trial.
// Copied from the dogkart repo by its tools/to-arcade.mjs: change it there, not here.
//   quickCheck  runs at post time: cheap checks, then the score is published as PENDING
//   verify      the full replay, run later by the GitHub Actions job (tools/verify-pending.mjs)
import { RULES } from './js/sim.js';
import { openReplay, decodeReplay, runTrial, scoreOf, START } from './js/replay.js';

const LAPS = 3, MIN_LAP = 25 * 60;                    // no course can be lapped in under 25 seconds
const BOARDS = { springlake: 'Spring Lake', addison: 'Addison', bensenville: 'Bensenville', oswego: 'Oswego', yorkville: 'Yorkville', lakeshore: 'Spring Lake Shore' };
// Only the verifier job runs `verify`. The course files are big, so the path is hidden from the Worker's bundler: every game shares that Worker.
const track = board => import(['./js/tracks', board + '.js'].join('/'));
function matchTicket(board, seed, replay) { if (!replay || replay.board !== board || replay.seed !== seed || !Object.hasOwn(BOARDS, board)) throw new Error('This run does not match its ticket.'); }

export default {
  id: 'dogkart', title: 'Dog Kart', rules: RULES,
  boards: BOARDS,
  deferred: true,
  async verify({ board, seed, replay }) {
    matchTicket(board, seed, replay); const r = runTrial((await track(board)).default, seed, replay, await decodeReplay(replay));
    return { finished: r.finished, score: r.finished ? scoreOf(r.ticks) : 0, playMs: r.ticks * 1000 / 60, stats: { lap: r.lap || 0 } };
  },
  async quickCheck({ board, seed, replay, claim }) {
    matchTicket(board, seed, replay); await openReplay(replay); const race = replay.n - START, lap = claim?.stats?.lap;
    if (race < LAPS * MIN_LAP) throw new Error('This run has an impossible time.');
    if (claim?.score !== scoreOf(replay.n) || !Number.isInteger(lap) || lap < MIN_LAP || lap * LAPS > race + LAPS) throw new Error('The time does not match this run.');
    return { finished: true, score: claim.score, playMs: replay.n * 1000 / 60, stats: { lap } };
  },
};
