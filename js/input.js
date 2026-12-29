// Keyboard, mouse and touch input. Edge actions are queued and consumed once per frame.

const MOVE_LEFT = ['KeyA', 'ArrowLeft'];
const MOVE_RIGHT = ['KeyD', 'ArrowRight'];
const MOVE_UP = ['KeyW', 'ArrowUp'];
const MOVE_DOWN = ['KeyS', 'ArrowDown'];

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.joy = { x: 0, y: 0, active: false };
    this.mouse = { x: 0, y: 0, down: false, movedAt: -1e9 };
    this.touchAim = { x: 0, y: 0, active: false };
    this.actions = new Set();
    this.attackHeld = false;
    this.touchMode = false;
    this.onFirstGesture = null;
    this._gestureFired = false;

    this._bind();
  }

  _gesture() {
    if (this._gestureFired) return;
    this._gestureFired = true;
    if (this.onFirstGesture) this.onFirstGesture();
  }

  press(name) {
    this.actions.add(name);
    this._gesture();
  }

  take(name) {
    if (this.actions.has(name)) {
      this.actions.delete(name);
      return true;
    }
    return false;
  }

  /** Clear one-shot actions at the end of a frame. */
  endFrame() {
    this.actions.clear();
  }

  releaseAll() {
    this.keys.clear();
    this.mouse.down = false;
    this.attackHeld = false;
    this.joy.x = this.joy.y = 0;
    this.joy.active = false;
    this.touchAim.x = this.touchAim.y = 0;
    this.touchAim.active = false;
    this.actions.clear();
  }

  _bind() {
    const keySet = (codes, state) => {
      for (const c of codes) {
        if (state) this.keys.add(c);
        else this.keys.delete(c);
      }
    };

    window.addEventListener('keydown', (e) => {
      const c = e.code;
      const gameplayKey = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c);
      if (gameplayKey && !e.target?.closest?.('button')) e.preventDefault();
      this._gesture();
      if (e.repeat) return;
      if (MOVE_LEFT.includes(c) || MOVE_RIGHT.includes(c) || MOVE_UP.includes(c) || MOVE_DOWN.includes(c)) {
        this.keys.add(c);
      }
      switch (c) {
        case 'KeyJ': case 'KeyK': this.press('attack'); break;
        case 'Space': case 'ShiftLeft': case 'ShiftRight': case 'KeyL': this.press('dash'); break;
        case 'KeyQ': this.press('fury'); break;
        case 'KeyE': case 'KeyF': this.press('interact'); break;
        case 'Escape': case 'KeyP': this.press('pause'); break;
        case 'KeyM': this.press('mute'); break;
        default: break;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });

    const updateMouse = (e) => {
      const r = this.canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.movedAt = performance.now();
      if (e.movementX || e.movementY) this.touchMode = false;
    };
    window.addEventListener('mousemove', updateMouse, { passive: true });
    window.addEventListener('mousedown', (e) => {
      if (e.target.closest && e.target.closest('button')) return;
      updateMouse(e);
      this._gesture();
      if (e.button === 0) {
        this.mouse.down = true;
        this.touchMode = false;
        this.press('attack');
      } else if (e.button === 2) {
        this.press('dash');
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0 && !this._touchAtkHeld) this.mouse.down = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch on the playfield (outside the buttons) uses a floating aim stick.
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') {
        this.touchMode = true;
        this._gesture();
        if (this._aimPointer === undefined) {
          this._aimPointer = e.pointerId;
          this._aimStart = { x: e.clientX, y: e.clientY };
          this.touchAim.active = true;
          this.touchAim.x = this.touchAim.y = 0;
          try { this.canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
        }
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && e.pointerId === this._aimPointer) {
        const dx = e.clientX - this._aimStart.x;
        const dy = e.clientY - this._aimStart.y;
        const len = Math.hypot(dx, dy);
        if (len > 10) {
          const m = Math.min(1, len / 52);
          this.touchAim.x = (dx / len) * m;
          this.touchAim.y = (dy / len) * m;
        }
      }
    });
    const endAim = (e) => {
      if (e.pointerId === this._aimPointer) {
        this._aimPointer = undefined;
        this.touchAim.active = false;
        this.touchAim.x = this.touchAim.y = 0;
      }
    };
    this.canvas.addEventListener('pointerup', endAim);
    this.canvas.addEventListener('pointercancel', endAim);
  }

  /** Called by the on-screen touch controls. */
  setAttackHeld(down) {
    this.attackHeld = down;
    this._touchAtkHeld = down;
    if (!down) this.mouse.down = false;
  }
}

/** Reads movement intent from keys + virtual joystick. Returns normalized [-1..1]. */
export function movementVector(input) {
  const k = input.keys;
  let x = 0, y = 0;
  if (MOVE_LEFT.some((c) => k.has(c))) x -= 1;
  if (MOVE_RIGHT.some((c) => k.has(c))) x += 1;
  if (MOVE_UP.some((c) => k.has(c))) y -= 1;
  if (MOVE_DOWN.some((c) => k.has(c))) y += 1;
  if (input.joy.active) {
    x += input.joy.x;
    y += input.joy.y;
  }
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y, len: Math.min(1, len) };
}
