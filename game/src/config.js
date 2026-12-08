// config.js — every number that shapes "Stadium Kings", the 5-a-side soccer game.
// One place for pitch size, teams, timings and colours, so tuning never touches logic.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch sits inside the stadium bowl; the stands ring it on all four sides.
export const PITCH = {
  x: 130,
  y: 96,
  width: 1020,
  height: 528,
  goalDepth: 34,
  goalHalfWidth: 62,
  stripeCount: 12,
};

// A real match is 90 in-game minutes; here it is MATCH_SECONDS of real play.
export const MATCH_SECONDS = 120;
export const IN_GAME_MINUTES = 90;

export const PLAYER_RADIUS = 13;
export const BALL_RADIUS = 8;
export const PLAYER_SPEED = 235;
export const SPRINT_MULTIPLIER = 1.45;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN_PER_SEC = 34;
export const STAMINA_REGEN_PER_SEC = 16;

export const TEAMS = {
  home: {
    id: 'home',
    name: 'Azure FC',
    short: 'AZR',
    shirt: '#2563eb',
    shirtDark: '#1d4ed8',
    shorts: '#ffffff',
    socks: '#2563eb',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'],
    attackDirection: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'Crimson Rovers',
    short: 'CRV',
    shirt: '#dc2626',
    shirtDark: '#b91c1c',
    shorts: '#1f2937',
    socks: '#dc2626',
    skinTones: ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'],
    attackDirection: -1, // attacks the left-hand goal
  },
};

// 5-a-side: one goalkeeper and four outfield players per side.
// Formation spots are fractions of the pitch, from each team's own goal.
export const FORMATIONS = {
  home: [
    { role: 'goalkeeper', x: 0.045, y: 0.5, number: 1 },
    { role: 'defender', x: 0.28, y: 0.22, number: 2 },
    { role: 'defender', x: 0.28, y: 0.78, number: 3 },
    { role: 'midfielder', x: 0.52, y: 0.38, number: 7 },
    { role: 'forward', x: 0.62, y: 0.62, number: 9 },
  ],
  away: [
    { role: 'goalkeeper', x: 0.955, y: 0.5, number: 1 },
    { role: 'defender', x: 0.72, y: 0.22, number: 2 },
    { role: 'defender', x: 0.72, y: 0.78, number: 3 },
    { role: 'midfielder', x: 0.48, y: 0.38, number: 7 },
    { role: 'forward', x: 0.38, y: 0.62, number: 9 },
  ],
};

export const DIFFICULTIES = {
  amateur: { label: 'AMATEUR', aiSpeed: 0.82, shootRange: 200, aimErr: 95, gk: 0.82, pressSecond: false },
  pro: { label: 'PRO', aiSpeed: 1.0, shootRange: 240, aimErr: 55, gk: 1.0, pressSecond: false },
  legend: { label: 'LEGEND', aiSpeed: 1.14, shootRange: 285, aimErr: 34, gk: 1.18, pressSecond: true },
};
export const DIFFICULTY_ORDER = ['amateur', 'pro', 'legend'];

export const TIMES_OF_DAY = {
  day: { label: 'DAY', sky: '#0b1220', glow: 0.1, grassLight: '#46b858', grassDark: '#3da84e' },
  dusk: { label: 'DUSK', sky: '#17112b', glow: 0.26, grassLight: '#3fae4e', grassDark: '#379e45' },
  night: { label: 'NIGHT', sky: '#050914', glow: 0.34, grassLight: '#379a46', grassDark: '#2f8a3d' },
};
export const TIME_ORDER = ['day', 'dusk', 'night'];

// Shirt names, so the controlled player and the scorers read as people.
export const PLAYER_NAMES = {
  home: ['A. Khan', 'B. Ali', 'C. Raza', 'D. Omar', 'E. Shah'],
  away: ['F. Cole', 'G. Marsh', 'H. Doyle', 'I. Frost', 'J. Hale'],
};

export const SHOOTOUT_KICKS = 5;

export const STADIUM = {
  name: 'Kings Park Arena',
  crowdRows: 5,
  adBoards: [
    'STADIUM KINGS',
    'AZURE FC',
    'CRIMSON ROVERS',
    'KINGS PARK ARENA',
    'PLAY BEAUTIFUL',
    'MAKE.FUN CUP',
  ],
};

export const COLOURS = {
  grassLight: '#3fae4e',
  grassDark: '#379e45',
  line: 'rgba(255,255,255,0.92)',
  standBase: '#1e293b',
  standRowA: '#334155',
  standRowB: '#475569',
  floodlight: '#fef9c3',
  net: 'rgba(255,255,255,0.85)',
  hudBackground: 'rgba(10,15,30,0.88)',
  hudAccent: '#fbbf24',
  ball: '#ffffff',
};
