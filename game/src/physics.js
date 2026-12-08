// physics.js — the ball and the bodies on the pitch.
// Ball friction, wall and goal-line bounces, player-ball contact, lofted shots that
// rise and fall with a shadow, and goal detection. No engine, just the maths.

import { BALL_RADIUS, PITCH, PLAYER_RADIUS } from './config.js';

export const BALL_FRICTION = 0.62; // per-second velocity decay while rolling
export const BALL_MAX_SPEED = 900;
export const SHOT_SPEED = 780;
export const PASS_SPEED = 520;
export const DRIBBLE_KICK_SPEED = 260;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Create the ball at the centre spot, at rest on the ground. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0,
    vy: 0,
    z: 0, // height above the ground: lofted shots rise, then fall back
    vz: 0,
    spin: 0,
    trail: [], // recent positions, for the motion trail the renderer draws
    lastTouch: null, // 'home' | 'away' | null
    owner: null, // the player currently dribbling it, if any
  };
}

/** Remember the ball's recent path so the renderer can draw its trail. */
function pushTrail(ball) {
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.shift();
}

/** Roll the ball, apply friction and gravity for lofted shots. */
export function updateBall(ball, dt) {
  const decay = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) > 240) pushTrail(ball);

  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= 1400 * dt; // gravity
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
      ball.vx *= 0.55; // the bounce scrubs speed off
      ball.vy *= 0.55;
    }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL_MAX_SPEED) {
    ball.vx = (ball.vx / speed) * BALL_MAX_SPEED;
    ball.vy = (ball.vy / speed) * BALL_MAX_SPEED;
  }
}

/**
 * Keep the ball inside the pitch. Returns 'goal-home' when the ball crosses the
 * away goal line inside the posts (home scores), 'goal-away' for the reverse,
 * 'out-side' or 'out-end' when it leaves play elsewhere, or null while in play.
 */
export function resolveBallBounds(ball) {
  const left = PITCH.x;
  const right = PITCH.x + PITCH.width;
  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.height;
  const cy = PITCH.y + PITCH.height / 2;
  const goalTop = cy - PITCH.goalHalfWidth;
  const goalBottom = cy + PITCH.goalHalfWidth;

  if (ball.x - BALL_RADIUS <= left) {
    if (ball.y > goalTop && ball.y < goalBottom && ball.z < 26) return 'goal-away';
    ball.x = left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.45;
    return 'out-end';
  }
  if (ball.x + BALL_RADIUS >= right) {
    if (ball.y > goalTop && ball.y < goalBottom && ball.z < 26) return 'goal-home';
    ball.x = right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.45;
    return 'out-end';
  }
  if (ball.y - BALL_RADIUS <= top) {
    ball.y = top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.45;
    return 'out-side';
  }
  if (ball.y + BALL_RADIUS >= bottom) {
    ball.y = bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.45;
    return 'out-side';
  }
  return null;
}

/** Push a player out of another player's space so bodies never overlap. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (dist > 0 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * When a player runs into a loose ball, the ball sticks to their feet: they own
 * it and dribble it. A lofted ball (z above knee height) cannot be trapped.
 */
export function tryTrapBall(player, ball) {
  if (ball.owner) return false;
  if (ball.z > 18) return false;
  if (distance(player, ball) < PLAYER_RADIUS + BALL_RADIUS + 2) {
    ball.owner = player;
    ball.vx = 0;
    ball.vy = 0;
    ball.z = 0;
    ball.vz = 0;
    ball.lastTouch = player.team;
    return true;
  }
  return false;
}

/** A dribbled ball follows its owner's feet, a step ahead in their facing. */
export function carryBall(ball) {
  if (!ball.owner) return;
  const owner = ball.owner;
  ball.x = owner.x + Math.cos(owner.facing) * (PLAYER_RADIUS + 4);
  ball.y = owner.y + Math.sin(owner.facing) * (PLAYER_RADIUS + 4);
}

/** Kick the ball from a player toward an angle, with speed and optional loft. */
export function kickBall(ball, from, angle, speed, loft = 0) {
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.z = 0;
  ball.vz = loft;
  ball.lastTouch = from.team;
  ball.x = from.x + Math.cos(angle) * (PLAYER_RADIUS + BALL_RADIUS + 2);
  ball.y = from.y + Math.sin(angle) * (PLAYER_RADIUS + BALL_RADIUS + 2);
}
