/* BITE CITY — effets : particules instanciées, ondes de choc, textes flottants, tremblement de caméra */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U;
  const FX = BC.FX = {
    shake: 0,
    init(scene) {
      this.cap = 480;
      this.mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial({ color: 0xffffff }), this.cap);
      this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.zero = new T.Matrix4().makeScale(0, 0, 0);
      const c = new T.Color(1, 1, 1);
      for (let i = 0; i < this.cap; i++) { this.mesh.setColorAt(i, c); this.mesh.setMatrixAt(i, this.zero); }
      scene.add(this.mesh);
      this.p = []; for (let i = 0; i < this.cap; i++) this.p.push({ life: 0 });
      this.ptr = 0;
      const rg = new T.RingGeometry(0.86, 1, 64); rg.rotateX(-Math.PI / 2);
      this.rings = [];
      for (let i = 0; i < 5; i++) {
        const m = new T.Mesh(rg, new T.MeshBasicMaterial({ color: 0xff4f9a, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide }));
        m.visible = false; scene.add(m); this.rings.push({ m, t: 0, life: 0, r: 1 });
      }
      const box = document.getElementById('floats'); this.floats = [];
      for (let i = 0; i < 14; i++) { const el = document.createElement('div'); el.className = 'float'; box.appendChild(el); this.floats.push({ el, life: 0 }); }
      this.v = new T.Vector3(); this.c = new T.Color(); this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.e = new T.Euler(); this.pv = new T.Vector3();
    },
    burst(x, y, z, n, colors, spd, size, life = 0.8, grav = -18) {
      for (let i = 0; i < n; i++) {
        const idx = this.ptr, p = this.p[idx]; this.ptr = (this.ptr + 1) % this.cap;
        const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), sp = spd * U.rand(0.35, 1);
        p.x = x; p.y = y; p.z = z;
        p.vx = Math.cos(a) * r * sp; p.vy = Math.abs(u) * sp + spd * 0.25; p.vz = Math.sin(a) * r * sp;
        p.life = p.max = life * U.rand(0.7, 1.2); p.size = size * U.rand(0.6, 1.3); p.g = grav; p.rot = Math.random() * 6;
        this.c.set(colors[i % colors.length]); this.mesh.setColorAt(idx, this.c);
      }
      this.mesh.instanceColor.needsUpdate = true;
    },
    text(x, y, z, str, cls = '') {
      let f = this.floats.find(o => o.life <= 0); if (!f) f = this.floats.reduce((a, b) => (a.life < b.life ? a : b));
      f.x = x; f.y = y; f.z = z; f.life = 1.1; f.el.textContent = str; f.el.className = 'float show ' + cls;
    },
    ring(x, z, r, color = 0xff4f9a, life = 0.6) {
      const o = this.rings.find(q => q.life <= 0) || this.rings[0];
      o.m.position.set(x, 0.15, z); o.m.material.color.set(color); o.r = r; o.t = 0; o.life = life; o.m.visible = true;
    },
    update(dt, cam) {
      const m = this.mesh;
      for (let i = 0; i < this.cap; i++) {
        const p = this.p[i]; if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) { m.setMatrixAt(i, this.zero); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += dt * 6;
        if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.35; p.vx *= 0.7; p.vz *= 0.7; }
        const k = p.life / p.max, s = p.size * Math.min(1, k * 2.5);
        this.e.set(p.rot, p.rot * 0.7, 0); this.q.setFromEuler(this.e);
        this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.s.set(s, s, s)); m.setMatrixAt(i, this.m);
      }
      m.instanceMatrix.needsUpdate = true;
      for (const o of this.rings) {
        if (o.life <= 0) continue;
        o.t += dt; const k = o.t / o.life;
        if (k >= 1) { o.life = 0; o.m.visible = false; continue; }
        const r = o.r * (0.2 + 0.8 * Math.sqrt(k)); o.m.scale.set(r, 1, r); o.m.material.opacity = 0.85 * (1 - k);
      }
      const W = innerWidth, H = innerHeight;
      for (const f of this.floats) {
        if (f.life <= 0) continue;
        f.life -= dt;
        if (f.life <= 0) { f.el.className = 'float'; continue; }
        this.pv.set(f.x, f.y, f.z).project(cam);
        if (this.pv.z > 1) { f.el.style.opacity = 0; continue; }
        const sx = (this.pv.x + 1) / 2 * W, sy = (1 - this.pv.y) / 2 * H - (1.1 - f.life) * 50;
        const pop = f.life > 0.95 ? 1 + (f.life - 0.95) * 6 : 1;
        f.el.style.opacity = Math.min(1, f.life * 3);
        f.el.style.transform = `translate(${sx | 0}px,${sy | 0}px) translate(-50%,-50%) scale(${pop.toFixed(2)})`;
      }
      this.shake = Math.max(0, this.shake - dt * 2.2);
    },
  };
})(window.BC);
