// shots.js — deterministic setups for the screenshots, driven by the page URL.
// ?shot=start shows the title screen, ?shot=play a live mid-match moment,
// ?shot=goal the celebration after a goal, ?shot=end the full-time screen.
// A seed keeps the crowd and the play identical every time, so a screenshot
// taken today is the same one taken tomorrow.

import { FORMATIONS, PITCH } from './config.js';
import { PHASES, registerGoal, resetKickoff, startMatch, startShootout } from './match.js';

function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Apply a shot setup to a fresh match. Returns true when a shot was applied. */
export function applyShot(match, params, sound) {
  const shot = params.get('shot');
  if (!shot) return false;
  const seed = Number(params.get('seed') || '1');
  const rand = mulberry32(seed * 7919 + 13);

  if (shot === 'start') {
    match.phase = PHASES.MENU;
    return true;
  }

  if (shot === 'play') {
    startMatch(match, null);
    match.phase = PHASES.PLAY;
    match.clock = 41; // 34th in-game minute
    match.score = { home: 1, away: 0 };
    match.possession = { home: 24, away: 17 };
    match.events = ["12'  Shot saved — Crimson Rovers", "34'  GOAL — Azure FC (1-0)"];
    // A live moment: the blue forward dribbling at the red box, defenders closing.
    const ball = match.ball;
    ball.owner = match.players[4]; // home forward
    ball.x = PITCH.x + PITCH.width * 0.68;
    ball.y = PITCH.y + PITCH.height * 0.42;
    const forward = match.players[4];
    forward.x = ball.x - 16;
    forward.y = ball.y;
    forward.facing = 0;
    match.controlled = forward;
    // Red defenders closing in, blue midfielder supporting.
    match.players[6].x = PITCH.x + PITCH.width * 0.74;
    match.players[6].y = PITCH.y + PITCH.height * 0.30;
    match.players[7].x = PITCH.x + PITCH.width * 0.72;
    match.players[7].y = PITCH.y + PITCH.height * 0.58;
    match.players[8].x = PITCH.x + PITCH.width * 0.55;
    match.players[8].y = PITCH.y + PITCH.height * 0.60;
    match.players[5].x = PITCH.x + PITCH.width - 90;
    match.players[5].y = PITCH.y + PITCH.height * 0.5;
    return true;
  }

  if (shot === 'goal') {
    startMatch(match, null);
    match.phase = PHASES.PLAY;
    match.clock = 63; // 52nd in-game minute
    match.score = { home: 0, away: 0 }; // registerGoal below makes it 1-0
    match.ball.lastTouch = 'home';
    match.ball.x = PITCH.x + PITCH.width - 8;
    match.ball.y = PITCH.y + PITCH.height / 2 - 10;
    match.ball.owner = null;
    registerGoal(match, 'home', null);
    match.phaseTime = 1.2; // mid-celebration
    return true;
  }

  if (shot === 'shootout') {
    startMatch(match, null);
    match.score = { home: 2, away: 2 };
    match.clock = 120;
    startShootout(match, null);
    match.shootout.home = [true, true, false, true];
    match.shootout.away = [true, false, true, true];
    match.shootout.turn = 'home';
    match.shootout.sub = 'aim';
    match.shootout.subTime = 0;
    return true;
  }

  if (shot === 'end') {
    startMatch(match, null);
    match.score = { home: 2, away: 2 };
    match.stats = { homeShots: 9, awayShots: 6, homePasses: 41, awayPasses: 33 };
    match.possession = { home: 68, away: 52 };
    match.scorerGoals = { 'E. Shah': 2, 'F. Cole': 1, 'J. Hale': 1 };
    // Won on penalties after a 2-2 draw: the shootout is the story of the night.
    match.shootout = { home: [true, true, false, true, true], away: [true, false, true, true, false], turn: 'away', sub: 'done', subTime: 0 };
    match.events = [
      "78'  GOAL — Azure FC (2-1)",
      "52'  GOAL — Azure FC (1-1)",
      "23'  GOAL — Crimson Rovers (0-1)",
    ];
    match.clock = 120;
    match.phase = PHASES.FULL_TIME;
    match.phaseTime = 0.5;
    match.banner = { text: 'FULL TIME', sub: 'AZURE FC WIN ON PENALTIES 4-3!', until: 999 };
    // Players scattered where the final whistle found them.
    match.players.forEach((player, i) => {
      const formation = FORMATIONS[player.team][player.index];
      player.x = PITCH.x + formation.x * PITCH.width + (rand() - 0.5) * 160;
      player.y = PITCH.y + formation.y * PITCH.height + (rand() - 0.5) * 120;
    });
    return true;
  }

  return false;
}

export { resetKickoff };
