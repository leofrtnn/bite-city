/* BITE CITY — missions secondaires en cours de partie + événements aléatoires (happy hour, pluie de potions…) */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U;
  const Q = BC.Quest = {
    cur: null, ev: null, happy: false, wait: 4, evT: 60,
    init(scene) {
      this.beacon = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 24, 1, true),
        new T.MeshBasicMaterial({ color: 0xff4f9a, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide }));
      this.beacon.visible = false; scene.add(this.beacon);
    },
    reset() { this.cur = null; this.wait = 4; this.ev = null; this.evT = U.rand(40, 60); this.happy = false; this.beacon.visible = false; },
    newQuest() {
      const P = BC.Player, st = P.stage, rw = 15 + st * 8;
      const types = ['eatV', 'eatT', 'reach', 'combo']; if (P.scale >= 1.4) types.push('destroy', 'destroy');
      const t = U.pick(types); let q;
      if (t === 'eatV') { const v = U.randi(0, 6), n = U.randi(2, 4); q = { t, v, n, txt: () => `Mange ${n} × ${BC.NPC_V[v].name}` }; }
      if (t === 'eatT') { const n = 6 + st * 2; q = { t, n, time: 40, txt: () => `Mange ${n} PNJ` }; }
      if (t === 'destroy') { const n = 4 + st; q = { t, n, txt: () => `Détruis ${n} éléments du décor` }; }
      if (t === 'reach') {
        const opts = BC.City.blocks.filter(b => Math.hypot(b.x - P.x, b.z - P.z) > 60), b = U.pick(opts.length ? opts : BC.City.blocks);
        q = { t, x: b.x, z: b.z, n: 1, time: 45, txt: () => `Cours jusqu'à : ${b.name}` };
        this.beacon.visible = true;
      }
      if (t === 'combo') { const n = 4 + Math.min(4, st); q = { t, n, txt: () => `Fais un combo ×${n}` }; }
      q.p = 0; q.rw = rw; this.cur = q;
      BC.UI.toast('Nouvelle mission', q.txt());
    },
    update(dt) {
      const P = BC.Player;
      if (!this.cur) { this.wait -= dt; if (this.wait <= 0) this.newQuest(); }
      else {
        const q = this.cur;
        if (q.time != null) { q.time -= dt; if (q.time <= 0) return this.fail(); }
        if (q.t === 'reach') {
          if (Math.hypot(q.x - P.x, q.z - P.z) < 14 + P.radius()) this.done();
          else { const w = 3 + P.scale; this.beacon.position.set(q.x, 40, q.z); this.beacon.scale.set(w, 80, w); this.beacon.material.opacity = 0.22 + 0.1 * Math.sin(performance.now() / 200); }
        }
      }
      if (this.ev) {
        this.ev.t -= dt;
        if (this.ev.t <= 0) { if (this.ev.k === 'happy') this.happy = false; this.ev = null; this.evT = U.rand(50, 80); }
      } else { this.evT -= dt; if (this.evT <= 0) this.startEvent(); }
    },
    startEvent() {
      const P = BC.Player, k = U.pick(['happy', 'rain', 'golden', 'invasion']);
      if (k === 'happy') { this.happy = true; this.ev = { k, t: 20, label: 'HAPPY HOUR : croissance ×2' }; BC.UI.banner('HAPPY HOUR !', 'Croissance ×2 pendant 20 s'); }
      if (k === 'rain') { BC.Pickups.rain(P.x, P.z, 10); this.ev = { k, t: 20, label: 'Pluie de potions' }; BC.UI.banner('PLUIE DE POTIONS !', 'Ramasse tout autour de toi'); }
      if (k === 'golden') {
        const p = BC.City.randomPoint(P.x, P.z, 28, 45);
        BC.NPC.spawn({ v: 7, mass: P.mass * 0.6, x: p.x, z: p.z, life: 25 });
        this.ev = { k, t: 25, label: 'Zizi Doré en fuite' }; BC.UI.banner('UN ZIZI DORÉ !', 'Attrape-le vite (point jaune sur la carte)');
      }
      if (k === 'invasion') {
        const p = BC.City.randomPoint(P.x, P.z, 18, 32);
        for (let i = 0; i < 14; i++) {
          const x = p.x + U.rand(-7, 7), z = p.z + U.rand(-7, 7);
          if (!BC.City.blocked(x, z, 1)) BC.NPC.spawn({ mass: P.mass * U.rand(0.1, 0.35), x, z, v: U.randi(0, 6) });
        }
        this.ev = { k, t: 10, label: 'Invasion de Chipolatas' }; BC.UI.banner('INVASION DE CHIPOLATAS !', 'Buffet à volonté');
      }
      BC.Audio.play('power');
    },
    onEat(n, combo) {
      const q = this.cur; if (!q) return;
      if (q.t === 'eatV' && n.v === q.v) q.p++;
      if (q.t === 'eatT') q.p++;
      if (q.t === 'combo') q.p = Math.max(q.p, combo);
      if (q.t !== 'reach' && q.t !== 'destroy' && q.p >= q.n) this.done();
    },
    onDestroy() { const q = this.cur; if (q && q.t === 'destroy') { q.p++; if (q.p >= q.n) this.done(); } },
    done() {
      const q = this.cur, P = BC.Player; if (!q) return;
      this.cur = null; this.wait = 5; this.beacon.visible = false;
      P.addCoins(q.rw); P.grow(P.mass * 0.12); BC.Prog.addXP(15);
      BC.UI.banner('MISSION RÉUSSIE !', '+' + q.rw + ' pièces · +12 % de taille'); BC.Audio.play('coin');
      if (BC.Game.run) BC.Game.run.quests++;
    },
    fail() { BC.UI.toast('Mission ratée', this.cur.txt()); this.cur = null; this.wait = 5; this.beacon.visible = false; },
    hudText() {
      const q = this.cur; if (!q) return '';
      let s = q.txt(); if (q.t !== 'reach') s += ` (${Math.min(q.p, q.n)}/${q.n})`;
      if (q.time != null) s += ` · ${Math.ceil(q.time)} s`;
      return s;
    },
  };
})(window.BC);
