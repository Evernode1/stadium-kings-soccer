// main.js — the entry point: canvas, game loop, screen wiring and the debug
// handle the play-tests use (window.__match). No build step, no network: the
// page loads this module and the game runs.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { PHASES, createMatch, startMatch, updateMatch } from './match.js';
import { drawMatch } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const match = createMatch();
const input = new Input(canvas);
const sound = new SoundEngine();

// A scripted screenshot setup (?shot=start|play|goal|end) wins over free play.
const params = new URLSearchParams(window.location.search);
const scripted = applyShot(match, params, sound);

/** Announce state changes for screen readers. */
function announce(text) {
  if (status) status.textContent = text;
}

function onFirstGesture() {
  sound.unlock();
  window.removeEventListener('pointerdown', onFirstGesture);
  window.removeEventListener('keydown', onFirstGesture);
}
window.addEventListener('pointerdown', onFirstGesture);
window.addEventListener('keydown', onFirstGesture);

function handleScreens() {
  if (input.wasPressed('m')) {
    const muted = sound.toggleMute();
    announce(muted ? 'Sound muted' : 'Sound on');
  }
  if (match.phase === PHASES.MENU) {
    // Difficulty: 1 Amateur, 2 Pro, 3 Legend. Time of day: T cycles Day/Dusk/Night.
    if (input.wasPressed('1')) match.difficulty = 'amateur';
    if (input.wasPressed('2')) match.difficulty = 'pro';
    if (input.wasPressed('3')) match.difficulty = 'legend';
    if (input.wasPressed('t')) {
      const order = ['day', 'dusk', 'night'];
      match.timeOfDay = order[(order.indexOf(match.timeOfDay) + 1) % order.length];
    }
    if (input.wasPressed('enter') || input.clicked) {
      sound.unlock();
      sound.click();
      startMatch(match, sound, match.difficulty);
      announce('Kick off! Azure FC versus Crimson Rovers.');
    }
    return;
  }
  if (match.phase === PHASES.FULL_TIME) {
    if (input.wasPressed('r') || input.clicked) {
      sound.unlock();
      sound.click();
      startMatch(match, sound, match.difficulty);
      announce('Kick off! Azure FC versus Crimson Rovers.');
    }
  }
}

let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  handleScreens();
  updateMatch(match, input, sound, dt);
  drawMatch(ctx, match, elapsed);
  input.consume();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Play-test handle: the automated tests drive the match through this object.
window.__match = {
  match,
  start: () => startMatch(match, sound),
  phases: PHASES,
  scripted,
};
