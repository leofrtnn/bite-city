/* BITE CITY — véhicules : voitures et motos garées (conduisibles), trafic qui suit le réseau routier */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U, CFG = BC.CFG;
  const COLORS = ['#ff5d73', '#4fc3f7', '#ffd23f', '#7ee081', '#ff9f43', '#ffffff', '#ff7eb6', '#5b8cff'];
  const V = BC.Veh = {
    list: [],
    init(scene) {
      this.scene = scene;
      const rng = U.seeded(99);
      for (let k = 0; k < 16; k++) {
        const i = Math.floor(rng() * 7), s = Math.floor(rng() * 6), horiz = rng() < 0.5, side = rng() < 0.5 ? -1 : 1;
        const c = CFG.roadC(i), m = CFG.blockC(s) + (rng() - 0.5) * 18;
        const x = horiz ? m : c + side * 5.3, z = horiz ? c + side * 5.3 : m;
        if (Math.abs(x) > 153 || Math.abs(z) > 153) continue;
        const yaw = (horiz ? Math.PI / 2 : 0) + (rng() < 0.5 ? Math.PI : 0);
        this.add(k % 4 === 0 ? 'moto' : 'car', COLORS[k % COLORS.length], x, z, yaw, 'parked');
      }
      for (let k = 0; k < CFG.TRAFFIC; k++) this.add(k % 5 === 0 ? 'moto' : 'car', COLORS[(k * 3) % COLORS.length], 0, 0, 0, 'traffic');
    },
    add(type, color, x, z, yaw, mode) {
      const geo = BC.G.vehicle(type, color), g = new T.Group();
      const body = new T.Mesh(geo.body, BC.mats.vc), wh = new T.Mesh(geo.wheels, BC.mats.vc), drv = new T.Mesh(geo.driver, BC.mats.vc);
      body.castShadow = wh.castShadow = true; g.add(body, wh, drv); this.scene.add(g);
      const c = { type, g, body, drv, x, z, yaw, mode, orig: mode, home: { x, z, yaw }, speed: 0, r: geo.radius, max: type === 'moto' ? 31 : 26, deadT: 0, ni: 0, nj: 0, di: 0, dj: 1, t: 0, bob: 0 };
      drv.visible = mode === 'traffic';
      if (mode === 'traffic') this.placeTraffic(c);
      this.sync(c); this.list.push(c); return c;
    },
    placeTraffic(c) {
      c.ni = U.randi(0, 6); c.nj = U.randi(0, 6); c.di = 0; c.dj = 0; this.pickDir(c);
      c.t = U.rand(5, 40); c.speed = U.rand(9, 14); c.mode = 'traffic'; c.drv.visible = true; c.g.visible = true; this.trafficPos(c, true);
    },
    pickDir(c) {
      const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => {
        const ni = c.ni + a, nj = c.nj + b;
        return ni >= 0 && ni <= 6 && nj >= 0 && nj <= 6 && !(a === -c.di && b === -c.dj);
      });
      const o = opts.length ? U.pick(opts) : [-c.di, -c.dj]; c.di = o[0]; c.dj = o[1];
    },
    trafficPos(c, snap) {
      const x0 = CFG.roadC(c.ni), z0 = CFG.roadC(c.nj);
      c.tx = x0 + c.di * c.t - c.dj * 3.4; c.tz = z0 + c.dj * c.t + c.di * 3.4; c.tyaw = Math.atan2(c.di, c.dj);
      if (snap) { c.x = c.tx; c.z = c.tz; c.yaw = c.tyaw; }
    },
    sync(c) { c.g.position.set(c.x, c.bob, c.z); c.g.rotation.y = c.yaw; },
    reset() {
      for (const c of this.list) {
        c.g.visible = true; c.speed = 0;
        if (c.orig === 'traffic') this.placeTraffic(c);
        else { c.mode = 'parked'; c.x = c.home.x; c.z = c.home.z; c.yaw = c.home.yaw; c.drv.visible = false; }
        this.sync(c);
      }
    },
    nearest(x, z, maxD) {
      let best = null, bd = 1e9;
      for (const c of this.list) {
        if (c.mode !== 'parked' && c.mode !== 'traffic') continue;
        const d = Math.hypot(c.x - x, c.z - z) - c.r; if (d < maxD && d < bd) { bd = d; best = c; }
      }
      return best;
    },
    enter(c) {
      if (c.mode === 'traffic') {
        const n = BC.NPC.spawn({ x: c.x + Math.cos(c.yaw) * 3, z: c.z - Math.sin(c.yaw) * 3, mass: BC.Player.mass * 0.6 });
        if (n) n.spawnT = 1;
        BC.FX.text(c.x, 3, c.z, 'HÉ ! MA CAISSE !', 'red');
      }
      c.mode = 'player'; c.speed = 0; c.drv.visible = true;
    },
    exit(c) { c.mode = 'parked'; c.speed = 0; c.drv.visible = false; },
    wreck(c) {
      if (c.mode === 'dead') return;
      if (BC.Player.driving === c) return;
      c.mode = 'dead'; c.g.visible = false; c.deadT = 18;
      BC.FX.burst(c.x, 1, c.z, 22, ['#20202a', '#ffffff', '#ffd23f', c.body.geometry.attributes.color ? '#ff5d73' : '#fff'], 9, 0.35, 1);
      BC.FX.text(c.x, 3, c.z, 'CRASH !', 'yellow'); BC.Audio.play('destroy'); BC.FX.shake = 0.5;
      const P = BC.Player; P.grow(1.5 + P.mass * 0.02); P.addCoins(3);
      const st = BC.Save.d.stats; st.destroyed++; BC.Daily.bump('destroy', 1); BC.Quest.onDestroy();
      if (BC.Game.run) BC.Game.run.destroyed++;
    },
    update(dt, live) {
      const P = BC.Player;
      for (const c of this.list) {
        if (c.mode === 'dead') {
          c.deadT -= dt;
          if (c.deadT <= 0 && c.orig === 'traffic') this.placeTraffic(c);
          continue;
        }
        if (c.mode === 'traffic') {
          let sp = c.speed;
          for (const o of this.list) {
            if (o === c || o.mode === 'dead') continue;
            const ox = o.x - c.x, oz = o.z - c.z, ahead = ox * c.di + oz * c.dj, lat = Math.abs(ox * c.dj - oz * c.di);
            if (ahead > 0 && ahead < 8 && lat < 2.2) { sp = 0; break; }
          }
          if (live && P.alive && !P.driving) {
            const ox = P.x - c.x, oz = P.z - c.z, ahead = ox * c.di + oz * c.dj, lat = Math.abs(ox * c.dj - oz * c.di);
            if (ahead > 0 && ahead < 6 + P.radius() && lat < 2 + P.radius() && P.scale < 2.6) sp = Math.min(sp, 3);
          }
          c.curSp = U.damp(c.curSp || 0, sp, 3, dt);
          c.t += c.curSp * dt;
          if (c.t >= 50) { c.ni += c.di; c.nj += c.dj; c.t -= 50; this.pickDir(c); }
          this.trafficPos(c);
          c.x = U.damp(c.x, c.tx, 6, dt); c.z = U.damp(c.z, c.tz, 6, dt); c.yaw = U.turn(c.yaw, c.tyaw, 4 * dt);
          if (c.curSp > 4) {
            for (const n of BC.NPC.list) {
              if (!n.alive || n.eaten || n.fly || n.scale > 1.9) continue;
              const dx = n.x - c.x, dz = n.z - c.z, rr = c.r + 0.4 * n.scale;
              if (dx * dx + dz * dz < rr * rr) { const d = Math.hypot(dx, dz) || 1; BC.NPC.launch(n, dx / d, dz / d, 8, false); }
            }
          }
          if (live && P.alive && !P.driving) this.hitPlayer(c, c.curSp);
          c.bob = Math.abs(Math.sin(performance.now() * 0.02 + c.ni)) * 0.04 * (c.curSp > 1 ? 1 : 0);
        } else if (c.mode === 'parked') {
          if (live && P.alive && !P.driving) this.hitPlayer(c, 0);
          c.bob = 0;
        }
        this.sync(c);
      }
    },
    hitPlayer(c, sp) {
      const P = BC.Player, dx = P.x - c.x, dz = P.z - c.z, rr = c.r + P.radius(), d2 = dx * dx + dz * dz;
      if (d2 > rr * rr || P.y > 2.2) return;
      const d = Math.sqrt(d2) || 0.01;
      if (P.scale >= 2.6 || P.dashT > 0 && P.scale >= 1.8) { this.wreck(c); return; }
      if (sp > 3 && P.invT <= 0 && P.shieldT <= 0) {
        P.knock(dx / d * 18, dz / d * 18, 0.8); BC.FX.text(P.x, 2 * P.scale + 1, P.z, 'BONK !', 'yellow'); BC.Audio.play('bonk'); BC.FX.shake = 0.4;
      } else { P.x = c.x + dx / d * rr; P.z = c.z + dz / d * rr; }
    },
    /* Conduite par le joueur : le joystick indique la direction voulue (relative à la caméra) */
    drive(c, dt) {
      const I = BC.Input, P = BC.Player, cy = BC.Cam.yaw;
      const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
      const dx = fx * I.jy + rx * I.jx, dz = fz * I.jy + rz * I.jx, mag = Math.min(1, Math.hypot(dx, dz));
      let target = 0;
      if (mag > 0.15) {
        const diff = U.angDiff(c.yaw, Math.atan2(dx, dz));
        c.yaw += U.clamp(diff, -2.8 * dt, 2.8 * dt) * Math.min(1, Math.abs(c.speed) / 5 + 0.35);
        target = c.max * mag * (Math.abs(diff) > 2.4 ? -0.35 : 1);
      }
      c.speed = U.damp(c.speed, target, target === 0 ? 1.4 : 1.8, dt);
      c.x += Math.sin(c.yaw) * c.speed * dt; c.z += Math.cos(c.yaw) * c.speed * dt;
      const before = Math.abs(c.speed);
      const hit = BC.City.collide(c, c.r * 0.85, col => {
        if (col.kind === 'prop' && before > 6) { BC.City.destroyProp(col.ref, c.x, c.z); P.onDestroy(col.ref); c.speed *= 0.85; return true; }
        return false;
      });
      if (hit) { c.speed *= 0.4; if (before > 8) { BC.Audio.play('bonk'); BC.FX.shake = 0.35; } }
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly) continue;
        const ex = n.x - c.x, ez = n.z - c.z, rr = c.r + 0.42 * n.scale;
        if (ex * ex + ez * ez > rr * rr) continue;
        const d = Math.hypot(ex, ez) || 1;
        if (Math.abs(c.speed) > 5 && n.mass < P.mass * 6 + 4) {
          BC.NPC.launch(n, ex / d, ez / d, Math.abs(c.speed) * 0.6, true);
          BC.FX.text(n.x, 2 + n.scale * 2, n.z, 'ÉCRASÉ !', 'pink');
        } else { n.x = c.x + ex / d * rr; n.z = c.z + ez / d * rr; c.speed *= 0.6; }
      }
      for (const o of this.list) {
        if (o === c || o.mode === 'dead') continue;
        const ex = o.x - c.x, ez = o.z - c.z, rr = c.r + o.r;
        if (ex * ex + ez * ez > rr * rr) continue;
        if (Math.abs(c.speed) > 13) { this.wreck(o); c.speed *= 0.5; }
        else { const d = Math.hypot(ex, ez) || 1; c.x = o.x - ex / d * rr; c.z = o.z - ez / d * rr; c.speed *= 0.5; }
      }
      const B = BC.Boss;
      if (B.active && Math.hypot(B.x - c.x, B.z - c.z) < c.r + B.radius()) {
        if (Math.abs(c.speed) > 10) { B.damage(6); BC.FX.text(B.x, B.scale * 2, B.z, 'VLAN !', 'yellow'); }
        c.speed = -6;
      }
      c.bob = Math.abs(Math.sin(performance.now() * 0.025)) * 0.05 * Math.min(1, Math.abs(c.speed) / 10);
      this.sync(c);
    },
  };
})(window.BC);
