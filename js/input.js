/* BITE CITY — commandes : joystick virtuel dynamique, boutons tactiles, caméra au doigt, clavier/souris */
(function (BC) {
  'use strict';
  const I = BC.Input = {
    jx: 0, jy: 0, held: {}, pressed: {}, keys: {}, joy: { id: null }, cam: { id: null }, R: 56,
    init() {
      const tl = document.getElementById('touch');
      this.joyEl = document.getElementById('joy'); this.knob = document.getElementById('knob');
      tl.addEventListener('pointerdown', e => this.down(e));
      tl.addEventListener('pointermove', e => this.move(e));
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) tl.addEventListener(t, e => this.up(e));
      tl.addEventListener('wheel', e => { BC.Cam.zoom = BC.U.clamp(BC.Cam.zoom * (e.deltaY > 0 ? 1.1 : 0.9), 0.5, 2.2); }, { passive: true });
      document.querySelectorAll('[data-btn]').forEach(b => {
        const n = b.dataset.btn;
        b.addEventListener('pointerdown', e => {
          e.preventDefault(); e.stopPropagation(); BC.Audio.init();
          this.held[n] = true; this.pressed[n] = true; b.classList.add('on');
          try { b.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
        });
        const rel = () => { this.held[n] = false; b.classList.remove('on'); };
        for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, rel);
      });
      addEventListener('keydown', e => this.key(e, true));
      addEventListener('keyup', e => this.key(e, false));
      addEventListener('blur', () => { this.keys = {}; this.held = {}; });
      document.addEventListener('contextmenu', e => { if (e.target.closest('#touch,#controls')) e.preventDefault(); });
    },
    down(e) {
      BC.Audio.init();
      if (BC.Game.state !== 'play') return;
      if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && this.joy.id === null) {
        this.joy = { id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
        const s = this.joyEl.style; s.left = e.clientX + 'px'; s.top = e.clientY + 'px'; s.bottom = 'auto';
        this.joyEl.classList.add('act');
      } else if (this.cam.id === null) this.cam = { id: e.pointerId, lx: e.clientX, ly: e.clientY };
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) { /* rien */ }
    },
    move(e) {
      if (e.pointerId === this.joy.id) {
        let dx = e.clientX - this.joy.ox, dy = e.clientY - this.joy.oy; const l = Math.hypot(dx, dy);
        if (l > this.R) { dx *= this.R / l; dy *= this.R / l; }
        this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        this.joy.dx = dx / this.R; this.joy.dy = dy / this.R;
      } else if (e.pointerId === this.cam.id) {
        BC.Cam.drag(e.clientX - this.cam.lx, e.clientY - this.cam.ly);
        this.cam.lx = e.clientX; this.cam.ly = e.clientY;
      }
    },
    up(e) {
      if (e.pointerId === this.joy.id) this.resetJoy();
      if (e.pointerId === this.cam.id) this.cam = { id: null };
    },
    resetJoy() {
      this.joy = { id: null }; const s = this.joyEl.style; s.left = s.top = s.bottom = '';
      this.knob.style.transform = ''; this.joyEl.classList.remove('act');
    },
    key(e, d) {
      const c = e.code;
      if (BC.Game.state === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(c)) e.preventDefault();
      if (e.target && e.target.tagName === 'INPUT') return;
      this.keys[c] = d;
      const map = { Space: 'jump', KeyE: 'eat', KeyR: 'abil', ShiftLeft: 'dodge', ShiftRight: 'dodge', KeyF: 'drive', Tab: 'swap' };
      const n = map[c];
      if (n) { if (d && !this.held[n]) this.pressed[n] = true; this.held[n] = d; }
      if (d) { BC.Audio.init(); if (c === 'Escape' || c === 'KeyP') BC.Game.togglePause(); }
    },
    update() {
      const k = this.keys;
      const kx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
      const ky = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
      if (this.joy.id !== null) { this.jx = this.joy.dx; this.jy = -this.joy.dy; }
      else { const l = Math.hypot(kx, ky) || 1; this.jx = kx / l; this.jy = ky / l; }
    },
    consume(n) { const v = !!this.pressed[n]; this.pressed[n] = false; return v; },
    clearAll() { this.pressed = {}; this.held = {}; this.resetJoy(); this.cam = { id: null }; document.querySelectorAll('[data-btn].on').forEach(b => b.classList.remove('on')); },
  };
})(window.BC);
