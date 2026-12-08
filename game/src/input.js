// input.js — keyboard and mouse state for the match.
// WASD or arrow keys move, Shift sprints, Space or left click shoots toward the
// mouse, X or right click passes toward the mouse, Enter starts, M mutes, R restarts.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this.clicked = false; // a fresh left click this frame
    this.rightClicked = false; // a fresh right click this frame
    this.pressed = new Set(); // keys pressed since the last frame was consumed
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.key.toLowerCase());
      this.keys.add(event.key.toLowerCase());
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = (event.clientX - rect.left) * (canvas.width / rect.width);
      this.mouse.y = (event.clientY - rect.top) * (canvas.height / rect.height);
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (event.button === 0) this.clicked = true;
      if (event.button === 2) this.rightClicked = true;
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** True while any of the given keys is held down. */
  held(...keys) {
    return keys.some((key) => this.keys.has(key));
  }

  /** True once for a key pressed since the last consume. */
  wasPressed(...keys) {
    return keys.some((key) => this.pressed.has(key));
  }

  /** Movement vector from WASD / arrow keys, normalised to length 1. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('a', 'arrowleft')) x -= 1;
    if (this.held('d', 'arrowright')) x += 1;
    if (this.held('w', 'arrowup')) y -= 1;
    if (this.held('s', 'arrowdown')) y += 1;
    const length = Math.hypot(x, y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: x / length, y: y / length };
  }

  get sprinting() {
    return this.held('shift');
  }

  /** Clear the one-shot presses after each frame has read them. */
  consume() {
    this.pressed.clear();
    this.clicked = false;
    this.rightClicked = false;
  }
}
