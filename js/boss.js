/* BITE CITY — boss géants : charge, saut écrasant, phase K.O. pendant laquelle on peut les dévorer */
(function (BC) {
  'use strict';
  const U = BC.U;
  const DEFS = [
    { at: 16, name: 'CHIBRAX LE COSTAUD', skin: '#d64555', tip: '#8b1e3f', acc: ['crown', 'angry'], shoe: '#222222' },
    { at: 160, name: 'ZOBZILLA', skin: '#58b368', tip: '#1f6f3f', acc: ['mohawk', 'angry'], shoe: '#222222' },
    { at: 1400, name: 'MÉGA-BRAQUEMART SUPRÊME', skin: '#3a2a2a', tip: '#ff5a1f', acc: ['top', 'angry'], shoe: '#ff5a1f' },
  ];
  const B = BC.Boss = {
    active: false, next: 0, rig: null, x: 0, y: 0, z: 0, scale: 1, ko: false,
    init(scene) { this.scene = scene; },
    reset() { this.despawn(); this.next = 0; },
    despawn() { if (this.rig) { this.scene.remove(this.rig.root); this.rig = null; } this.active = false; if (BC.UI.el) BC.UI.bossBar(null); },
    check(pm) { if (!this.active && this.next < DEFS.length && pm >= DEFS[this.next].at && BC.Game.state === 'play') this.spawn(DEFS[this.next++]); },
    spawn(d) {
      const P = BC.Player; this.def = d;
      this.rig = BC.G.rig(d); this.scene.add(this.rig.root);
      this.mass = P.mass * 6; this.scale = Math.cbrt(this.mass);
      Object.assign(this, { hp: 100, ko: false, state: 'enter', t: 0, cd: 2, hurtCD: 0, yaw: 0, vy: 0, koT: 0 });
      const p = BC.City.randomPoint(P.x, P.z, 30 + P.scale * 4, 60 + P.scale * 6); this.x = p.x; this.z = p.z; this.y = 40 + this.scale * 10;
      this.active = true;
      BC.UI.banner('BOSS : ' + d.name, 'Étourdis-le (mayo, slam, turbo) puis croque-le !'); BC.Audio.play('boss'); BC.UI.bossBar(this);
    },
    radius() { return 0.45 * this.scale; },
    canEat() { return this.active && this.state !== 'enter' && (this.ko || this.mass / BC.Player.mass < 0.8); },
    damage(n) {
      if (!this.active || this.ko || this.state === 'enter') return;
      const m = this.state === 'tired' ? 2 : 1; this.hp -= n * m;
      BC.FX.text(this.x, this.y + this.scale * 2.4, this.z, '-' + Math.round(n * m) + (m > 1 ? ' CRITIQUE' : ''), 'red');
      this.rig.squash = 0.25; BC.Audio.play('bonk', 0.6);
      if (this.hp <= 0) { this.hp = 0; this.ko = true; this.koT = 12; this.state = 'ko'; this.y = 0; BC.UI.banner('K.O. !', 'Fonce le croquer !'); BC.Audio.play('level'); }
      BC.UI.bossBar(this);
    },
    eaten() {
      const P = BC.Player, st = BC.Save.d.stats;
      P.grow(this.mass * 0.25); P.addCoins(100); st.bosses++; BC.Daily.bump('boss', 1); BC.Prog.addXP(60);
      BC.FX.burst(this.x, this.scale, this.z, 60, [this.def.skin, this.def.tip, '#ffd23f', '#ffffff'], 14 * Math.sqrt(this.scale), 0.3 * this.scale, 1.4);
      BC.FX.text(this.x, this.scale * 2.5, this.z, 'GLOUUUPS !', 'green');
      BC.UI.banner('BOSS DÉVORÉ !', '+100 pièces'); BC.Audio.play('evolve');
      if (BC.Game.run) BC.Game.run.bosses++;
      this.despawn(); BC.Prog.checkAch(BC.Game.run);
    },
    stars() { if (Math.random() < 0.3) BC.FX.burst(this.x, this.y + this.scale * 2.3, this.z, 1, ['#ffe14d', '#ffffff'], 2 * this.scale, 0.12 * this.scale, 0.6, 0); },
    update(dt) {
      if (!this.active) return;
      const P = BC.Player, s = this.scale, R = this.rig;
      this.t += dt; this.cd -= dt; this.hurtCD -= dt;
      const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz) || 0.01;
      const bs = P.baseSpeed() / (P.speedT > 0 ? 1.55 : 1);
      let spd = 0, mvx = 0, mvz = 0;
      switch (this.state) {
        case 'enter':
          this.vy -= 40 * dt; this.y += this.vy * dt;
          if (this.y <= 0) { this.y = 0; this.vy = 0; this.state = 'walk'; BC.FX.ring(this.x, this.z, 6 * s, 0xff3b3b); BC.FX.shake = 1.2; BC.Audio.play('slam'); R.squash = 0.4; }
          break;
        case 'walk':
          spd = bs * 0.62; mvx = dx / d; mvz = dz / d;
          if (this.cd <= 0 && d < 10 + s * 5) {
            this.t = 0;
            if (Math.random() < 0.55) this.state = 'wind';
            else { this.state = 'jump'; this.vy = 16 * Math.sqrt(s); BC.Audio.play('jump'); }
          }
          break;
        case 'wind':
          this.yaw = U.turn(this.yaw, Math.atan2(dx, dz), 6 * dt); R.squash = 0.15;
          if (this.t > 0.8) { this.state = 'charge'; this.t = 0; this.cdir = [dx / d, dz / d]; BC.Audio.play('dash'); }
          break;
        case 'charge':
          spd = bs * 2.2; mvx = this.cdir[0]; mvz = this.cdir[1];
          if (Math.random() < 0.5) BC.FX.burst(this.x, 0.3, this.z, 1, ['#e9dfcf'], 3, 0.3 * s, 0.5);
          if (this.t > 1.1) { this.state = 'tired'; this.t = 0; }
          break;
        case 'jump':
          this.vy -= 30 * Math.sqrt(s) * dt; this.y += this.vy * dt; spd = bs * 0.55; mvx = dx / d; mvz = dz / d;
          if (this.y <= 0) { this.y = 0; this.vy = 0; this.stomp(); this.state = 'tired'; this.t = 0.6; }
          break;
        case 'tired':
          this.stars();
          if (this.t > 2.2) { this.state = 'walk'; this.cd = U.rand(1.5, 3); }
          break;
        case 'ko':
          this.stars(); this.koT -= dt;
          if (this.koT <= 0) { this.ko = false; this.hp = 35; this.state = 'walk'; BC.UI.bossBar(this); BC.UI.toast('Le boss se relève !', this.def.name); }
          break;
      }
      if (spd > 0) {
        if (this.state === 'charge') this.yaw = Math.atan2(mvx, mvz); else this.yaw = U.turn(this.yaw, Math.atan2(mvx, mvz), 5 * dt);
        this.x += mvx * spd * dt; this.z += mvz * spd * dt;
      }
      BC.City.collide(this, this.radius(), c => {
        if (c.kind === 'prop' || (c.kind === 'bld' && s >= c.ref.minS)) {
          if (c.kind === 'prop') BC.City.destroyProp(c.ref, this.x, this.z); else BC.City.destroyBuilding(c.ref, this.x, this.z);
          return true;
        }
        return false;
      });
      if (P.alive && !P.driving && this.state !== 'enter' && this.state !== 'ko' && this.hurtCD <= 0 && d < this.radius() + P.radius() && Math.abs(P.y - this.y) < s * 1.5) {
        if (P.shieldT > 0) { this.state = 'tired'; this.t = 0; BC.FX.text(this.x, s * 2.3, this.z, 'BOING !', 'blue'); BC.Audio.play('bonk'); }
        else P.hurt(this.state === 'charge' ? 0.25 : 0.12, dx / d * 22, dz / d * 22);
        this.hurtCD = 1;
      }
      R.root.position.set(this.x, this.y, this.z); R.root.rotation.y = this.yaw; R.scaler.scale.setScalar(s);
      R.animate(dt, { spd: spd > 0 ? Math.min(1, spd / (bs * 0.62)) : 0, air: this.y > 0.1, vyN: this.vy / 20, chomp: this.state === 'wind' ? 0.6 : 0, roll: -1, dizzy: this.state === 'ko' || this.state === 'tired' });
      if (this.state === 'ko') R.body.rotation.z = Math.sin(this.t * 3) * 0.25; else R.body.rotation.z = 0;
    },
    stomp() {
      const P = BC.Player, s = this.scale, R = 5.5 * s;
      BC.FX.ring(this.x, this.z, R, 0xff3b3b, 0.7); BC.FX.shake = 1; BC.Audio.play('slam'); this.rig.squash = 0.4;
      BC.FX.burst(this.x, 0.3, this.z, 24, ['#e9dfcf', '#ffffff'], 9 * Math.sqrt(s), 0.25 * s, 0.9);
      const dx = P.x - this.x, dz = P.z - this.z, d = Math.hypot(dx, dz) || 1;
      if (d < R && P.onGround && !P.driving) P.hurt(0.15, dx / d * 20, dz / d * 20);
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly) continue;
        const ex = n.x - this.x, ez = n.z - this.z, e = Math.hypot(ex, ez) || 1;
        if (e < R) BC.NPC.stunHit(n, ex / e, ez / e, 12, 2);
      }
    },
  };
})(window.BC);
