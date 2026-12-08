// match.js — the match itself: players, the ball, the clock, the score and the
// state machine (menu -> kickoff -> play -> goal -> play -> full time). This is
// the only file that knows the rules: kickoffs, throw-ins, corners, goal kicks,
// goals, the 90-minute clock and the full-time whistle.

import {
  BALL_RADIUS,
  FORMATIONS,
  MATCH_SECONDS,
  IN_GAME_MINUTES,
  PITCH,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SPRINT_MULTIPLIER,
  STAMINA_DRAIN_PER_SEC,
  STAMINA_MAX,
  STAMINA_REGEN_PER_SEC,
  TEAMS,
} from './config.js';
import {
  attackGoalX,
  bestPassTarget,
  defendGoalX,
  updateAiPlayer,
} from './ai.js';
import {
  carryBall,
  clamp,
  createBall,
  distance,
  kickBall,
  resolveBallBounds,
  separatePlayers,
  tryTrapBall,
  updateBall,
  PASS_SPEED,
  SHOT_SPEED,
} from './physics.js';

export const PHASES = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  RESTART: 'restart',
  FULL_TIME: 'fulltime',
};

export function createPlayer(teamId, index) {
  const formation = FORMATIONS[teamId][index];
  return {
    team: teamId,
    index,
    role: formation.role,
    number: formation.number,
    x: PITCH.x + formation.x * PITCH.width,
    y: PITCH.y + formation.y * PITCH.height,
    facing: teamId === 'home' ? 0 : Math.PI,
    stamina: STAMINA_MAX,
    sprinting: false,
    celebrate: 0, // seconds left of a goal celebration run
    skin: TEAMS[teamId].skinTones[index % TEAMS[teamId].skinTones.length],
  };
}

export function createMatch() {
  const players = [];
  for (let i = 0; i < 5; i++) players.push(createPlayer('home', i));
  for (let i = 0; i < 5; i++) players.push(createPlayer('away', i));
  return {
    phase: PHASES.MENU,
    players,
    ball: createBall(),
    score: { home: 0, away: 0 },
    clock: 0, // real seconds played
    phaseTime: 0, // seconds in the current phase
    controlled: players[3], // the blue midfielder the human starts with
    lastScorer: null,
    lastGoalTeam: null,
    banner: null, // { text, sub, until } shown over the pitch
    restart: null, // { kind, team, x, y } when play restarts after the ball leaves
    events: [], // text log of the match, newest last
    goalFlash: 0,
    stats: { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 },
  };
}

/** In-game minutes on the clock: 120 real seconds stand for a 90-minute match. */
export function matchMinute(match) {
  return Math.min(IN_GAME_MINUTES, Math.floor((match.clock / MATCH_SECONDS) * IN_GAME_MINUTES) + 1);
}

export function clockText(match) {
  const minute = matchMinute(match);
  return `${String(minute).padStart(2, '0')}'`;
}

export function logEvent(match, text) {
  match.events.push(`${clockText(match)}  ${text}`);
  if (match.events.length > 6) match.events.shift();
}

export function showBanner(match, text, sub, seconds) {
  match.banner = { text, sub, until: match.clock + seconds };
}

/** Put everyone back in formation for a kickoff, the ball on the centre spot. */
export function resetKickoff(match, kickingTeam) {
  match.players.forEach((player) => {
    const formation = FORMATIONS[player.team][player.index];
    player.x = PITCH.x + formation.x * PITCH.width;
    player.y = PITCH.y + formation.y * PITCH.height;
    player.facing = player.team === 'home' ? 0 : Math.PI;
    player.celebrate = 0;
  });
  match.ball = createBall();
  const kicker = match.players.find(
    (p) => p.team === kickingTeam && p.role === 'forward',
  );
  match.ball.owner = kicker;
  match.ball.x = kicker.x - (kickingTeam === 'home' ? 14 : -14);
  match.ball.y = kicker.y;
  if (kickingTeam === 'home') match.controlled = match.players[3];
  match.phase = PHASES.KICKOFF;
  match.phaseTime = 0;
}

/** Start the match from the menu. */
export function startMatch(match, sound) {
  match.score = { home: 0, away: 0 };
  match.clock = 0;
  match.events = [];
  match.stats = { homeShots: 0, awayShots: 0, homePasses: 0, awayPasses: 0 };
  resetKickoff(match, 'home');
  showBanner(match, 'KICK OFF', 'Azure FC get us underway at Kings Park Arena', 2.5);
  logEvent(match, 'Kick off — Azure FC vs Crimson Rovers');
  sound?.whistle(1);
}

/** The human's player: the blue outfield player nearest the ball, switching live. */
export function pickControlledPlayer(match) {
  const ball = match.ball;
  let best = null;
  let bestDist = Infinity;
  for (const player of match.players) {
    if (player.team !== 'home' || player.role === 'goalkeeper') continue;
    const d = distance(player, ball);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

/** Shoot toward the mouse (or the goal, if the mouse is off the pitch). */
export function shoot(match, from, target, sound) {
  const goalX = attackGoalX(from.team);
  const goalY = PITCH.y + PITCH.height / 2;
  const aimX = target && target.inside ? target.x : goalX;
  // The AI aims at the goal with a human-sized error; the human aims with the mouse.
  const aimY = target && target.inside ? target.y : goalY + (Math.random() * 110 - 55);
  const angle = Math.atan2(aimY - from.y, aimX - from.x);
  const distToGoal = Math.hypot(goalX - from.x, goalY - from.y);
  const loft = distToGoal > 260 ? 320 + Math.random() * 120 : 0;
  kickBall(match.ball, from, angle, SHOT_SPEED, loft);
  if (from.team === 'home') match.stats.homeShots++;
  else match.stats.awayShots++;
  sound?.kick(1);
}

/** Pass to the teammate most open in the direction of the mouse. */
export function pass(match, from, target, sound) {
  const angle = Math.atan2(target.y - from.y, target.x - from.x);
  const mate = bestPassTarget(from, match.players, angle);
  if (!mate) return false;
  const passAngle = Math.atan2(mate.y - from.y, mate.x - from.x);
  kickBall(match.ball, from, passAngle, PASS_SPEED, 0);
  if (from.team === 'home') match.stats.homePasses++;
  else match.stats.awayPasses++;
  sound?.kick(0.5);
  return true;
}

/** A goal: update the score, celebrate, and set up the restart kickoff. */
export function registerGoal(match, scoringTeam, sound) {
  match.score[scoringTeam]++;
  match.lastGoalTeam = scoringTeam;
  const scorer = match.ball.lastTouch === scoringTeam
    ? match.players.find((p) => p.team === scoringTeam && p.role === 'forward')
    : null;
  match.lastScorer = scorer;
  match.phase = PHASES.GOAL;
  match.phaseTime = 0;
  match.goalFlash = 1;
  match.players
    .filter((p) => p.team === scoringTeam)
    .forEach((p) => { p.celebrate = 3.2; });
  const teamName = TEAMS[scoringTeam].name;
  showBanner(match, 'GOAL!', `${teamName} score — ${match.score.home} : ${match.score.away}`, 3);
  logEvent(match, `GOAL — ${teamName} (${match.score.home}-${match.score.away})`);
  sound?.cheer(1);
  sound?.whistle(1);
}

/** Work out who restarts and where, after the ball leaves the pitch. */
export function handleOutOfPlay(match, outcome) {
  const ball = match.ball;
  const lastTouch = ball.lastTouch || 'home';
  const restartingTeam = lastTouch === 'home' ? 'away' : 'home';
  if (outcome === 'out-side') {
    const x = clamp(ball.x, PITCH.x + 24, PITCH.x + PITCH.width - 24);
    const y = ball.y <= PITCH.y + 20 ? PITCH.y + 14 : PITCH.y + PITCH.height - 14;
    placeRestart(match, 'THROW-IN', restartingTeam, x, y);
  } else {
    // The ball crossed a goal line without scoring.
    const attackingEnd = ball.x < PITCH.x + PITCH.width / 2;
    const isCorner = (attackingEnd && lastTouch === 'home') || (!attackingEnd && lastTouch === 'away');
    if (isCorner) {
      const x = ball.x < PITCH.x + PITCH.width / 2 ? PITCH.x + 24 : PITCH.x + PITCH.width - 24;
      const y = ball.y < PITCH.y + PITCH.height / 2 ? PITCH.y + 24 : PITCH.y + PITCH.height - 24;
      placeRestart(match, 'CORNER', restartingTeam, x, y);
    } else {
      const x = ball.x < PITCH.x + PITCH.width / 2 ? PITCH.x + 130 : PITCH.x + PITCH.width - 130;
      placeRestart(match, 'GOAL KICK', restartingTeam, x, PITCH.y + PITCH.height / 2);
    }
  }
  match.ball.vx = 0;
  match.ball.vy = 0;
}

function placeRestart(match, kind, team, x, y) {
  const taker = nearestOutfieldTo(match, team, x, y);
  match.restart = { kind, team, x, y };
  match.ball.x = x;
  match.ball.y = y;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.owner = taker;
  match.phase = PHASES.RESTART;
  match.phaseTime = 0;
  showBanner(match, kind, `${TEAMS[team].name} to restart`, 1.6);
  logEvent(match, `${kind} — ${TEAMS[team].name}`);
}

function nearestOutfieldTo(match, team, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const p of match.players) {
    if (p.team !== team || p.role === 'goalkeeper') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** One simulation step. `input` and `sound` may be null in scripted shots. */
export function updateMatch(match, input, sound, dt) {
  dt = Math.min(dt, 0.05);
  match.phaseTime += dt;
  if (match.goalFlash > 0) match.goalFlash = Math.max(0, match.goalFlash - dt * 0.8);

  switch (match.phase) {
    case PHASES.MENU:
      updateMenuScene(match, dt);
      return;
    case PHASES.KICKOFF:
      if (match.phaseTime > 0.9) {
        match.phase = PHASES.PLAY;
        match.phaseTime = 0;
      }
      break;
    case PHASES.GOAL:
      updateCelebration(match, dt);
      if (match.phaseTime > 3.2) {
        resetKickoff(match, match.lastGoalTeam === 'home' ? 'away' : 'home');
      }
      return;
    case PHASES.RESTART:
      if (match.phaseTime > 1.1) {
        match.phase = PHASES.PLAY;
        match.phaseTime = 0;
      }
      break;
    case PHASES.FULL_TIME:
      updateMenuScene(match, dt);
      return;
    default:
      break;
  }

  // ---- clock: only the play phases count toward full time ----
  match.clock += dt;
  if (match.clock >= MATCH_SECONDS) {
    endMatch(match, sound);
    return;
  }
  if (match.banner && match.clock > match.banner.until) match.banner = null;

  // ---- the human's player ----
  if (match.ball.owner && match.ball.owner.team === 'home') pickControlledPlayer(match);
  else if (!match.ball.owner) pickControlledPlayer(match);
  const controlled = match.controlled;

  if (input) {
    const move = input.moveVector();
    const wantSprint = input.sprinting && controlled.stamina > 1 && (move.x !== 0 || move.y !== 0);
    const speed = PLAYER_SPEED * (wantSprint ? SPRINT_MULTIPLIER : 1);
    controlled.sprinting = wantSprint;
    if (move.x !== 0 || move.y !== 0) {
      controlled.x += move.x * speed * dt;
      controlled.y += move.y * speed * dt;
      controlled.facing = Math.atan2(move.y, move.x);
    }
    if (wantSprint) {
      controlled.stamina = Math.max(0, controlled.stamina - STAMINA_DRAIN_PER_SEC * dt);
    } else {
      controlled.stamina = Math.min(STAMINA_MAX, controlled.stamina + STAMINA_REGEN_PER_SEC * dt);
    }
    // Aim with the mouse: face the cursor when it is over the pitch.
    if (input.mouse.inside) {
      const aim = Math.atan2(input.mouse.y - controlled.y, input.mouse.x - controlled.x);
      if (match.ball.owner === controlled) controlled.facing = aim;
    }
    // Shoot or pass when the human has the ball.
    if (match.ball.owner === controlled) {
      if (input.clicked || input.wasPressed(' ')) {
        shoot(match, controlled, input.mouse, sound);
      } else if (input.rightClicked || input.wasPressed('x')) {
        pass(match, controlled, input.mouse, sound);
      }
    }
  }

  // ---- everyone else ----
  for (const player of match.players) {
    if (player === controlled) continue;
    if (player.celebrate > 0) player.celebrate -= dt;
    const action = updateAiPlayer(player, match, dt);
    if (action === 'shoot' && match.ball.owner === player) {
      shoot(match, player, null, sound);
    } else if (action === 'pass' && match.ball.owner === player) {
      const goalX = attackGoalX(player.team);
      pass(match, player, { x: goalX, y: PITCH.y + PITCH.height / 2 }, sound);
    }
  }

  // ---- the ball ----
  if (match.ball.owner) {
    carryBall(match.ball);
    // A sprinting dribble knocks the ball a touch further ahead.
    if (match.ball.owner.sprinting) {
      match.ball.x += Math.cos(match.ball.owner.facing) * 14 * dt;
      match.ball.y += Math.sin(match.ball.owner.facing) * 14 * dt;
    }
  } else {
    updateBall(match.ball, dt);
    // Anyone can trap a loose ball; the nearest player usually gets there first.
    for (const player of match.players) {
      if (tryTrapBall(player, match.ball)) break;
    }
  }
  const outcome = resolveBallBounds(match.ball);
  if (outcome === 'goal-home') registerGoal(match, 'home', sound);
  else if (outcome === 'goal-away') registerGoal(match, 'away', sound);
  else if (outcome === 'out-side' || outcome === 'out-end') handleOutOfPlay(match, outcome);

  // Keep bodies inside the pitch and apart.
  for (const player of match.players) {
    player.x = clamp(player.x, PITCH.x - 6, PITCH.x + PITCH.width + 6);
    player.y = clamp(player.y, PITCH.y - 6, PITCH.y + PITCH.height + 6);
  }
  separatePlayers(match.players);
}

/** Idle motion behind the menu and full-time screens: players warm up, ball rolls. */
function updateMenuScene(match, dt) {
  const t = match.clock + match.phaseTime;
  match.players.forEach((player, i) => {
    const formation = FORMATIONS[player.team][player.index];
    const baseX = PITCH.x + formation.x * PITCH.width;
    const baseY = PITCH.y + formation.y * PITCH.height;
    player.x = baseX + Math.sin(t * 0.9 + i * 1.7) * 10;
    player.y = baseY + Math.cos(t * 0.7 + i * 2.3) * 8;
    player.facing = player.team === 'home' ? 0 : Math.PI;
  });
  match.ball.x = PITCH.x + PITCH.width / 2 + Math.sin(t * 0.5) * 30;
  match.ball.y = PITCH.y + PITCH.height / 2 + Math.cos(t * 0.4) * 18;
}

/** Celebrating players run little arcs with their arms up; the ball stays put. */
function updateCelebration(match, dt) {
  for (const player of match.players) {
    if (player.celebrate > 0) {
      player.celebrate -= dt;
      const dir = player.team === 'home' ? 1 : -1;
      player.x += dir * 26 * dt;
      player.y += Math.sin(match.phaseTime * 6 + player.index) * 14 * dt;
      player.facing = Math.atan2(Math.sin(match.phaseTime * 6) * 0.4, dir);
    }
  }
}

/** The final whistle: stop the clock and show the result. */
function endMatch(match, sound) {
  match.clock = MATCH_SECONDS;
  match.phase = PHASES.FULL_TIME;
  match.phaseTime = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  const { home, away } = match.score;
  const result = home > away ? 'AZURE FC WIN THE CUP!' : home < away ? 'CRIMSON ROVERS TAKE IT' : 'HONOURS EVEN AT KINGS PARK';
  showBanner(match, 'FULL TIME', result, 999);
  logEvent(match, `Full time — ${home} : ${away}`);
  sound?.whistle(3);
  sound?.cheer(home > away ? 1 : 0.6);
}
