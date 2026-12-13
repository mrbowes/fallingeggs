// Unified input: keyboard, gamepad and a floating touch/mouse-drag stick.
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

  update() {
    let x = 0, y = 0, cam = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyQ')) cam -= 1;
    if (k.has('KeyE')) cam += 1;

    if (this.drag) {
      const R = 60;
      let dx = (this.drag.x - this.drag.x0) / R, dy = (this.drag.y - this.drag.y0) / R;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
      x += dx; y -= dy;
    }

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
      btn(9, 'Escape'); btn(3, 'KeyR'); btn(0, 'Enter');
      this._padPrev = prev;
    }

    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    this.tilt.x = x; this.tilt.y = y;
    this.cam = Math.max(-1, Math.min(1, cam));
  }
}
