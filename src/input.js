// Unified input: keyboard, gamepad, a floating touch/mouse-drag stick, and phone tilt (device orientation).
// tilt: x (right +) and y (forward +), each -1..1. cam: camera yaw rate -1..1.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.tilt = { x: 0, y: 0 };
    this.cam = 0;
    this.drag = null;
    this.onKey = null;
    this.stick = document.getElementById('stick');
    this.knob = document.getElementById('stick-knob');
    this.enabled = false;
    this.touchCam = 0; // set by the on-screen camera buttons

    // ---- phone tilt ----
    this.motion = { on: false, ok: false, beta: 0, gamma: 0, b0: null, g0: null, angle: 0, got: false };
    this.TILT_FULL = 14;   // degrees of phone tilt for full input
    this.TILT_DEAD = 1.5;  // dead zone in degrees
    // a sharp shake of the phone = hop
    this.onJolt = null;
    this._lastJolt = 0;
    this._onMotion = (e) => {
      const a = e.acceleration;
      if (!a || a.x == null) return;
      const mag = Math.hypot(a.x, a.y, a.z);
      const now = performance.now();
      if (mag > 13 && now - this._lastJolt > 600) { this._lastJolt = now; this.onJolt?.(); }
    };
    this._onOrient = (e) => {
      if (e.beta == null || e.gamma == null) return;
      const m = this.motion;
      m.beta = e.beta; m.gamma = e.gamma; m.got = true;
      const ang = screen.orientation?.angle ?? window.orientation ?? 0;
      if (ang !== m.angle) { m.angle = ang; m.b0 = null; } // rotated the phone: recalibrate
      if (m.b0 === null) { m.b0 = e.beta; m.g0 = e.gamma; }
    };

    addEventListener('keydown', (e) => {
      if (e.repeat) { if (/^Arrow/.test(e.key)) e.preventDefault(); return; }
      this.keys.add(e.code);
      if (/^Arrow|Space/.test(e.code)) e.preventDefault();
      this.onKey?.(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.drag = null; this._hideStick(); });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      canvas.setPointerCapture?.(e.pointerId);
      this.stick.classList.remove('hidden');
      this.stick.style.left = e.clientX + 'px'; this.stick.style.top = e.clientY + 'px';
      this.knob.style.transform = '';
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.drag && e.pointerId === this.drag.id) { this.drag.x = e.clientX; this.drag.y = e.clientY; }
    });
    const end = (e) => { if (this.drag && e.pointerId === this.drag.id) { this.drag = null; this._hideStick(); } };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  _hideStick() { this.stick.classList.add('hidden'); }

  static get tiltSupported() { return typeof window.DeviceOrientationEvent !== 'undefined'; }

  // Must be called from a tap (iOS asks for permission). Resolves to true if tilt data arrives.
  async enableTilt() {
    const m = this.motion;
    try {
      const DOE = window.DeviceOrientationEvent;
      if (!DOE) return false;
      if (typeof DOE.requestPermission === 'function') {
        const r = await DOE.requestPermission();
        if (r !== 'granted') return false;
      }
      const DME = window.DeviceMotionEvent;
      if (DME && typeof DME.requestPermission === 'function') { try { await DME.requestPermission(); } catch { /* jolt just won't work */ } }
    } catch { return false; }
    if (!m.on) { addEventListener('deviceorientation', this._onOrient); addEventListener('devicemotion', this._onMotion); }
    m.on = true; m.got = false; m.b0 = null;
    // some browsers (or sandboxed frames) never send data; give it a moment
    for (let i = 0; i < 15 && !m.got; i++) await new Promise((r) => setTimeout(r, 100));
    m.ok = m.got;
    if (!m.ok) this.disableTilt();
    return m.ok;
  }
  disableTilt() {
    removeEventListener('deviceorientation', this._onOrient);
    removeEventListener('devicemotion', this._onMotion);
    Object.assign(this.motion, { on: false, ok: false, b0: null, g0: null });
  }
  // Treat however the phone is held right now as "level".
  calibrate() { this.motion.b0 = null; }

  _tiltInput() {
    const m = this.motion;
    if (!m.on || m.b0 === null) return [0, 0];
    let db = m.beta - m.b0, dg = m.gamma - m.g0;
    if (db > 180) db -= 360; if (db < -180) db += 360;
    let x, y;
    switch (((m.angle % 360) + 360) % 360) {
      case 90: x = -db; y = -dg; break;   // landscape, top of phone to the left
      case 270: x = db; y = dg; break;    // landscape, top of phone to the right
      case 180: x = -dg; y = db; break;
      default: x = dg; y = -db;           // portrait: tip the top away to roll forward
    }
    const shape = (v) => {
      const a = Math.abs(v);
      if (a < this.TILT_DEAD) return 0;
      return Math.sign(v) * Math.min(1, (a - this.TILT_DEAD) / (this.TILT_FULL - this.TILT_DEAD));
    };
    return [shape(x), shape(y)];
  }

  update() {
    let x = 0, y = 0, cam = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyQ')) cam -= 1;
    if (k.has('KeyE')) cam += 1;
    cam += this.touchCam;

    if (this.drag) {
      const R = 60;
      let dx = (this.drag.x - this.drag.x0) / R, dy = (this.drag.y - this.drag.y0) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
      x += dx; y -= dy;
    }

    if (this.motion.on) { const [mx, my] = this._tiltInput(); x += mx; y += my; }

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) {
      if (!p) continue;
      const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
      x += dz(p.axes[0] ?? 0); y -= dz(p.axes[1] ?? 0);
      cam += dz(p.axes[2] ?? 0);
      if (p.buttons[14]?.pressed) x -= 1;
      if (p.buttons[15]?.pressed) x += 1;
      if (p.buttons[12]?.pressed) y += 1;
      if (p.buttons[13]?.pressed) y -= 1;
      if (p.buttons[4]?.pressed) cam -= 1;
      if (p.buttons[5]?.pressed) cam += 1;
      const prev = this._padPrev ?? {};
      const btn = (i, code) => { const on = !!p.buttons[i]?.pressed; if (on && !prev[i]) this.onKey?.(code); prev[i] = on; };
      btn(9, 'Escape'); btn(3, 'KeyR'); btn(0, 'Enter'); btn(0, 'Space'); btn(1, 'Space');
      this._padPrev = prev;
    }

    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    this.tilt.x = x; this.tilt.y = y;
    this.cam = Math.max(-1, Math.min(1, cam));
  }
}
