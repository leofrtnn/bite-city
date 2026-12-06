/* BITE CITY — core : namespace, utilitaires, config, audio synthétisé, matériaux partagés */
window.BC = {};
(function (BC) {
  'use strict';
  const U = BC.U = {
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    pick: a => a[Math.floor(Math.random() * a.length)],
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    damp: (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)),
    angDiff(a, b) {
      let d = (b - a) % (Math.PI * 2);
      if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
      return d;
    },
    turn(a, b, max) { return a + U.clamp(U.angDiff(a, b), -max, max); },
    seeded(seed) {
      return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    },
    hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; },
    today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); },
    weighted(arr) {
      let tot = 0; arr.forEach(o => { tot += o.w; });
      let r = Math.random() * tot;
      for (let i = 0; i < arr.length; i++) { if (!arr[i].w) continue; r -= arr[i].w; if (r <= 0) return i; }
      return 0;
    },
    fmt(n) {
      if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
      if (n >= 1e4) return (n / 1e3).toFixed(1) + 'k';
      if (n >= 100) return Math.round(n) + '';
      return n.toFixed(1);
    },
    esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); },
    isMobile: /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900),
  };

  BC.CFG = {
    BOUND: 157,
    NPC_MAX: U.isMobile ? 55 : 80,
    PICKUPS: 16,
    TRAFFIC: U.isMobile ? 10 : 15,
    roadC: i => -150 + i * 50,
    blockC: i => -125 + i * 50,
  };

  /* Stades d'évolution physique (seuil = échelle du perso) */
  BC.STAGES = [
    { s: 1, name: 'Zizi Timide' },
    { s: 1.6, name: 'Petit Zgeg' },
    { s: 2.5, name: 'Chipolata Vaillante' },
    { s: 4, name: 'Zob Costaud' },
    { s: 6, name: 'Gros Mandrin' },
    { s: 9, name: 'Méga Braquemart' },
    { s: 14, name: 'Titan de Bite City' },
    { s: 22, name: 'Dieu Phallique' },
  ];
  BC.stageOf = s => { let i = 0; for (let k = 0; k < BC.STAGES.length; k++) if (s >= BC.STAGES[k].s) i = k; return i; };
  BC.cm = s => 8 * Math.pow(s, 1.8);
  BC.fmtCm = c => c < 100 ? c.toFixed(1) + ' cm' : c < 100000 ? (c / 100).toFixed(2) + ' m' : (c / 100000).toFixed(2) + ' km';
  BC.fmtLen = s => BC.fmtCm(BC.cm(s));

  /* ---------- Audio 100% synthétisé (WebAudio) ---------- */
  const A = BC.Audio = {
    ctx: null, on: true, nb: null,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain(); this.master.gain.value = 0.32; this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate; this.nb = this.ctx.createBuffer(1, len, len);
        const d = this.nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; }
    },
    tone(f0, f1, dur, type = 'sine', vol = 0.4, delay = 0) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
    },
    noise(dur, vol = 0.4, freq = 1200, delay = 0) {
      if (!this.on || !this.ctx) return;
      const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      s.buffer = this.nb; f.type = 'lowpass'; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
    },
    last: {},
    play(n, p = 1) {
      if (!this.ctx || !this.on) return;
      const now = performance.now(); if (this.last[n] && now - this.last[n] < 40) return; this.last[n] = now;
      switch (n) {
        case 'eat': this.tone(220 * p, 700 * p, 0.09, 'square', 0.18); this.tone(520 * p, 1300 * p, 0.08, 'sine', 0.3, 0.05); break;
        case 'miss': this.tone(300, 200, 0.07, 'triangle', 0.15); break;
        case 'jump': this.tone(260, 640, 0.17, 'sine', 0.3); break;
        case 'land': this.tone(130, 55, 0.1, 'sine', 0.3); break;
        case 'bonk': this.tone(190, 80, 0.16, 'square', 0.2); break;
        case 'shoot': this.noise(0.14, 0.3, 2600); this.tone(420, 140, 0.13, 'sawtooth', 0.12); break;
        case 'splat': this.noise(0.22, 0.35, 900); break;
        case 'coin': this.tone(988, 988, 0.06, 'square', 0.14); this.tone(1319, 1319, 0.12, 'square', 0.14, 0.06); break;
        case 'level': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.14, 'square', 0.16, i * 0.09)); break;
        case 'evolve': this.tone(180, 1400, 0.6, 'sawtooth', 0.18); [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.22, 0.35 + i * 0.08)); break;
        case 'destroy': this.noise(0.5, 0.5, 520); this.tone(95, 38, 0.45, 'sawtooth', 0.25); break;
        case 'hurt': this.tone(420, 90, 0.4, 'sawtooth', 0.28); break;
        case 'boss': this.tone(70, 55, 1.2, 'sawtooth', 0.35); this.tone(105, 80, 1.2, 'square', 0.15, 0.1); break;
        case 'power': this.tone(400, 1600, 0.3, 'triangle', 0.3); break;
        case 'horn': this.tone(330, 330, 0.22, 'square', 0.2); this.tone(415, 415, 0.22, 'square', 0.16); break;
        case 'click': this.tone(820, 600, 0.05, 'sine', 0.2); break;
        case 'dash': this.noise(0.28, 0.32, 3200); this.tone(300, 900, 0.2, 'sine', 0.15); break;
        case 'slam': this.noise(0.7, 0.6, 300); this.tone(70, 30, 0.6, 'sine', 0.55); break;
        case 'suck': this.tone(900, 200, 0.8, 'sine', 0.2); this.noise(0.8, 0.2, 1800); break;
        case 'over': [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.97, 0.22, 'triangle', 0.25, i * 0.16)); break;
      }
    },
  };

  /* ---------- Matériaux toon partagés ---------- */
  const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 205, 205, 205, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.generateMipmaps = false; grad.needsUpdate = true;
  BC.toon = (o = {}) => new THREE.MeshToonMaterial(Object.assign({ gradientMap: grad }, o));
  BC.mats = {
    vc: BC.toon({ vertexColors: true }),
    outline: new THREE.MeshBasicMaterial({ color: 0x2b1630, side: THREE.BackSide }),
  };
})(window.BC);
