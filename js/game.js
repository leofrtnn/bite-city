/* BITE CITY — boucle de jeu, caméra 3e personne, états (menu / partie / pause / fin), éclairage */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U;

  const Cam = BC.Cam = {
    yaw: Math.PI, pitch: 0.42, zoom: 1, lastDrag: -1e9, tgt: new T.Vector3(), first: true,
    drag(dx, dy) {
      const k = BC.Save.d.settings.sens;
      this.yaw -= dx * 0.0065 * k; this.pitch = U.clamp(this.pitch + dy * 0.0045 * k, 0.08, 1.25); this.lastDrag = performance.now();
    },
    update(dt, cam) {
      const P = BC.Player; let s = P.scale, ty = P.y;
      if (P.driving) {
        s = Math.max(s, 1.7); ty = 0;
        if (performance.now() - this.lastDrag > 1500 && Math.abs(P.driving.speed) > 3) this.yaw += U.angDiff(this.yaw, P.driving.yaw + Math.PI) * (1 - Math.exp(-2.2 * dt));
      }
      const D = (5.2 + s * 3.7) * this.zoom * (P.driving ? 1.25 : 1);
      const tx = P.x, tz = P.z, th = ty + 1.25 * s;
      if (this.first) { this.tgt.set(tx, th, tz); this.first = false; }
      else { this.tgt.x = U.damp(this.tgt.x, tx, 12, dt); this.tgt.y = U.damp(this.tgt.y, th, 6, dt); this.tgt.z = U.damp(this.tgt.z, tz, 12, dt); }
      const cp = Math.cos(this.pitch);
      cam.position.set(this.tgt.x + Math.sin(this.yaw) * cp * D, this.tgt.y + Math.sin(this.pitch) * D, this.tgt.z + Math.cos(this.yaw) * cp * D);
      if (cam.position.y < 0.6) cam.position.y = 0.6;
      const sh = BC.FX.shake;
      if (sh > 0) { const a = sh * 0.35 * Math.sqrt(s); cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a; cam.position.z += (Math.random() - 0.5) * a; }
      cam.lookAt(this.tgt);
    },
  };

  const G = BC.Game = {
    state: 'loading', run: null, t: 0, saveT: 0,
    async init() {
      const prog = document.getElementById('ldTxt');
      try {
        BC.Save.load(); BC.Audio.on = BC.Save.d.settings.sound;
        const r = this.renderer = BC.renderer = new T.WebGLRenderer({ canvas: document.getElementById('c'), antialias: !U.isMobile, powerPreference: 'high-performance' });
        r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
        const sc = this.scene = new T.Scene();
        sc.background = new T.Color('#8fd8ff'); sc.fog = new T.Fog('#bfe9ff', 140, 460);
        this.camera = new T.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1500);
        sc.add(new T.HemisphereLight('#d6f1ff', '#7ccf5b', 0.78));
        const sun = this.sun = new T.DirectionalLight('#fff3dc', 0.85);
        sun.castShadow = true; sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.06; sc.add(sun); sc.add(sun.target);
        this.applyQuality();
        prog.textContent = 'Chargement des polices…';
        if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load('64px "Luckiest Guy"'), new Promise(res => setTimeout(res, 2000))]).catch(() => {});
        prog.textContent = 'Construction de la ville…';
        await new Promise(res => setTimeout(res, 20));
        BC.City.build(sc); BC.FX.init(sc); BC.NPC.init(sc); BC.Veh.init(sc); BC.Pickups.init(sc);
        BC.Player.init(sc); BC.Boss.init(sc); BC.Quest.init(sc); BC.Input.init(); BC.UI.init();
        BC.Daily.ensure();
        this.toMenu();
        addEventListener('resize', () => this.resize());
        document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'play') this.togglePause(); BC.Save.save(); } });
        addEventListener('pagehide', () => BC.Save.save());
        this.resize();
        document.getElementById('loading').classList.add('hidden');
        this.last = performance.now();
        const loop = now => { requestAnimationFrame(loop); const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000)); this.last = now; this.frame(dt); };
        requestAnimationFrame(loop);
      } catch (err) {
        prog.textContent = 'Oups, le jeu n’a pas pu démarrer : ' + (err && err.message ? err.message : err);
        console.error(err);
      }
    },
    applyQuality() {
      const hi = BC.Save.d.settings.quality === 'high', r = this.renderer;
      r.setPixelRatio(Math.min(devicePixelRatio || 1, hi ? 2 : 1.25));
      const sz = hi ? 2048 : 1024;
      BC.NPC.meshes && BC.NPC.meshes.forEach(m => { m.castShadow = hi; });
      if (this.sun.shadow.mapSize.x !== sz) { this.sun.shadow.mapSize.set(sz, sz); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
      this.resize();
    },
    resize() { this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(innerWidth, innerHeight); },
    newRun() {
      const P = BC.Player;
      return { t: 0, eaten: 0, destroyed: 0, coins: 0, maxMass: P.mass, stage: P.stage, maxCombo: 0, bosses: 0, quests: 0, killer: '' };
    },
    resetWorld() {
      BC.City.restore(); BC.Veh.reset(); BC.Pickups.reset(); BC.Boss.reset(); BC.Quest.reset();
      BC.Player.reset(); BC.NPC.resetAll(); BC.Input.clearAll();
      Cam.first = true;
    },
    start() {
      BC.Audio.init();
      this.resetWorld();
      this.run = this.newRun();
      BC.Save.d.stats.runs++; BC.Save.save();
      Cam.yaw = Math.PI; Cam.pitch = 0.42; Cam.zoom = 1;
      this.state = 'play'; BC.UI.showPlay();
      BC.UI.banner('BITE CITY', 'Anneau vert = croquable · rouge = fuis !');
    },
    over(quit) {
      if (this.state === 'over' || !this.run) return;
      const r = this.run, S = BC.Save.d, cm = BC.cm(Math.cbrt(r.maxMass));
      S.stats.time += r.t;
      const record = cm > S.best + 0.01; if (record) S.best = cm;
      S.runs.push({ cm: Math.round(cm * 10) / 10, d: Date.now() }); S.runs.sort((a, b) => b.cm - a.cm); S.runs = S.runs.slice(0, 10);
      BC.Prog.checkAch(r); BC.Save.save();
      this.state = 'over'; BC.Audio.play('over'); BC.Boss.despawn();
      if (BC.Player.driving) { BC.Veh.exit(BC.Player.driving); BC.Player.driving = null; }
      BC.UI.showOver(Object.assign({}, r, { cm, record, quit: !!quit, killer: r.killer || 'un plus gros que toi' }));
    },
    quit() { BC.UI.showPause(false); this.state = 'play'; this.over(true); },
    togglePause() {
      if (this.state === 'play') { this.state = 'pause'; BC.UI.showPause(true); BC.Input.clearAll(); BC.Save.save(); }
      else if (this.state === 'pause') { this.state = 'play'; BC.UI.showPause(false); this.last = performance.now(); }
    },
    toMenu() {
      this.state = 'menu'; this.run = null;
      this.resetWorld();
      Cam.zoom = 1.25; Cam.pitch = 0.3;
      BC.UI.showMenu();
    },
    frame(dt) {
      this.t += dt; BC.Input.update();
      const st = this.state, live = st === 'play';
      if (live) {
        this.run.t += dt;
        BC.Player.update(dt); BC.Quest.update(dt); BC.Boss.update(dt);
        this.saveT += dt; if (this.saveT > 8) { this.saveT = 0; if (BC.Save.dirty) BC.Save.save(); }
      } else if (st === 'menu') { Cam.yaw += dt * 0.12; BC.Player.syncRig(dt); }
      if (st !== 'pause') {
        BC.NPC.update(dt, live); BC.Veh.update(dt, live); BC.Pickups.update(dt, live);
        BC.City.update(dt); BC.FX.update(dt, this.camera);
      }
      Cam.update(dt, this.camera);
      const P = BC.Player, s = P.scale, ext = Math.round(18 + s * 9);
      this.sun.position.set(P.x + 50, 90 + s * 4, P.z + 30); this.sun.target.position.set(P.x, 0, P.z); this.sun.target.updateMatrixWorld();
      if (ext !== this.shExt) {
        const c = this.sun.shadow.camera; c.left = c.bottom = -ext; c.right = c.top = ext; c.near = 1; c.far = 260 + s * 10; c.updateProjectionMatrix(); this.shExt = ext;
      }
      this.scene.fog.near = 120 + s * 8; this.scene.fog.far = 420 + s * 25;
      this.renderer.render(this.scene, this.camera);
      if (live) BC.UI.frame(dt);
    },
  };
  G.init();
})(window.BC);
