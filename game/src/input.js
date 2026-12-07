// Senja Strikers — keyboard and mouse: held keys, pressed edges, clicks
// translated into pitch coordinates, and the shoot-charge the player holds.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys hit since the last tick was consumed
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.shootCharge = 0;
    this.shootHeld = false;
    this.shootReleased = false;

    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      this.pressed.add(event.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) {
        event.preventDefault();
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.clickX = ((event.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.clickY = ((event.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.clicked = true;
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.shootHeld = false;
      this.shootCharge = 0;
    });
  }

  /** True while any of the given codes is held down. */
  held(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  /** True once for a key pressed since the last consume. */
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  /** The movement vector from WASD or the arrow keys, normalised. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.held('KeyA', 'ArrowLeft')) x -= 1;
    if (this.held('KeyD', 'ArrowRight')) x += 1;
    if (this.held('KeyW', 'ArrowUp')) y -= 1;
    if (this.held('KeyS', 'ArrowDown')) y += 1;
    if (x === 0 && y === 0) return null;
    const len = Math.sqrt(x * x + y * y);
    return { x: x / len, y: y / len };
  }

  /** True while the player asks to sprint. */
  sprinting() {
    return this.held('KeyE');
  }

  /** Advance the shoot charge; returns 'release' on the tick the key lifts. */
  updateShoot() {
    const holding = this.held('ShiftLeft', 'ShiftRight', 'KeyJ');
    if (holding && !this.shootHeld) {
      this.shootHeld = true;
      this.shootCharge = 0;
    } else if (holding && this.shootHeld) {
      this.shootCharge = Math.min(1, this.shootCharge + 1 / 30);
    } else if (!holding && this.shootHeld) {
      this.shootHeld = false;
      this.shootReleased = true;
      return 'release';
    }
    return null;
  }

  /** Take and clear a pending mouse click, in canvas coordinates. */
  takeClick() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.clickX, y: this.mouse.clickY };
  }

  /** Clear edge-triggered state at the end of a tick. */
  endTick() {
    this.pressed.clear();
    this.shootReleased = false;
  }
}
