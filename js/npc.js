/* BITE CITY — PNJ : foule instanciée (1 draw call par variante), IA errance / fuite / chasse, sautillements */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U;
  BC.NPC_V = [
    { name: 'Zizi Rose', skin: '#f7b9a8', tip: '#ff7f9e', acc: null, w: 5 },
    { name: 'Zob Bronzé', skin: '#c98a5e', tip: '#e0707f', acc: 'cap', w: 3, shoe: '#2f6bff' },
    { name: 'Zgeg Punk', skin: '#f2c0a2', tip: '#ff5fa8', acc: 'mohawk', w: 2, shoe: '#1d1622' },
    { name: 'Chibre Chic', skin: '#8a5a3c', tip: '#c4566a', acc: ['top', 'bow'], w: 2, shoe: '#1d1622' },
    { name: 'Teub Cowboy', skin: '#e3a87e', tip: '#ff8a8a', acc: 'cowboy', w: 2, shoe: '#8b5a2b' },
    { name: 'Zigounette Cool', skin: '#5c3a28', tip: '#b54d62', acc: 'shades', w: 2, shoe: '#ffd23f' },
    { name: 'Zboub Alien', skin: '#8fe06a', tip: '#4fc3f7', acc: 'band', w: 1, shoe: '#ff4f9a' },
    { name: 'Zizi Doré', skin: '#ffd23f', tip: '#ffb300', acc: 'crown', w: 0, shoe: '#ffb300' },
  ];
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3();
  const COL = { eat: new T.Color('#5ee08a'), even: new T.Color('#ffd23f'), danger: new T.Color('#ff3b3b'), stun: new T.Color('#5ec8ff'), gold: new T.Color('#ffcc00') };

  const N = BC.NPC = {
    list: [], meshes: [], danger: 0,
    init(scene) {
      const cap = this.cap = BC.CFG.NPC_MAX + 34;
      BC.NPC_V.forEach(v => {
        const m = new T.InstancedMesh(BC.G.merge(BC.G.charParts(v, true)), BC.mats.vc, cap);
        m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.castShadow = BC.Save.d.settings.quality === 'high'; m.frustumCulled = false; m.count = 0;
        scene.add(m); this.meshes.push(m);
      });
      const rg = new T.RingGeometry(0.78, 1, 28); rg.rotateX(-Math.PI / 2);
      this.rings = new T.InstancedMesh(rg, new T.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false }), cap);
      this.rings.frustumCulled = false; this.rings.renderOrder = 2; this.rings.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < cap; i++) { this.rings.setColorAt(i, COL.eat); this.list.push({ alive: false }); }
      this.rings.count = 0; scene.add(this.rings);
    },
    count() { let c = 0; for (const n of this.list) if (n.alive && !n.eaten && !n.fly) c++; return c; },
    spawn(o = {}) {
      const n = this.list.find(q => !q.alive); if (!n) return null;
      const P = BC.Player, pm = P.mass;
      let mass = o.mass;
      if (mass == null) {
        const r = Math.random();
        mass = r < 0.62 ? pm * U.rand(0.12, 0.7) : r < 0.82 ? pm * U.rand(0.85, 1.25) : pm * U.rand(1.45, 3.2);
      }
      mass = Math.max(0.15, mass);
      const v = o.v != null ? o.v : U.weighted(BC.NPC_V);
      let x = o.x, z = o.z;
      if (x == null) { const p = BC.City.randomPoint(P.x, P.z, 26 + P.scale * 7); x = p.x; z = p.z; }
      Object.assign(n, {
        alive: true, v, x, z, y: 0, yaw: Math.random() * 6.283, mass, scale: Math.cbrt(mass), state: 'wander', tx: x, tz: z, t: 0, tt: 0,
        stun: 0, phase: Math.random() * 6, hunter: Math.random() < 0.65, chaseT: 0, chaseCD: 0, eaten: 0, fly: null,
        golden: v === 7, life: o.life || 0, kvx: 0, kvz: 0, scared: Math.random() < 0.75, spawnT: 0, moving: false,
      });
      this.pickTarget(n);
      return n;
    },
    pickTarget(n) {
      const a = Math.random() * 6.283, d = U.rand(8, 30);
      n.tx = U.clamp(n.x + Math.cos(a) * d, -150, 150); n.tz = U.clamp(n.z + Math.sin(a) * d, -150, 150); n.tt = n.t + U.rand(3, 7);
    },
    resetAll() {
      for (const n of this.list) n.alive = false;
      const P = BC.Player;
      for (let i = 0; i < 12; i++) {
        const p = BC.City.randomPoint(P.x, P.z, 6, 24);
        const s = this.spawn({ x: p.x, z: p.z, mass: P.mass * U.rand(0.2, 0.6) }); if (s) s.spawnT = 1;
      }
      for (let i = this.count(); i < BC.CFG.NPC_MAX; i++) { const s = this.spawn(); if (s) s.spawnT = 1; }
    },
    canEat(n) {
      if (!n.alive || n.eaten || n.fly) return false;
      const r = n.mass / BC.Player.mass;
      return r < 0.8 || (n.stun > 0 && r < 2.2);
    },
    eat(n) { if (n.eaten || n.fly) return; n.eaten = 1; BC.Player.onEat(n); },
    launch(n, dx, dz, power, reward) {
      if (n.eaten || n.fly) return;
      n.fly = { vx: dx * power, vy: 10 + power * 0.4, vz: dz * power, spin: U.rand(8, 14) };
      if (reward) BC.Player.onEat(n, 'roadkill');
      BC.Audio.play('bonk', 1.3);
    },
    stunHit(n, dx, dz, power, t) { n.stun = Math.max(n.stun, t); n.kvx = dx * power; n.kvz = dz * power; },

    update(dt, live) {
      const P = BC.Player, pm = P.mass, ps = P.scale, pr = P.radius(), pSpeed = P.baseSpeed();
      const cnt = this.meshes.map(() => 0); let rc = 0, danger = 0;
      const mp = P.mouthPos();
      for (const n of this.list) {
        if (!n.alive) continue;
        n.t += dt; n.spawnT = Math.min(1, n.spawnT + dt * 2.5);
        if (n.eaten > 0) {
          n.eaten -= dt * 3.4;
          n.x = U.damp(n.x, mp.x, 16, dt); n.y = U.damp(n.y, mp.y - n.scale * 0.8 * n.eaten, 16, dt); n.z = U.damp(n.z, mp.z, 16, dt);
          n.yaw += dt * 18;
          if (n.eaten <= 0) { n.alive = false; continue; }
        } else if (n.fly) {
          const f = n.fly; f.vy -= 30 * dt; n.x += f.vx * dt; n.y += f.vy * dt; n.z += f.vz * dt; n.yaw += f.spin * dt;
          if (n.y < 0 && f.vy < 0) {
            const V = BC.NPC_V[n.v];
            BC.FX.burst(n.x, 0.5, n.z, 10, [V.skin, V.tip, '#ffffff', '#ffd23f'], 6, 0.12 + 0.1 * n.scale, 0.7);
            n.alive = false; continue;
          }
        } else {
          const dx = n.x - P.x, dz = n.z - P.z, d = Math.hypot(dx, dz) || 0.01, ratio = n.mass / pm, ns = n.scale;
          const base = 3.3 * Math.pow(ns, 0.55);
          let spd = 0, dirx = 0, dirz = 0;
          n.chaseCD -= dt; n.state = 'wander';
          if (n.stun > 0) {
            n.stun -= dt;
            if (Math.random() < dt * 5) BC.FX.burst(n.x, n.y + ns * 2.1, n.z, 1, ['#ffe14d', '#ffffff'], 1.5 * ns, 0.1 * ns, 0.5, 0);
          } else if (n.golden) {
            if (d < 45) { dirx = dx / d; dirz = dz / d; spd = pSpeed * 0.9; n.state = 'flee'; }
            else { dirx = n.tx - n.x; dirz = n.tz - n.z; spd = base * 1.5; }
            n.life -= dt;
            if (n.life <= 0) { n.alive = false; BC.UI.toast("Le Zizi Doré s'est échappé !"); continue; }
            if (Math.random() < dt * 10) BC.FX.burst(n.x, n.y + ns, n.z, 1, ['#ffd23f', '#ffffff'], 2, 0.12 * ns, 0.6, 0);
          } else if (live && P.alive && !P.driving && ratio > 1.3 && n.hunter && n.chaseCD <= 0 && d < 15 + ns * 4) {
            n.state = 'chase'; n.chaseT += dt;
            if (n.chaseT > 6) { n.chaseCD = 5; n.chaseT = 0; }
            dirx = -dx / d; dirz = -dz / d; spd = Math.min(base * 1.8, pSpeed * 0.86);
            danger = Math.max(danger, 1 - d / (15 + ns * 4));
          } else if (live && ratio < 0.8 && n.scared && d < 7 + ps * 4.5) {
            n.state = 'flee'; dirx = dx / d; dirz = dz / d; spd = Math.min(base * 1.6, pSpeed * 0.72);
          } else {
            dirx = n.tx - n.x; dirz = n.tz - n.z;
            if (dirx * dirx + dirz * dirz < 4 || n.t > n.tt) this.pickTarget(n);
            spd = base;
            if (n.chaseT > 0) n.chaseT = Math.max(0, n.chaseT - dt);
          }
          n.moving = spd > 0.1;
          if (n.moving) {
            n.yaw = U.turn(n.yaw, Math.atan2(dirx, dirz), 8 * dt);
            n.x += Math.sin(n.yaw) * spd * dt; n.z += Math.cos(n.yaw) * spd * dt;
            n.phase += dt * spd * 2.4 / Math.sqrt(ns);
            n.y = Math.abs(Math.sin(n.phase)) * 0.32 * ns;
          } else n.y = U.damp(n.y, 0, 10, dt);
          if (n.kvx || n.kvz) {
            n.x += n.kvx * dt; n.z += n.kvz * dt; n.kvx = U.damp(n.kvx, 0, 4, dt); n.kvz = U.damp(n.kvz, 0, 4, dt);
            if (Math.abs(n.kvx) + Math.abs(n.kvz) < 0.05) n.kvx = n.kvz = 0;
          }
          if (BC.City.collide(n, 0.42 * ns) && n.state === 'wander') this.pickTarget(n);
          if (live && P.alive && !P.driving && P.dashT <= 0) {
            const rr = pr + 0.42 * ns;
            if (d < rr && Math.abs(P.y - n.y) < Math.max(ps, ns) * 1.6) {
              if (ratio > 1.3 && n.stun <= 0) P.hitBy(n);
              else if (ratio < 0.25 && !n.golden) this.eat(n);
              else { const push = (rr - d) * 0.5; P.x -= dx / d * push; P.z -= dz / d * push; n.x += dx / d * push; n.z += dz / d * push; }
            }
          }
          if (ratio < 0.06 && d > 35 + ps * 8) { n.alive = false; continue; }
        }
        let s = n.scale * (0.3 + 0.7 * n.spawnT);
        if (n.eaten > 0) s *= Math.max(0.02, n.eaten);
        const st = n.moving && !n.eaten ? 1 + 0.13 * Math.sin(n.phase * 2) : 1 + Math.sin(n.t * 3 + n.phase) * 0.02;
        const roll = n.fly ? n.t * 9 : n.stun > 0 ? Math.sin(n.t * 10) * 0.2 : 0;
        _e.set(n.fly ? n.t * n.fly.spin : 0, n.yaw, roll); _q.setFromEuler(_e);
        _m.compose(_p.set(n.x, n.y, n.z), _q, _s.set(s / Math.sqrt(st), s * st, s / Math.sqrt(st)));
        this.meshes[n.v].setMatrixAt(cnt[n.v]++, _m);
        if (!n.eaten && !n.fly && live) {
          const r = n.mass / pm;
          const c = n.golden ? COL.gold : n.stun > 0 && r < 2.2 ? COL.stun : r < 0.8 ? COL.eat : r <= 1.3 ? COL.even : COL.danger;
          const rs = n.scale * 0.72;
          _m.compose(_p.set(n.x, 0.07, n.z), _q.identity(), _s.set(rs, 1, rs));
          this.rings.setMatrixAt(rc, _m); this.rings.setColorAt(rc, c); rc++;
        }
      }
      this.meshes.forEach((m, i) => { m.count = cnt[i]; m.instanceMatrix.needsUpdate = true; });
      this.rings.count = rc; this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
      this.danger = U.damp(this.danger, danger, 5, dt);
      let alive = this.count();
      for (let k = 0; k < 2 && alive < BC.CFG.NPC_MAX; k++, alive++) this.spawn();
    },
  };
})(window.BC);
