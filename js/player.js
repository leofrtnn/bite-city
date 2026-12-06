/* BITE CITY — joueur : déplacement, saut, roulade, croc, croissance, capacités spéciales, conduite */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U;
  const WORDS = ['MIAM !', 'CROC !', 'SLURP !', 'GLOUPS !', 'NOM NOM !', 'MANGÉ !', 'HAP !'];
  const P = BC.Player = {
    x: 0, y: 0, z: 0, mass: 1, scale: 1, stage: 0, alive: true, cds: {}, dashT: 0, invT: 0, shieldT: 0, speedT: 0,
    init(scene) {
      this.scene = scene;
      this.rig = BC.G.rig(BC.skinDef(BC.Save.d.skin)); scene.add(this.rig.root);
      this.bubble = new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: 0x5ec8ff, transparent: true, opacity: 0.25, depthWrite: false }));
      this.bubble.visible = false; scene.add(this.bubble);
      this.proj = []; const pg = new T.SphereGeometry(1, 10, 8), pm = BC.toon({ color: '#fff1a8' });
      for (let i = 0; i < 14; i++) { const m = new T.Mesh(pg, pm); m.visible = false; m.castShadow = true; scene.add(m); this.proj.push({ m, alive: false }); }
      this.mv = new T.Vector3(); this.dashHit = new Set();
      this.reset();
    },
    applySkin() { this.rig.build(BC.skinDef(BC.Save.d.skin)); },
    reset(x = -25, z = -12) {
      const sk = BC.Save.d.skills;
      Object.assign(this, {
        x, z, y: 0, vx: 0, vz: 0, vy: 0, kx: 0, kz: 0, yaw: 0, alive: true, deathT: 0, overSent: false, onGround: true,
        dodgeT: 0, dodgeCD: 0, dashT: 0, invT: 0, shieldT: 0, speedT: 0, chompT: 0, eatCD: 0, stunT: 0, suckT: 0, tooBigT: 0, sizeT: 0,
        combo: 0, comboT: 0, slamPending: false, driving: null, nearCar: null, cds: {}, killer: null,
      });
      this.dashHit.clear();
      this.mass = 1 + 0.25 * sk.start; this.scale = Math.cbrt(this.mass); this.stage = BC.stageOf(this.scale);
      this.rig.setStage(this.stage); this.rig.root.visible = true; this.rig.root.scale.setScalar(1);
      this.proj.forEach(p => { p.alive = false; p.m.visible = false; });
      this.syncRig(0);
    },
    radius() { return 0.42 * this.scale; },
    baseSpeed() { return 7.2 * Math.pow(this.scale, 0.55) * (1 + 0.08 * BC.Save.d.skills.speed) * (this.speedT > 0 ? 1.55 : 1); },
    mouthPos() {
      const s = this.scale;
      return this.mv.set(this.x + Math.sin(this.yaw) * 0.45 * s, this.y + 1.2 * s, this.z + Math.cos(this.yaw) * 0.45 * s);
    },
    addCoins(c) { BC.Save.d.coins += c; BC.Save.dirty = true; if (BC.Game.run) BC.Game.run.coins += c; },

    update(dt) {
      const I = BC.Input;
      if (!this.alive) {
        this.deathT -= dt;
        this.rig.root.scale.setScalar(Math.max(0.001, this.deathT / 1.2));
        if (this.killer) { this.x = U.damp(this.x, this.killer.x, 5, dt); this.z = U.damp(this.z, this.killer.z, 5, dt); this.y = U.damp(this.y, (this.killer.scale || 1) * 1.2, 5, dt); }
        this.rig.root.position.set(this.x, this.y, this.z); this.rig.root.rotation.y += dt * 12;
        if (this.deathT <= 0 && !this.overSent) { this.overSent = true; BC.Game.over(); }
        return;
      }
      for (const k of ['dodgeT', 'dodgeCD', 'dashT', 'invT', 'shieldT', 'speedT', 'chompT', 'eatCD', 'stunT', 'tooBigT']) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
      for (const k in this.cds) this.cds[k] = Math.max(0, this.cds[k] - dt);
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
      this.scale = U.damp(this.scale, Math.cbrt(this.mass), 3.5, dt);
      const s = this.scale;
      this.sizeT -= dt; if (this.sizeT <= 0) { this.sizeT = 2; BC.Daily.bump('size', BC.cm(Math.cbrt(this.mass))); }

      if (I.consume('drive')) this.toggleDrive();
      if (this.driving) {
        const c = this.driving; BC.Veh.drive(c, dt);
        this.x = c.x; this.z = c.z; this.y = 0; this.yaw = c.yaw; this.rig.root.visible = false;
        if (I.consume('eat') || I.consume('jump')) BC.Audio.play('horn');
        I.consume('abil'); I.consume('dodge'); I.consume('swap');
        if (Math.cbrt(this.mass) >= 3) { BC.FX.text(this.x, 4, this.z, 'TROP GROS POUR CONDUIRE !', 'red'); this.toggleDrive(); }
        this.bubble.visible = false;
        return;
      }
      const cy = BC.Cam.yaw, fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
      let dx = fx * I.jy + rx * I.jx, dz = fz * I.jy + rz * I.jx;
      const h = Math.hypot(dx, dz); let mag = Math.min(1, h);
      if (h > 0.001) { dx /= h; dz /= h; }
      if (this.stunT > 0) mag = 0;
      const bs = this.baseSpeed(); let spd = bs * mag;
      if (this.dodgeT > 0 || this.dashT > 0) { dx = Math.sin(this.yaw); dz = Math.cos(this.yaw); spd = bs * (this.dashT > 0 ? 3.4 : 2.3); }
      else if (mag > 0.05) this.yaw = U.turn(this.yaw, Math.atan2(dx, dz), 13 * dt);
      this.vx = U.damp(this.vx, dx * spd, 12, dt); this.vz = U.damp(this.vz, dz * spd, 12, dt);
      this.kx = U.damp(this.kx, 0, 3.5, dt); this.kz = U.damp(this.kz, 0, 3.5, dt);
      this.x += (this.vx + this.kx) * dt; this.z += (this.vz + this.kz) * dt;

      const g = 32 * Math.sqrt(s);
      if (I.consume('jump') && this.onGround && this.stunT <= 0) { this.vy = 12 * Math.pow(s, 0.75); this.onGround = false; BC.Audio.play('jump'); }
      if (this.slamPending && !this.onGround && this.vy < 0) this.vy = Math.min(this.vy, -42 * Math.sqrt(s));
      if (!this.onGround || this.vy > 0) { this.vy -= g * dt; this.y += this.vy * dt; }
      if (this.y <= 0) {
        if (!this.onGround) {
          this.rig.squash = U.clamp(-this.vy * 0.018 / Math.sqrt(s), 0.08, 0.4); BC.Audio.play('land');
          if (this.slamPending) this.doSlam();
        }
        this.y = 0; this.vy = 0; this.onGround = true;
      } else this.onGround = false;

      BC.City.collide(this, this.radius(), c => this.tryDestroy(c));
      if (this.dashT > 0) this.dashHits();
      if ((I.held.eat || I.consume('eat')) && this.eatCD <= 0) { this.chomp(); this.eatCD = 0.24; }
      if (I.consume('abil')) this.useAbility();
      if (I.consume('swap')) this.swapAbility();
      if (I.consume('dodge') && this.dodgeT <= 0 && this.dodgeCD <= 0 && this.onGround) {
        this.dodgeT = 0.45; this.invT = Math.max(this.invT, 0.5); this.dodgeCD = 0.9; BC.Audio.play('dash');
      }
      if (this.suckT > 0) this.suck(dt);
      this.updateProj(dt);
      this.nearCar = s < 2.6 ? BC.Veh.nearest(this.x, this.z, 2.4) : null;
      if (this.speedT > 0 && mag > 0.3 && Math.random() < 0.6) BC.FX.burst(this.x, 0.3 * s, this.z, 1, ['#ffd23f', '#ffffff'], 1.5 * s, 0.15 * s, 0.4, 0);
      this.syncRig(dt);
    },
    syncRig(dt) {
      const R = this.rig;
      R.root.position.set(this.x, this.y, this.z); R.root.rotation.y = this.yaw; R.scaler.scale.setScalar(this.scale);
      R.root.visible = !this.driving;
      const sp = Math.hypot(this.vx || 0, this.vz || 0) / Math.max(0.1, this.baseSpeed());
      R.animate(dt, {
        spd: U.clamp(sp, 0, 1), air: !this.onGround, vyN: (this.vy || 0) / (12 * Math.pow(this.scale, 0.75)),
        chomp: this.chompT > 0 ? 1 - this.chompT / 0.25 : 0, roll: this.dodgeT > 0 ? 1 - this.dodgeT / 0.45 : -1, dizzy: this.stunT > 0,
      });
      const b = this.bubble; b.visible = this.shieldT > 0 && this.alive && !this.driving;
      if (b.visible) {
        b.position.set(this.x, this.y + this.scale, this.z); b.scale.setScalar(1.35 * this.scale);
        b.material.opacity = this.shieldT < 2 ? 0.12 + 0.15 * Math.abs(Math.sin(this.shieldT * 12)) : 0.25;
      }
    },

    chomp() {
      this.chompT = 0.25;
      const s = this.scale, range = this.radius() + 0.95 * s * (1 + 0.15 * BC.Save.d.skills.jaw);
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), cand = [];
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly) continue;
        const dx = n.x - this.x, dz = n.z - this.z, d = Math.hypot(dx, dz);
        if (d > range + 0.42 * n.scale) continue;
        if (d > 0.6 * s && (dx * fx + dz * fz) / d < -0.25) continue;
        cand.push([d, n]);
      }
      cand.sort((a, b) => a[0] - b[0]);
      let k = 1 + Math.floor(s / 4), ate = false, big = null;
      for (const [, n] of cand) { if (k <= 0) break; if (BC.NPC.canEat(n)) { BC.NPC.eat(n); k--; ate = true; } else if (!big) big = n; }
      const B = BC.Boss;
      if (B.active && B.canEat() && Math.hypot(B.x - this.x, B.z - this.z) < range + B.radius()) { B.eaten(); ate = true; }
      if (!ate) {
        if (big && this.tooBigT <= 0) { BC.FX.text(big.x, big.y + big.scale * 2.3, big.z, 'TROP GROS !', 'red'); BC.Audio.play('bonk'); this.tooBigT = 1; }
        else BC.Audio.play('miss');
      }
    },
    onEat(n, how) {
      const sk = BC.Save.d.skills, run = BC.Game.run;
      this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 2.2;
      if (run) run.maxCombo = Math.max(run.maxCombo, this.combo);
      const mul = (1 + 0.1 * sk.appetite) * (BC.Quest.happy ? 2 : 1) * (1 + Math.min(this.combo - 1, 10) * 0.04);
      const dm = n.mass * 0.42 * mul * (how === 'roadkill' ? 0.7 : 1);
      this.grow(dm);
      this.addCoins(1 + Math.floor(this.stage / 2) + (n.golden ? 50 : 0));
      const st = BC.Save.d.stats; st.eaten++;
      if (n.golden) { st.golden++; BC.Daily.bump('golden', 1); BC.UI.banner('ZIZI DORÉ DÉVORÉ !', '+50 pièces'); BC.Audio.play('coin'); }
      if (how === 'roadkill') { st.roadkill++; BC.Daily.bump('roadkill', 1); }
      if (run) run.eaten++;
      BC.Daily.bump('eat', 1); BC.Daily.bump('combo', this.combo);
      BC.Prog.addXP(2 + (n.golden ? 25 : 0));
      BC.Quest.onEat(n, this.combo);
      if (how !== 'roadkill') {
        const V = BC.NPC_V[n.v], mp = this.mouthPos();
        BC.FX.text(mp.x, mp.y + this.scale * 0.9, mp.z, U.pick(WORDS) + ' +' + U.fmt(dm), 'green');
        BC.FX.burst(mp.x, mp.y, mp.z, 10, [V.skin, V.tip, '#ffffff', '#ffd23f'], 5 * Math.sqrt(this.scale), 0.06 + 0.1 * n.scale, 0.6);
        BC.Audio.play('eat', U.clamp(1.3 / Math.pow(n.scale, 0.3), 0.5, 1.6));
      }
      BC.Prog.checkAch(run);
    },
    grow(dm) {
      this.mass += dm; const run = BC.Game.run;
      if (run) run.maxMass = Math.max(run.maxMass, this.mass);
      const st = BC.stageOf(Math.cbrt(this.mass));
      if (st > this.stage) {
        this.stage = st; if (run) run.stage = Math.max(run.stage, st);
        this.rig.setStage(st); BC.UI.banner('ÉVOLUTION !', BC.STAGES[st].name); BC.Audio.play('evolve');
        const s = Math.cbrt(this.mass);
        BC.FX.burst(this.x, s, this.z, 40, ['#ff4f9a', '#ffd23f', '#5ec8ff', '#ffffff'], 12 * Math.sqrt(s), 0.25 * s, 1.2);
        BC.FX.ring(this.x, this.z, 5 * s, 0xffd23f);
        BC.Prog.checkAch(run);
      }
      BC.Boss.check(this.mass);
    },
    hurt(frac, kx = 0, kz = 0) {
      if (this.invT > 0 || this.shieldT > 0 || !this.alive) return false;
      this.mass = Math.max(0.8, this.mass * (1 - frac));
      this.knock(kx, kz, 0.5); this.invT = 1.2;
      BC.Audio.play('hurt'); BC.FX.shake = 0.8;
      BC.FX.text(this.x, this.y + this.scale * 2.4, this.z, '-' + Math.round(frac * 100) + ' %', 'red');
      return true;
    },
    knock(kx, kz, stun) { this.kx += kx; this.kz += kz; this.stunT = Math.max(this.stunT, stun || 0); if (this.onGround) { this.vy = 5 * Math.sqrt(this.scale); this.onGround = false; } },
    hitBy(n) {
      if (this.invT > 0 || !this.alive) return;
      if (this.shieldT > 0) {
        const dx = n.x - this.x, dz = n.z - this.z, d = Math.hypot(dx, dz) || 1;
        BC.NPC.stunHit(n, dx / d, dz / d, 12, 1.5); BC.FX.text(n.x, n.y + n.scale * 2.2, n.z, 'BOING !', 'blue'); BC.Audio.play('bonk'); this.invT = 0.4;
        return;
      }
      this.die(n);
    },
    die(n) {
      this.alive = false; this.deathT = 1.2; this.killer = n; this.driving = null;
      if (BC.Game.run) BC.Game.run.killer = BC.NPC_V[n.v] ? BC.NPC_V[n.v].name : 'un inconnu';
      BC.FX.text(this.x, this.y + this.scale * 2.5, this.z, 'CROQUÉ !', 'red'); BC.Audio.play('hurt'); BC.FX.shake = 1;
      BC.FX.burst(this.x, this.scale, this.z, 20, ['#ff4f9a', '#ffffff'], 6, 0.15 * this.scale, 0.8);
    },
    tryDestroy(c) {
      const s = this.scale * (this.dashT > 0 ? 1.3 : 1);
      if ((c.kind === 'prop' || c.kind === 'bld') && s >= c.ref.minS) {
        if (c.kind === 'prop') BC.City.destroyProp(c.ref, this.x, this.z); else BC.City.destroyBuilding(c.ref, this.x, this.z);
        this.onDestroy(c.ref); return true;
      }
      return false;
    },
    onDestroy(ref) {
      const st = BC.Save.d.stats, run = BC.Game.run; st.destroyed++;
      if (ref.kind === 'tower') st.towers++;
      if (run) run.destroyed++;
      const g = ref.mass * (1 + 0.1 * BC.Save.d.skills.appetite);
      this.grow(g);
      this.addCoins(ref.kind === 'tower' ? 25 : ref.kind === 'shop' ? 8 : ref.kind === 'house' ? 5 : 1);
      BC.Daily.bump('destroy', 1); BC.Quest.onDestroy();
      BC.Prog.addXP(ref.kind === 'tower' ? 30 : ref.kind === 'house' || ref.kind === 'shop' ? 8 : 1);
      BC.FX.text(ref.x, Math.max(2, this.scale * 2.4), ref.z, '+' + U.fmt(g), 'yellow');
      BC.Prog.checkAch(run);
    },

    /* ---------- Capacités spéciales ---------- */
    useAbility() {
      const key = BC.Save.d.ability;
      if (!BC.Prog.unlocked().includes(key)) return;
      if ((this.cds[key] || 0) > 0) { BC.Audio.play('miss'); return; }
      const s = this.scale; let ok = true;
      if (key === 'dash') {
        this.dashT = 0.35; this.invT = Math.max(this.invT, 0.4); this.dashHit.clear(); BC.Audio.play('dash');
        BC.FX.burst(this.x, 0.4 * s, this.z, 10, ['#ffffff', '#5ec8ff'], 4 * s, 0.2 * s, 0.4, 0);
      } else if (key === 'mayo') this.fireMayo();
      else if (key === 'suck') { this.suckT = 4; BC.Audio.play('suck'); BC.FX.text(this.x, this.y + s * 2.6, this.z, 'SLUUURP !', 'blue'); BC.FX.ring(this.x, this.z, 9 * s, 0x5ec8ff, 1); }
      else if (key === 'slam') {
        if (this.slamPending) ok = false;
        else { this.slamPending = true; if (this.onGround) { this.vy = 15 * Math.pow(s, 0.75); this.onGround = false; } BC.Audio.play('jump'); }
      }
      if (ok) { this.cds[key] = BC.ABIL[key].cd * (1 - 0.08 * BC.Save.d.skills.cool); BC.Daily.bump('ability', 1); }
    },
    swapAbility() {
      const u = BC.Prog.unlocked(), S = BC.Save.d;
      S.ability = u[(u.indexOf(S.ability) + 1) % u.length]; BC.Save.dirty = true; BC.Audio.play('click');
      BC.FX.text(this.x, this.y + this.scale * 2.6, this.z, BC.ABIL[S.ability].name, 'blue');
    },
    dashHits() {
      const pr = this.radius() * 1.3;
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly || this.dashHit.has(n)) continue;
        const dx = n.x - this.x, dz = n.z - this.z, rr = pr + 0.42 * n.scale;
        if (dx * dx + dz * dz > rr * rr) continue;
        this.dashHit.add(n);
        if (BC.NPC.canEat(n)) BC.NPC.eat(n);
        else {
          const d = Math.hypot(dx, dz) || 1; BC.NPC.stunHit(n, dx / d, dz / d, 14 * Math.sqrt(this.scale), 1.6);
          BC.FX.text(n.x, n.y + 2.2 * n.scale, n.z, 'PAF !', 'yellow'); BC.Audio.play('bonk');
        }
      }
      const B = BC.Boss;
      if (B.active && !this.dashHit.has(B) && Math.hypot(B.x - this.x, B.z - this.z) < pr + B.radius()) {
        this.dashHit.add(B); B.damage(7); this.dashT = 0;
        const dx = this.x - B.x, dz = this.z - B.z, d = Math.hypot(dx, dz) || 1; this.knock(dx / d * 14, dz / d * 14, 0.2);
      }
    },
    fireMayo() {
      const s = this.scale, rng = 40 * Math.pow(s, 0.6), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
      let tgt = null, best = 1e9;
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly || n.mass / this.mass < 0.8 || n.stun > 0.6) continue;
        const dx = n.x - this.x, dz = n.z - this.z, d = Math.hypot(dx, dz);
        if (d > rng || d < 0.1 || (dx * fx + dz * fz) / d < 0.72) continue;
        if (d < best) { best = d; tgt = { x: n.x, z: n.z, y: n.y + n.scale }; }
      }
      const B = BC.Boss;
      if (B.active && !B.ko) {
        const dx = B.x - this.x, dz = B.z - this.z, d = Math.hypot(dx, dz);
        if (d < rng * 1.4 && (dx * fx + dz * fz) / d > 0.6) tgt = { x: B.x, z: B.z, y: B.y + B.scale };
      }
      const p = this.proj.find(q => !q.alive); if (!p) return;
      const mp = this.mouthPos(), sp = 36 * Math.pow(s, 0.45);
      let dx = fx, dz = fz, vy = 2;
      if (tgt) {
        const tx = tgt.x - mp.x, tz = tgt.z - mp.z, d = Math.hypot(tx, tz) || 1, time = d / sp;
        dx = tx / d; dz = tz / d; vy = (tgt.y - mp.y) / time + 4.5 * time; this.yaw = Math.atan2(dx, dz);
      }
      Object.assign(p, { alive: true, x: mp.x, y: mp.y, z: mp.z, vx: dx * sp, vy, vz: dz * sp, t: 0, r: 0.3 * s });
      p.m.scale.setScalar(p.r); p.m.visible = true;
      BC.Audio.play('shoot'); BC.FX.burst(mp.x, mp.y, mp.z, 5, ['#fff1a8', '#ffffff'], 3 * s, 0.1 * s, 0.3);
    },
    updateProj(dt) {
      for (const p of this.proj) {
        if (!p.alive) continue;
        p.t += dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.m.position.set(p.x, p.y, p.z);
        const vl = Math.hypot(p.vx, p.vz) || 1; let hit = false;
        for (const n of BC.NPC.list) {
          if (!n.alive || n.eaten || n.fly) continue;
          const dx = n.x - p.x, dz = n.z - p.z, rr = 0.5 * n.scale + p.r;
          if (dx * dx + dz * dz < rr * rr && p.y < n.y + n.scale * 2.2 + p.r) {
            BC.NPC.stunHit(n, p.vx / vl, p.vz / vl, 8, 3.2); hit = true;
            BC.FX.text(n.x, n.y + n.scale * 2.4, n.z, 'SPLATCH !', 'yellow'); break;
          }
        }
        const B = BC.Boss;
        if (!hit && B.active && Math.hypot(B.x - p.x, B.z - p.z) < B.radius() * 1.2 + p.r && p.y < B.y + B.scale * 2.2) { B.damage(9); hit = true; }
        if (!hit && (p.y < 0 || p.t > 1.8 || BC.City.blocked(p.x, p.z, p.r))) hit = true;
        if (hit) {
          p.alive = false; p.m.visible = false;
          BC.FX.burst(p.x, Math.max(p.y, 0.2), p.z, 10, ['#fff1a8', '#ffe066', '#ffffff'], 5, p.r * 0.5, 0.6); BC.Audio.play('splat');
        }
      }
    },
    suck(dt) {
      this.suckT -= dt;
      const s = this.scale, R = 9 * s;
      for (const n of BC.NPC.list) {
        if (!BC.NPC.canEat(n)) continue;
        const dx = this.x - n.x, dz = this.z - n.z, d = Math.hypot(dx, dz) || 0.01;
        if (d > R) continue;
        const pull = 14 * s * dt * (1.6 - d / R);
        n.x += dx / d * pull; n.z += dz / d * pull; n.stun = Math.max(n.stun, 0.2);
        if (d < this.radius() + 0.5 * n.scale + 0.5 * s) BC.NPC.eat(n);
      }
      if (Math.random() < 0.7) {
        const a = Math.random() * 6.283, r = R * U.rand(0.4, 1);
        BC.FX.burst(this.x + Math.cos(a) * r, 0.4 * s, this.z + Math.sin(a) * r, 1, ['#ffffff', '#5ec8ff'], 1, 0.12 * s, 0.5, 0);
      }
    },
    doSlam() {
      this.slamPending = false;
      const s = this.scale, R = 7 * s;
      BC.FX.ring(this.x, this.z, R, 0xff4f9a, 0.7);
      BC.FX.burst(this.x, 0.3, this.z, 30, ['#e9dfcf', '#ffffff', '#ffd23f'], 10 * Math.sqrt(s), 0.22 * s, 0.9);
      BC.FX.shake = Math.min(1.3, 0.5 + s * 0.06); BC.Audio.play('slam');
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly) continue;
        const dx = n.x - this.x, dz = n.z - this.z, d = Math.hypot(dx, dz) || 0.01;
        if (d > R || n.mass / this.mass > 3) continue;
        BC.NPC.stunHit(n, dx / d, dz / d, 16 * Math.sqrt(s) * (1 - d / R) + 4, 2.6);
      }
      const L = BC.City.near(this.x, this.z, R + 10).slice();
      for (const c of L) {
        if (!c.alive || (c.kind !== 'prop' && c.kind !== 'bld')) continue;
        if (Math.hypot(c.x - this.x, c.z - this.z) > R + c.r) continue;
        if (c.kind === 'prop' && s * 1.6 >= c.ref.minS) { BC.City.destroyProp(c.ref, this.x, this.z); this.onDestroy(c.ref); }
        else if (c.kind === 'bld' && s * 1.25 >= c.ref.minS) { BC.City.destroyBuilding(c.ref, this.x, this.z); this.onDestroy(c.ref); }
      }
      for (const c of BC.Veh.list) {
        if ((c.mode === 'parked' || c.mode === 'traffic') && s >= 1.6 && Math.hypot(c.x - this.x, c.z - this.z) < R + c.r) BC.Veh.wreck(c);
      }
      const B = BC.Boss;
      if (B.active && Math.hypot(B.x - this.x, B.z - this.z) < R + B.radius()) B.damage(22);
    },
    toggleDrive() {
      if (this.driving) {
        const c = this.driving; BC.Veh.exit(c); this.driving = null;
        this.x = c.x - Math.cos(c.yaw) * (c.r + 1.2); this.z = c.z + Math.sin(c.yaw) * (c.r + 1.2);
        this.yaw = c.yaw; this.vx = this.vz = 0; this.rig.root.visible = true; BC.Audio.play('click');
        return;
      }
      if (this.nearCar) {
        const c = this.nearCar; BC.Veh.enter(c); this.driving = c; this.rig.root.visible = false;
        BC.Save.d.stats.drives++; BC.Prog.checkAch(BC.Game.run);
        BC.Audio.play('horn'); BC.FX.text(c.x, 3, c.z, 'VROUM !', 'pink');
      }
    },
  };
})(window.BC);
