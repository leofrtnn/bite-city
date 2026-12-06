/* BITE CITY — bonus ramassables (potion de croissance, éclair, bouclier, pièces) et Zgegs d'Or secrets */
(function (BC) {
  'use strict';
  const U = BC.U, CFG = BC.CFG;
  const KINDS = ['potion', 'potion', 'bolt', 'shield', 'coin', 'coin'];
  const COLORS = { potion: ['#ff4f9a', '#ffd6e7', '#ffffff'], bolt: ['#ffd23f', '#ffffff'], shield: ['#5ec8ff', '#ffffff'], coin: ['#ffcc00', '#fff3a0'] };
  const Pk = BC.Pickups = {
    list: [],
    init(scene) {
      this.geos = {}; ['potion', 'bolt', 'shield', 'coin'].forEach(k => { this.geos[k] = BC.G.pickup(k); });
      for (let i = 0; i < CFG.PICKUPS + 12; i++) {
        const m = new THREE.Mesh(this.geos.potion, BC.mats.vc); m.castShadow = true; scene.add(m);
        const it = { m, alive: false, t: 0, extra: i >= CFG.PICKUPS, ph: Math.random() * 6 };
        m.visible = false; this.list.push(it);
      }
      this.reset();
    },
    place(it, x, z) {
      it.kind = U.pick(KINDS); it.m.geometry = this.geos[it.kind];
      if (x == null) {
        const line = CFG.roadC(U.randi(0, 6)), along = U.rand(-148, 148), off = U.rand(-4.5, 4.5);
        if (Math.random() < 0.5) { x = line + off; z = along; } else { x = along; z = line + off; }
      }
      it.x = x; it.z = z; it.alive = true; it.m.visible = true;
    },
    reset() { this.list.forEach(it => { if (it.extra) { it.alive = false; it.m.visible = false; } else this.place(it); }); },
    rain(x, z, n) {
      let k = 0;
      for (const it of this.list) {
        if (!it.extra || it.alive) continue;
        const p = BC.City.randomPoint(x, z, 6, 26); this.place(it, p.x, p.z); it.life = 25;
        if (++k >= n) break;
      }
    },
    update(dt, live) {
      const P = BC.Player, sf = Math.max(1, P.scale * 0.45), now = performance.now() / 1000;
      for (const it of this.list) {
        if (!it.alive) { if (!it.extra) { it.t -= dt; if (it.t <= 0) this.place(it); } continue; }
        if (it.extra) { it.life -= dt; if (it.life <= 0) { it.alive = false; it.m.visible = false; continue; } }
        it.m.position.set(it.x, sf * (1.1 + 0.3 * Math.sin(now * 3 + it.ph)), it.z);
        it.m.rotation.y += dt * 2.2; it.m.scale.setScalar(sf);
        if (!live || !P.alive) continue;
        const reach = (P.driving ? P.driving.r : P.radius()) + 0.9 * sf;
        if (Math.hypot(P.x - it.x, P.z - it.z) < reach && P.y < 3 * sf) this.collect(it);
      }
      if (!live || !P.alive) return;
      const S = BC.Save.d;
      for (const s of BC.City.secrets) {
        if (S.secrets.includes(s.id)) continue;
        const d = Math.hypot(P.x - s.x, P.z - s.z);
        if (d < 30 && Math.random() < dt * 6) BC.FX.burst(s.x, 1.5, s.z, 1, ['#ffd23f', '#ffffff'], 2, 0.12, 0.8, 0);
        if (d < P.radius() + 1.4) {
          S.secrets.push(s.id); P.addCoins(100); BC.Save.save();
          BC.UI.banner("ZGEG D'OR TROUVÉ !", `${S.secrets.length} / 5 · +100 pièces`); BC.Audio.play('evolve');
          BC.FX.burst(s.x, 1.5, s.z, 40, ['#ffd23f', '#ffffff', '#ff4f9a'], 9, 0.25, 1.2);
          BC.Prog.checkAch(BC.Game.run);
        }
      }
    },
    collect(it) {
      const P = BC.Player, x = it.x, y = it.m.position.y, z = it.z;
      it.alive = false; it.m.visible = false; it.t = U.rand(5, 9);
      BC.FX.burst(x, y, z, 16, COLORS[it.kind], 6, 0.15 * Math.max(1, P.scale * 0.5), 0.8);
      switch (it.kind) {
        case 'potion': { const g = P.mass * 0.25; P.grow(g); BC.FX.text(x, y + 1, z, 'GLOUP ! +25 %', 'pink'); BC.Audio.play('power'); break; }
        case 'bolt': P.speedT = 8; BC.FX.text(x, y + 1, z, 'TURBO JAMBES !', 'yellow'); BC.Audio.play('power'); break;
        case 'shield': P.shieldT = 10; BC.FX.text(x, y + 1, z, 'BOUCLIER !', 'blue'); BC.Audio.play('power'); break;
        case 'coin': { const c = 5 * (1 + P.stage); P.addCoins(c); BC.FX.text(x, y + 1, z, '+' + c + ' pièces', 'yellow'); BC.Audio.play('coin'); break; }
      }
    },
  };
})(window.BC);
