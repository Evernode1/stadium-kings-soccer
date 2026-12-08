// ai.js — the brains of the red team, the blue teammates and both goalkeepers.
// The nearest red player presses the ball, the rest hold a shifting formation;
// a red player with the ball dribbles upfield and shoots in range; goalkeepers
// track the ball along their line and dive at shots. Blue teammates without the
// ball move into space so a pass always has somewhere to go.

import { DIFFICULTIES, FORMATIONS, PITCH, PLAYER_SPEED } from './config.js';
import { clamp, distance } from './physics.js';

/** The goal a team attacks: home shoots right, away shoots left. */
export function attackGoalX(teamId) {
  return teamId === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

export function defendGoalX(teamId) {
  return teamId === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

/** Where a player stands in formation, shifted toward the ball like a real team. */
export function formationSpot(player, ball, allPlayers) {
  const formation = FORMATIONS[player.team][player.index];
  const home = player.team === 'home';
  const baseX = PITCH.x + formation.x * PITCH.width;
  const baseY = PITCH.y + formation.y * PITCH.height;
  // The whole shape leans toward the ball: defenders push up, attackers drop back.
  const leanX = (ball.x - (PITCH.x + PITCH.width / 2)) * 0.22;
  const leanY = (ball.y - (PITCH.y + PITCH.height / 2)) * 0.18;
  return { x: clamp(baseX + leanX, PITCH.x + 20, PITCH.x + PITCH.width - 20), y: clamp(baseY + leanY, PITCH.y + 20, PITCH.y + PITCH.height - 20) };
}

/** Steer a player toward a point at up to `speed`, facing the way they move. */
export function moveToward(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) return;
  const step = Math.min(dist, speed * dt);
  player.x += (dx / dist) * step;
  player.y += (dy / dist) * step;
  player.facing = Math.atan2(dy, dx);
}

/**
 * Decide what one AI-controlled player does this frame. `controlled` is the blue
 * player the human drives; everyone else is AI. Returns 'shoot' | 'pass' | null
 * when the player has the ball and chooses an action.
 */
export function updateAiPlayer(player, match, dt) {
  const { ball, players } = match;
  const myTeam = players.filter((p) => p.team === player.team);
  const goalX = attackGoalX(player.team);
  const goalY = PITCH.y + PITCH.height / 2;
  // Difficulty shapes the red team: faster, longer shooting range, less error.
  const diff = DIFFICULTIES[match.difficulty || 'pro'];
  const speed = PLAYER_SPEED * (player.team === 'away' ? diff.aiSpeed : 1);

  if (player.role === 'goalkeeper') {
    updateGoalkeeper(player, match, dt);
    return null;
  }

  const hasBall = ball.owner === player;
  const teamHasBall = ball.owner && ball.owner.team === player.team;

  if (hasBall) {
    // Dribble toward the goal, veering away from the nearest opponent.
    const nearestFoe = nearestOpponent(player, players);
    let angle = Math.atan2(goalY - player.y, goalX - player.x);
    if (nearestFoe && distance(player, nearestFoe) < 70) {
      const away = Math.atan2(player.y - nearestFoe.y, player.x - nearestFoe.x);
      angle = angle * 0.6 + away * 0.4;
    }
    player.facing = angle;
    player.x += Math.cos(angle) * speed * 0.82 * dt;
    player.y += Math.sin(angle) * speed * 0.82 * dt;

    const distToGoal = Math.hypot(goalX - player.x, goalY - player.y);
    if (distToGoal < diff.shootRange && Math.abs(player.y - goalY) < 130) {
      return 'shoot';
    }
    // Through-ball: a teammate is sprinting into space ahead — slip it through.
    const ahead = bestThroughBallTarget(player, players, goalX);
    if (ahead && nearestFoe && distance(player, nearestFoe) < 60 && Math.random() < dt * 3) {
      return 'pass';
    }
    // Pass if a defender is right on top of them and a teammate is open.
    if (nearestFoe && distance(player, nearestFoe) < 42 && Math.random() < dt * 2.2) {
      return 'pass';
    }
    return null;
  }

  if (teamHasBall) {
    // Off the ball: move into space ahead of the ball carrier.
    const carrier = ball.owner;
    const spot = formationSpot(player, ball, players);
    const aheadX = clamp(spot.x + (goalX > PITCH.x + PITCH.width / 2 ? 60 : -60), PITCH.x + 20, PITCH.x + PITCH.width - 20);
    const target = { x: (spot.x + aheadX) / 2, y: spot.y };
    if (carrier && distance(player, carrier) < 60) {
      // Do not crowd the carrier: spread away from them.
      const away = Math.atan2(player.y - carrier.y, player.x - carrier.x);
      target.x = player.x + Math.cos(away) * 40;
      target.y = player.y + Math.sin(away) * 40;
    }
    moveToward(player, target, speed * 0.62, dt);
    return null;
  }

  // The other team has the ball: the closest player presses, the rest fall back.
  // On Legend a second player presses too, cutting off the passing lane.
  const chaser = nearestTeammateToBall(myTeam, ball);
  const second = diff.pressSecond ? secondNearestTeammateToBall(myTeam, ball, chaser) : null;
  if (chaser === player || second === player) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    const intercept = {
      x: ball.x + ball.vx * clamp(distance(player, ball) / 400, 0, 0.5),
      y: ball.y + ball.vy * clamp(distance(player, ball) / 400, 0, 0.5),
    };
    moveToward(player, ballSpeed > 120 ? intercept : ball, speed * 0.98, dt);
  } else {
    const spot = formationSpot(player, ball, players);
    const ownGoal = defendGoalX(player.team);
    const between = {
      x: (spot.x + ownGoal) / 2 + (ball.x - (PITCH.x + PITCH.width / 2)) * 0.12,
      y: (spot.y + (PITCH.y + PITCH.height / 2)) / 2,
    };
    moveToward(player, between, speed * 0.6, dt);
  }
  return null;
}

/** A teammate ahead of the carrier, in space, running toward the goal. */
function bestThroughBallTarget(player, players, goalX) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== player.team || mate === player || mate.role === 'goalkeeper') continue;
    const ahead = goalX > PITCH.x + PITCH.width / 2 ? mate.x > player.x + 60 : mate.x < player.x - 60;
    if (!ahead) continue;
    const openness = nearestOpponentDistance(mate, players);
    const score = openness - Math.hypot(mate.x - goalX, mate.y - (PITCH.y + PITCH.height / 2)) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return bestScore > 40 ? best : null;
}

function secondNearestTeammateToBall(team, ball, nearest) {
  let best = null;
  let bestDist = Infinity;
  for (const p of team) {
    if (p.role === 'goalkeeper' || p === nearest) continue;
    const d = distance(p, ball);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

/** Goalkeepers shuffle along their line tracking the ball and rush out at shots. */
export function updateGoalkeeper(player, match, dt) {
  const { ball } = match;
  const diff = DIFFICULTIES[match.difficulty || 'pro'];
  // The red keeper's reactions scale with difficulty; the blue keeper is steady.
  const gkSpeed = PLAYER_SPEED * (player.team === 'away' ? diff.gk : 1);
  const lineX = defendGoalX(player.team) + (player.team === 'home' ? 26 : -26);
  const centreY = PITCH.y + PITCH.height / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballComingAtMe =
    ball.z < 30 &&
    ballSpeed > 260 &&
    ((player.team === 'home' && ball.vx < 0 && ball.x < PITCH.x + 320) ||
      (player.team === 'away' && ball.vx > 0 && ball.x > PITCH.x + PITCH.width - 320));

  if (ballComingAtMe) {
    // Dive: sprint at the ball's line to cut the shot off.
    const target = { x: clamp(ball.x, PITCH.x + 10, PITCH.x + PITCH.width - 10), y: ball.y };
    moveToward(player, target, gkSpeed * 1.5, dt);
    return;
  }

  // Otherwise hold the line, shading toward the ball's angle.
  const shade = clamp((ball.y - centreY) * 0.35, -PITCH.goalHalfWidth + 10, PITCH.goalHalfWidth - 10);
  const target = { x: lineX, y: centreY + shade };
  moveToward(player, target, gkSpeed * 0.85, dt);
}

/** The teammate of `player` most open in the direction `angle` (for a pass). */
export function bestPassTarget(player, players, angle) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== player.team || mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) continue;
    const dir = Math.atan2(dy, dx);
    let diff = Math.abs(dir - angle);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    const openness = nearestOpponentDistance(mate, players);
    const score = -diff * 120 - dist * 0.15 + openness * 0.6;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function nearestOpponent(player, players) {
  let best = null;
  let bestDist = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    const d = distance(player, p);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function nearestOpponentDistance(player, players) {
  const foe = nearestOpponent(player, players);
  return foe ? distance(player, foe) : 999;
}

function nearestTeammateToBall(team, ball) {
  let best = null;
  let bestDist = Infinity;
  for (const p of team) {
    if (p.role === 'goalkeeper') continue;
    const d = distance(p, ball);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
