// render.js — everything the player sees, drawn on one canvas: the stadium bowl
// and its crowd, the striped pitch with its markings, the goals and nets, the
// players and the ball with their shadows, and the scoreboard, clock and screens.

import {
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLOURS,
  MATCH_SECONDS,
  PITCH,
  PLAYER_RADIUS,
  STADIUM,
  TEAMS,
} from './config.js';
import { PHASES, clockText, matchMinute } from './match.js';

/** Deterministic crowd: the same faces in the same seats every frame. */
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLOURS = ['#f87171', '#fbbf24', '#60a5fa', '#34d399', '#f472b6', '#e2e8f0', '#a78bfa', '#fb923c'];
const crowdDots = (() => {
  const rand = mulberry32(20261207);
  const dots = [];
  // Stands ring the pitch: top, bottom, left and right banks.
  const banks = [
    { x: 8, y: 8, w: CANVAS_WIDTH - 16, h: 66 },
    { x: 8, y: CANVAS_HEIGHT - 74, w: CANVAS_WIDTH - 16, h: 66 },
    { x: 8, y: 86, w: 104, h: CANVAS_HEIGHT - 172 },
    { x: CANVAS_WIDTH - 112, y: 86, w: 104, h: CANVAS_HEIGHT - 172 },
  ];
  for (const bank of banks) {
    for (let row = 0; row < STADIUM.crowdRows; row++) {
      const cols = Math.floor(bank.w / 13);
      for (let col = 0; col < cols; col++) {
        dots.push({
          x: bank.x + 7 + col * 13 + rand() * 4,
          y: bank.y + 8 + row * 12 + rand() * 4,
          colour: CROWD_COLOURS[Math.floor(rand() * CROWD_COLOURS.length)],
          r: 2.4 + rand() * 1.6,
          excite: rand(), // how hard this fan jumps when a goal goes in
        });
      }
    }
  }
  return dots;
})();

export function drawMatch(ctx, match, time) {
  drawStadium(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match, time);
  drawBall(ctx, match.ball);
  drawHud(ctx, match);
  if (match.phase === PHASES.MENU) drawMenu(ctx, match, time);
  else if (match.phase === PHASES.FULL_TIME) drawFullTime(ctx, match, time);
  else if (match.banner && match.phase !== PHASES.GOAL) drawBanner(ctx, match);
  else if (match.phase === PHASES.GOAL) drawGoalBanner(ctx, match, time);
}

/** The arena: dark bowl, four banks of crowd, floodlight glow, ad boards. */
function drawStadium(ctx, match, time) {
  ctx.fillStyle = '#0b1220';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Floodlight glow from the four corners.
  const glow = ctx.createRadialGradient(60, 30, 10, 60, 30, 420);
  glow.addColorStop(0, 'rgba(254,249,195,0.20)');
  glow.addColorStop(1, 'rgba(254,249,195,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const glow2 = ctx.createRadialGradient(CANVAS_WIDTH - 60, 30, 10, CANVAS_WIDTH - 60, 30, 420);
  glow2.addColorStop(0, 'rgba(254,249,195,0.20)');
  glow2.addColorStop(1, 'rgba(254,249,195,0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Stand banks.
  ctx.fillStyle = COLOURS.standBase;
  ctx.fillRect(8, 8, CANVAS_WIDTH - 16, 66);
  ctx.fillRect(8, CANVAS_HEIGHT - 74, CANVAS_WIDTH - 16, 66);
  ctx.fillRect(8, 86, 104, CANVAS_HEIGHT - 172);
  ctx.fillRect(CANVAS_WIDTH - 112, 86, 104, CANVAS_HEIGHT - 172);

  // The crowd: dots that jump when a goal goes in.
  const excitement = match.phase === PHASES.GOAL ? 1 : match.goalFlash > 0 ? match.goalFlash : 0;
  for (const dot of crowdDots) {
    const jump = excitement > 0 && dot.excite > 0.45 ? Math.abs(Math.sin(time * 9 + dot.x * 0.05)) * 7 * excitement : 0;
    ctx.fillStyle = dot.colour;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, dot.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ad boards around the pitch with the game's own slogans.
  ctx.save();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const boards = STADIUM.adBoards;
  const boardWidth = (PITCH.width + 40) / boards.length;
  for (let i = 0; i < boards.length; i++) {
    const x = PITCH.x - 20 + i * boardWidth;
    ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#fbbf24';
    ctx.fillRect(x + 2, PITCH.y - 16, boardWidth - 4, 13);
    ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#7c2d12';
    ctx.fillText(boards[i], x + boardWidth / 2, PITCH.y - 9);
    ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#f8fafc';
    ctx.fillRect(x + 2, PITCH.y + PITCH.height + 3, boardWidth - 4, 13);
    ctx.fillStyle = i % 2 === 0 ? '#7c2d12' : '#0f172a';
    ctx.fillText(boards[i], x + boardWidth / 2, PITCH.y + PITCH.height + 10);
  }
  ctx.restore();
}

/** Striped grass and every line the Laws ask for: boxes, spots, arcs, circle. */
function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  const stripeWidth = width / PITCH.stripeCount;
  for (let i = 0; i < PITCH.stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLOURS.grassLight : COLOURS.grassDark;
    ctx.fillRect(x + i * stripeWidth, y, stripeWidth + 1, height);
  }
  // Subtle mowing texture: faint diagonal sheen.
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(x + i * 130, y, 46, height);
  }

  ctx.strokeStyle = COLOURS.line;
  ctx.fillStyle = COLOURS.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);

  const cy = y + height / 2;
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, cy, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, six-yard boxes, spots and arcs, both ends.
  for (const side of [0, 1]) {
    const edge = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(edge, edge + dir * 148), cy - 158, 148, 316);
    ctx.strokeRect(Math.min(edge, edge + dir * 58), cy - 92, 58, 184);
    ctx.beginPath();
    ctx.arc(edge + dir * 104, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(edge + dir * 148, cy, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }

  // Corner arcs (quarter circles, opening onto the pitch).
  const corners = [
    [x, y, 0, Math.PI / 2],
    [x + width, y, Math.PI / 2, Math.PI],
    [x, y + height, -Math.PI / 2, 0],
    [x + width, y + height, Math.PI, Math.PI * 1.5],
  ];
  for (const [cx, cy2, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(cx, cy2, 14, a0, a1);
    ctx.stroke();
  }
}

/** The two goals: white posts, crossbar and a net that sags back into the box. */
function drawGoals(ctx) {
  const { x, y, width, height, goalDepth, goalHalfWidth } = PITCH;
  const cy = y + height / 2;
  for (const side of [0, 1]) {
    const edge = side === 0 ? x : x + width;
    const dir = side === 0 ? -1 : 1;
    // Net: a mesh of faint lines fading into the goal mouth.
    ctx.save();
    ctx.strokeStyle = COLOURS.net;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 6; i++) {
      const gy = cy - goalHalfWidth + (i * goalHalfWidth * 2) / 6;
      ctx.beginPath();
      ctx.moveTo(edge, gy);
      ctx.lineTo(edge + dir * goalDepth, gy - 6 + (i * 12) / 6);
      ctx.stroke();
    }
    for (let i = 0; i <= 4; i++) {
      const gx = edge + dir * (i * goalDepth) / 4;
      ctx.beginPath();
      ctx.moveTo(gx, cy - goalHalfWidth);
      ctx.lineTo(gx, cy + goalHalfWidth);
      ctx.stroke();
    }
    ctx.restore();
    // Posts and crossbar, bright white with a soft shadow.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(edge - 3, cy - goalHalfWidth - 3, 6, goalHalfWidth * 2 + 6);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(edge + (dir > 0 ? 2 : -8), cy - goalHalfWidth - 3, 6, goalHalfWidth * 2 + 6);
  }
}

function drawPlayers(ctx, match, time) {
  // Furthest down the pitch first, so nearer players overlap correctly.
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const player of sorted) drawPlayer(ctx, match, player, time);
}

function drawPlayer(ctx, match, player, time) {
  const team = TEAMS[player.team];
  const celebrating = player.celebrate > 0;
  const bounce = celebrating ? Math.abs(Math.sin(time * 10 + player.index)) * 6 : 0;
  const px = player.x;
  const py = player.y - bounce;

  // Shadow on the grass.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Controlled-player ring and aim arrow.
  if (match.controlled === player && match.phase !== PHASES.MENU && match.phase !== PHASES.FULL_TIME) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, PLAYER_RADIUS + 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(px, py - PLAYER_RADIUS - 16);
    ctx.lineTo(px - 6, py - PLAYER_RADIUS - 7);
    ctx.lineTo(px + 6, py - PLAYER_RADIUS - 7);
    ctx.closePath();
    ctx.fill();
  }

  // Body: shirt circle, shorts band, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(px, py, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(px - PLAYER_RADIUS + 2, py + 2, PLAYER_RADIUS * 2 - 4, 6);
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(px + Math.cos(player.facing) * 3, py - 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(px + Math.cos(player.facing) * 3, py - 6, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();

  // Arms: up in celebration, otherwise small running ticks.
  ctx.strokeStyle = team.shirtDark;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  if (celebrating) {
    ctx.beginPath();
    ctx.moveTo(px - 10, py - 2);
    ctx.lineTo(px - 18, py - 18);
    ctx.moveTo(px + 10, py - 2);
    ctx.lineTo(px + 18, py - 18);
    ctx.stroke();
  } else {
    const swing = Math.sin(time * 8 + player.index * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(px - 11, py);
    ctx.lineTo(px - 15, py + 4 + swing);
    ctx.moveTo(px + 11, py);
    ctx.lineTo(px + 15, py + 4 - swing);
    ctx.stroke();
  }

  // Shirt number, readable at a glance.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), px, py + 1);

  // Goalkeepers wear a bright yellow jersey so they read instantly.
  if (player.role === 'goalkeeper') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(px, py, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('1', px, py + 1);
  }

  // Stamina bar under the controlled player.
  if (match.controlled === player && match.phase === PHASES.PLAY) {
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px - w / 2, py + PLAYER_RADIUS + 8, w, 5);
    ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(px - w / 2, py + PLAYER_RADIUS + 8, (w * player.stamina) / 100, 5);
  }
}

/** The ball: a white sphere with black patches, a shadow, and height when lofted. */
function drawBall(ctx, ball) {
  const lift = ball.z * 0.55;
  const scale = 1 + ball.z / 260;
  // Shadow stays on the grass and shrinks as the ball rises.
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.3 - ball.z / 500)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 8, 9 * (1 - ball.z / 500), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const bx = ball.x;
  const by = ball.y - lift;
  const r = BALL_RADIUS * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Patches rotate with the spin so the ball reads at speed.
  ctx.fillStyle = '#111827';
  const patches = 5;
  for (let i = 0; i < patches; i++) {
    const a = ball.spin + (i * Math.PI * 2) / patches;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(bx, by, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/** The scoreboard: teams, score, clock and match minute, top centre. */
function drawHud(ctx, match) {
  const w = 430;
  const h = 52;
  const x = (CANVAS_WIDTH - w) / 2;
  const y = 14;
  ctx.fillStyle = COLOURS.hudBackground;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.home.short, x + 118, y + h / 2);
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.away.short, x + w - 118, y + h / 2);
  // Shirt-colour chips beside the abbreviations.
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.beginPath();
  ctx.arc(x + 132, y + h / 2, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.beginPath();
  ctx.arc(x + w - 132, y + h / 2, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${match.score.home}  -  ${match.score.away}`, x + w / 2, y + h / 2 - 2);

  // Clock chip on the right of the board.
  ctx.fillStyle = COLOURS.hudAccent;
  roundRect(ctx, x + w + 10, y, 74, h, 10);
  ctx.fill();
  ctx.fillStyle = '#451a03';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(clockText(match), x + w + 47, y + h / 2 - 1);

  // Match progress bar under the board.
  const progress = Math.min(1, match.clock / MATCH_SECONDS);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y + h + 5, w, 4);
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.fillRect(x, y + h + 5, w * progress, 4);

  // Controls hint and event log on a dark strip, bottom of the screen.
  ctx.fillStyle = 'rgba(6,10,24,0.78)';
  ctx.fillRect(0, CANVAS_HEIGHT - 26, CANVAS_WIDTH, 26);
  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('WASD / Arrows — move    Shift — sprint    Click / Space — shoot    X / Right-click — pass    M — mute', 16, CANVAS_HEIGHT - 9);
  ctx.textAlign = 'right';
  const recent = match.events[match.events.length - 1];
  if (recent) ctx.fillText(recent, CANVAS_WIDTH - 16, CANVAS_HEIGHT - 9);
}

function drawBanner(ctx, match) {
  const banner = match.banner;
  if (!banner) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,15,30,0.82)';
  roundRect(ctx, CANVAS_WIDTH / 2 - 260, 150, 520, 74, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(banner.text, CANVAS_WIDTH / 2, 178);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(banner.sub, CANVAS_WIDTH / 2, 206);
  ctx.restore();
}

function drawGoalBanner(ctx, match, time) {
  const scale = 1 + Math.sin(Math.min(match.phaseTime * 4, Math.PI)) * 0.08;
  ctx.save();
  ctx.translate(CANVAS_WIDTH / 2, 190);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(10,15,30,0.85)';
  roundRect(ctx, -280, -48, 560, 116, 14);
  ctx.fill();
  ctx.strokeStyle = COLOURS.hudAccent;
  ctx.lineWidth = 3;
  roundRect(ctx, -280, -48, 560, 116, 14);
  ctx.stroke();
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, -6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[match.lastGoalTeam].name}  ${match.score.home} : ${match.score.away}`, 0, 34);
  ctx.restore();
  // Confetti over the pitch.
  for (let i = 0; i < 60; i++) {
    const px = (i * 97 + match.phaseTime * 120) % CANVAS_WIDTH;
    const py = (i * 53 + match.phaseTime * 260) % CANVAS_HEIGHT;
    ctx.fillStyle = CROWD_COLOURS[i % CROWD_COLOURS.length];
    ctx.fillRect(px, py, 6, 9);
  }
}

/** Title screen: the game's name, the fixture, the controls, kick-off prompt. */
function drawMenu(ctx, match, time) {
  ctx.fillStyle = 'rgba(6,10,24,0.62)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('STADIUM KINGS', CANVAS_WIDTH / 2, 210);
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('★  5-A-SIDE SOCCER AT KINGS PARK ARENA  ★', CANVAS_WIDTH / 2, 248);

  // Fixture card.
  ctx.fillStyle = 'rgba(10,15,30,0.88)';
  roundRect(ctx, CANVAS_WIDTH / 2 - 300, 290, 600, 110, 14);
  ctx.fill();
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.home.name, CANVAS_WIDTH / 2 - 30, 330);
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.away.name, CANVAS_WIDTH / 2 + 30, 330);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.fillText('VS', CANVAS_WIDTH / 2, 330);
  ctx.fillStyle = '#60a5fa';
  ctx.beginPath();
  ctx.arc(CANVAS_WIDTH / 2 - 268, 330, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f87171';
  ctx.beginPath();
  ctx.arc(CANVAS_WIDTH / 2 + 268, 330, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('You play in blue. Control switches to the blue player nearest the ball.', CANVAS_WIDTH / 2, 372);

  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WASD / Arrows to move  •  Shift to sprint  •  Aim with the mouse', CANVAS_WIDTH / 2, 440);
  ctx.fillText('Left click or Space to shoot  •  X or right click to pass', CANVAS_WIDTH / 2, 466);

  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(251,191,36,${pulse})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', CANVAS_WIDTH / 2, 540);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('One 90-minute match in two real minutes — first to the final whistle wins.', CANVAS_WIDTH / 2, 580);
}

/** Full-time screen: final score, result, match stats and restart prompt. */
function drawFullTime(ctx, match, time) {
  ctx.fillStyle = 'rgba(6,10,24,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLOURS.hudAccent;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 180);
  const { home, away } = match.score;
  const result =
    home > away ? 'Azure FC win!' : home < away ? 'Crimson Rovers win!' : 'It ends all square!';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(result, CANVAS_WIDTH / 2, 226);

  // Final score card.
  ctx.fillStyle = 'rgba(10,15,30,0.9)';
  roundRect(ctx, CANVAS_WIDTH / 2 - 260, 260, 520, 120, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.home.short, CANVAS_WIDTH / 2 - 90, 322);
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.away.short, CANVAS_WIDTH / 2 + 90, 322);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${home}  -  ${away}`, CANVAS_WIDTH / 2, 322);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`${TEAMS.home.name}  vs  ${TEAMS.away.name}  •  Kings Park Arena`, CANVAS_WIDTH / 2, 358);

  // Match stats.
  ctx.fillStyle = '#ffffff';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Shots   ${match.stats.homeShots}  :  ${match.stats.awayShots}`, CANVAS_WIDTH / 2, 424);
  ctx.fillText(`Passes   ${match.stats.homePasses}  :  ${match.stats.awayPasses}`, CANVAS_WIDTH / 2, 452);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText(`Final whistle at ${matchMinute(match)} minutes — a full 90-minute match in two real minutes.`, CANVAS_WIDTH / 2, 492);

  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(251,191,36,${pulse})`;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', CANVAS_WIDTH / 2, 560);
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
