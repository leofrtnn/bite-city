/* BITE CITY — génération de la ville : quartiers, routes, bâtiments et décor destructibles, collisions */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U, G = BC.G, M = G.M, CFG = BC.CFG;
  /* H = maisons, S = commerces, T = tours, K = parc, Q = grande place */
  const LAYOUT = ['HHSSHK', 'HSTTSH', 'STQTTS', 'STTTTS', 'HSTKSH', 'KHSSHH'];
  const DNAME = { H: 'Quartier des Bourses', S: 'Rue du Commerce', T: 'Centre-Zgeg', K: 'Parc des Glands', Q: 'Place du Gland' };
  const RNAME = ['du Zob', 'de la Teub', 'du Chibre', 'Popaul', 'du Braquemart', 'de la Quéquette', 'du Zgeg'];
  const SHOPS = [['BURGER GLAND', '#ff6b3d'], ['PHARMACIE VIAGRAND', '#1f9d5c'], ['KEBAB CHEZ ZGEG', '#e89a00'], ['BAR LE GROS ZOB', '#e63973'],
    ['BANQUE DES BOURSES', '#2a6fdb'], ['ZIZI COIFFURE', '#ff5fa2'], ['PIZZA CHIBRE', '#e63946'], ['SUSHI TEUB', '#118ab2'],
    ['SALLE LE GOURDIN', '#ef476f'], ['CINÉ BRAQUEMART', '#3d348b'], ['BOULANGERIE LA BAGUETTE', '#b5651d'], ['GLACES POPAUL', '#06a77d'],
    ['TACOS DU ZOB', '#f77f00'], ['SUPÉRETTE QUÉQUETTE', '#3a86ff'], ['TATOUAGE LE DARD', '#2b1630'], ['LAVERIE DU GLAND', '#00a6a6']];
  const PASTEL = ['#ffb3c7', '#ffd6a5', '#bde0fe', '#caffbf', '#fdffb6', '#ffc8dd', '#a0e7e5', '#ffadad', '#f1c0e8'];
  const TOWER = ['#ff8fab', '#9bd0ff', '#ffd166', '#7ee0b5', '#ffa37a', '#f5a6e6', '#8ecae6'];
  const TIPS = ['#ff4f9a', '#ff7b54', '#ff5d8f', '#e85d75', '#ff8fab', '#f15bb5'];
  const SECRETS = [{ id: 's1', x: -25, z: -18 }, { id: 's2', x: 141, z: -141 }, { id: 's3', x: 25, z: 75 }, { id: 's4', x: -141, z: 141 }, { id: 's5', x: -8.5, z: -58.5 }];
  const ZERO = new T.Matrix4().makeScale(0, 0, 0);

  const City = BC.City = {
    cols: [], grid: new Map(), buildings: [], props: [], pmesh: {}, secrets: [], blocks: [], debris: [], clouds: [],
    _tmp: [], _tc: [], stamp: 0,
    key: (cx, cz) => (cx + 60) * 1000 + (cz + 60),
    addCol(c) {
      c.alive = true; this.cols.push(c);
      const x0 = Math.floor((c.x - c.r) / 20), x1 = Math.floor((c.x + c.r) / 20), z0 = Math.floor((c.z - c.r) / 20), z1 = Math.floor((c.z + c.r) / 20);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const k = this.key(cx, cz); let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(c);
      }
      return c;
    },
    near(x, z, r, out = this._tmp) {
      out.length = 0; const st = ++this.stamp;
      const x0 = Math.floor((x - r) / 20), x1 = Math.floor((x + r) / 20), z0 = Math.floor((z - r) / 20), z1 = Math.floor((z + r) / 20);
      for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
        const a = this.grid.get(this.key(cx, cz)); if (!a) continue;
        for (let i = 0; i < a.length; i++) { const c = a[i]; if (c._s !== st) { c._s = st; out.push(c); } }
      }
      return out;
    },
    /* Repousse l'entité o (x,z) hors des obstacles. onHit(c) peut "consommer" l'obstacle (destruction) en renvoyant true. */
    collide(o, r, onHit) {
      const L = this.near(o.x, o.z, r, this._tc); let hit = null;
      for (let i = 0; i < L.length; i++) {
        const c = L[i]; if (!c.alive) continue;
        const dx = o.x - c.x, dz = o.z - c.z, rr = r + c.r, d2 = dx * dx + dz * dz;
        if (d2 >= rr * rr) continue;
        if (onHit && onHit(c)) continue;
        const d = Math.sqrt(d2) || 0.001, push = rr - d;
        o.x += dx / d * push; o.z += dz / d * push; hit = c;
      }
      const B = CFG.BOUND;
      if (o.x < -B) o.x = -B; else if (o.x > B) o.x = B;
      if (o.z < -B) o.z = -B; else if (o.z > B) o.z = B;
      return hit;
    },
    blocked(x, z, r) {
      const L = this.near(x, z, r);
      for (const c of L) if (c.alive && Math.hypot(x - c.x, z - c.z) < r + c.r) return true;
      return false;
    },
    randomPoint(px, pz, minD, maxD = 1e9) {
      for (let i = 0; i < 50; i++) {
        let x, z;
        if (maxD < 200) { const a = Math.random() * 6.283, d = U.rand(minD, maxD); x = px + Math.cos(a) * d; z = pz + Math.sin(a) * d; }
        else { x = U.rand(-150, 150); z = U.rand(-150, 150); }
        if (Math.abs(x) > 152 || Math.abs(z) > 152) continue;
        const d = Math.hypot(x - px, z - pz); if (d < minD) continue;
        if (this.blocked(x, z, 2)) continue;
        return { x, z };
      }
      return { x: U.rand(-140, 140), z: U.rand(-140, 140) };
    },
    district(x, z) {
      const i = Math.floor((x + 150) / 50), j = Math.floor((z + 150) / 50);
      if (i >= 0 && i < 6 && j >= 0 && j < 6) {
        const bx = CFG.blockC(i), bz = CFG.blockC(j);
        if (Math.abs(x - bx) < 18 && Math.abs(z - bz) < 18) return DNAME[LAYOUT[j][i]];
      }
      const ri = U.clamp(Math.round((x + 150) / 50), 0, 6), rj = U.clamp(Math.round((z + 150) / 50), 0, 6);
      if (Math.abs(x - CFG.roadC(ri)) < 8) return 'Avenue ' + RNAME[ri];
      return 'Boulevard ' + RNAME[rj];
    },

    build(scene) {
      this.scene = scene;
      const rng = U.seeded(4242), R = (a, b) => a + rng() * (b - a), pk = a => a[Math.floor(rng() * a.length)];
      this.rng = rng; this.pk = pk;
      this.bmat = BC.toon({ vertexColors: true, map: this.winTex() });
      const ground = new T.Mesh(new T.PlaneGeometry(440, 440), new T.MeshLambertMaterial({ map: this.groundTex() }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
      const far = new T.Mesh(new T.PlaneGeometry(3000, 3000), new T.MeshLambertMaterial({ color: '#79c95a' }));
      far.rotation.x = -Math.PI / 2; far.position.y = -0.05; scene.add(far);

      const PD = { tree: [], lamp: [], hydrant: [] };
      const prop = (k, x, z, s = 1) => { if (Math.abs(x) < 156 && Math.abs(z) < 156) PD[k].push({ x, z, s, yaw: rng() * 6.283 }); };
      const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      const face = (sx, sz) => rng() < 0.5 ? (sx > 0 ? Math.PI / 2 : -Math.PI / 2) : (sz > 0 ? 0 : Math.PI);
      let shopI = 0;
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
        const type = LAYOUT[j][i], bx = CFG.blockC(i), bz = CFG.blockC(j);
        this.blocks.push({ i, j, type, x: bx, z: bz, name: DNAME[type] });
        if (type === 'H') {
          corners.forEach(([sx, sz]) => this.addBuilding('house', bx + sx * 8.5 + R(-1, 1), bz + sz * 8.5 + R(-1, 1), R(2.4, 3.1), R(3, 5.5), face(sx, sz)));
          prop('tree', bx + R(-1.5, 1.5), bz + R(-1.5, 1.5), R(0.8, 1.1));
        } else if (type === 'S') {
          corners.forEach(([sx, sz]) => this.addBuilding('shop', bx + sx * 8.6, bz + sz * 8.6, R(3.6, 4.1), R(4, 6), face(sx, sz), SHOPS[shopI++ % SHOPS.length]));
        } else if (type === 'T') {
          if (rng() < 0.4) this.addBuilding('tower', bx, bz, R(7, 8.3), R(42, 60), rng() * 6.28);
          else corners.forEach(([sx, sz]) => this.addBuilding('tower', bx + sx * 8.5, bz + sz * 8.5, R(3.8, 4.7), R(18, 40), rng() * 6.28));
        } else if (type === 'K') {
          for (let k = 0; k < 11; k++) { const a = rng() * 6.283, d = R(9, 15.5); prop('tree', bx + Math.cos(a) * d, bz + Math.sin(a) * d, R(0.8, 1.3)); }
        } else if (type === 'Q') {
          this.statue(bx, bz);
          for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.39; prop('lamp', bx + Math.cos(a) * 12.5, bz + Math.sin(a) * 12.5); }
        }
      }
      for (let i = 0; i <= 6; i++) for (let s = 0; s < 6; s++) {
        const c = CFG.roadC(i), m = CFG.blockC(s);
        const side = (i + s) % 2 ? 1 : -1;
        prop('lamp', c + side * 8.4, m + side * 7); prop('lamp', m - side * 7, c + side * 8.4);
      }
      for (let k = 0; k < 40; k++) {
        const i = Math.floor(rng() * 6), j = Math.floor(rng() * 6), side = Math.floor(rng() * 4), off = R(-12, 12);
        const bx = CFG.blockC(i), bz = CFG.blockC(j);
        const [x, z] = [[bx + off, bz - 16.2], [bx + off, bz + 16.2], [bx - 16.2, bz + off], [bx + 16.2, bz + off]][side];
        if (!this.blocked(x, z, 1)) prop('hydrant', x, z);
      }
      this.makeProps(PD);
      this.makeSecrets();
      this.scenery();
    },

    winTex() {
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
        const x = i * 64 + 16, y = j * 64 + 14;
        g.fillStyle = '#5b4a6b'; g.fillRect(x - 3, y - 3, 38, 42);
        g.fillStyle = (i + j) % 2 ? '#fff3a8' : '#8fd8ff'; g.fillRect(x, y, 32, 36);
        g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x + 3, y + 3, 8, 30);
      }
      const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
    },
    signTex(text, color) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = color; g.strokeStyle = '#ffffff'; g.lineWidth = 10;
      g.beginPath(); if (g.roundRect) g.roundRect(6, 6, 500, 116, 26); else g.rect(6, 6, 500, 116); g.fill(); g.stroke();
      let fs = 72; g.font = `${fs}px "Luckiest Guy", Impact, sans-serif`;
      while (g.measureText(text).width > 450 && fs > 24) { fs -= 3; g.font = `${fs}px "Luckiest Guy", Impact, sans-serif`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2b1630'; g.fillText(text, 259, 71); g.fillStyle = '#ffffff'; g.fillText(text, 256, 67);
      const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
    },
    groundTex() {
      const S = 2048, W = 440, k = S / W, c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), P = v => (v + W / 2) * k;
      g.fillStyle = '#79c95a'; g.fillRect(0, 0, S, S);
      for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,70,0,.07)'; g.fillRect(Math.random() * S, Math.random() * S, 4, 4); }
      g.fillStyle = '#e9dfcf'; g.fillRect(P(-158), P(-158), 316 * k, 316 * k);
      const rr = (x, z, w, h, r, col) => { g.fillStyle = col; g.beginPath(); if (g.roundRect) g.roundRect(P(x), P(z), w * k, h * k, r * k); else g.rect(P(x), P(z), w * k, h * k); g.fill(); };
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) {
        const t = LAYOUT[j][i], bx = CFG.blockC(i), bz = CFG.blockC(j);
        if (t === 'H') { rr(bx - 15, bz - 15, 30, 30, 3, '#a5e07f'); rr(bx - 1.5, bz - 15, 3, 30, 1, '#e9dfcf'); rr(bx - 15, bz - 1.5, 30, 3, 1, '#e9dfcf'); }
        if (t === 'S') { g.fillStyle = '#f3d6c4'; g.fillRect(P(bx - 16), P(bz - 16), 32 * k, 32 * k); g.strokeStyle = 'rgba(160,90,70,.25)'; g.lineWidth = 2;
          for (let q = -16; q <= 16; q += 2) { g.beginPath(); g.moveTo(P(bx + q), P(bz - 16)); g.lineTo(P(bx + q), P(bz + 16)); g.stroke(); g.beginPath(); g.moveTo(P(bx - 16), P(bz + q)); g.lineTo(P(bx + 16), P(bz + q)); g.stroke(); } }
        if (t === 'T') { g.fillStyle = '#d9d6cf'; g.fillRect(P(bx - 16), P(bz - 16), 32 * k, 32 * k); }
        if (t === 'K') { rr(bx - 17, bz - 17, 34, 34, 4, '#86d16a'); g.fillStyle = '#e9d8b4'; g.beginPath(); g.arc(P(bx), P(bz), 9 * k, 0, 7); g.fill();
          g.fillStyle = '#5ec8ff'; g.beginPath(); g.ellipse(P(bx), P(bz), 7 * k, 5.5 * k, 0, 0, 7); g.fill(); g.fillStyle = '#86d16a'; g.beginPath(); g.arc(P(bx), P(bz), 2 * k, 0, 7); g.fill(); }
        if (t === 'Q') { g.fillStyle = '#f7cfd2'; g.fillRect(P(bx - 17), P(bz - 17), 34 * k, 34 * k);
          for (let q = 15; q > 0; q -= 3) { g.fillStyle = q % 6 ? '#f3b9c0' : '#f9dde0'; g.beginPath(); g.arc(P(bx), P(bz), q * k, 0, 7); g.fill(); } }
      }
      g.fillStyle = '#4b4f5c';
      for (let i = 0; i <= 6; i++) { const c0 = CFG.roadC(i); g.fillRect(P(c0 - 7), P(-157), 14 * k, 314 * k); g.fillRect(P(-157), P(c0 - 7), 314 * k, 14 * k); }
      g.strokeStyle = '#ffd23f'; g.lineWidth = 0.35 * k; g.setLineDash([3 * k, 3 * k]);
      for (let i = 0; i <= 6; i++) for (let s = 0; s < 6; s++) {
        const c0 = CFG.roadC(i), a = CFG.roadC(s) + 8, b = CFG.roadC(s + 1) - 8;
        g.beginPath(); g.moveTo(P(c0), P(a)); g.lineTo(P(c0), P(b)); g.stroke();
        g.beginPath(); g.moveTo(P(a), P(c0)); g.lineTo(P(b), P(c0)); g.stroke();
      }
      g.setLineDash([]); g.fillStyle = '#ffffff';
      for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
        const cx = CFG.roadC(i), cz = CFG.roadC(j);
        for (let q = -6; q <= 5; q += 2) {
          g.fillRect(P(cx + q), P(cz - 10.5), 1 * k, 2.5 * k); g.fillRect(P(cx + q), P(cz + 8), 1 * k, 2.5 * k);
          g.fillRect(P(cx - 10.5), P(cz + q), 2.5 * k, 1 * k); g.fillRect(P(cx + 8), P(cz + q), 2.5 * k, 1 * k);
        }
      }
      const t = new T.CanvasTexture(c); t.anisotropy = BC.renderer.capabilities.getMaxAnisotropy(); return t;
    },

    addBuilding(kind, x, z, r, h, yaw, shop) {
      const pk = this.pk, skin = kind === 'tower' ? pk(TOWER) : pk(PASTEL), tip = pk(TIPS), P = [], Bx = G.P;
      const info = G.dick(P, { r, h, br: r * 0.82, bo: 0.72, skin, tip, uv: [Math.max(2, Math.round(2 * Math.PI * r / 3.2)), Math.max(1, Math.round(h / 3.4))] });
      if (kind === 'tower') {
        P.push({ g: Bx.BOX, m: M(0, 1.6, r * 0.62, 2.6, 3.2, r * 0.5), c: '#bde0fe' });
        P.push({ g: Bx.CYL8, m: M(0, info.top + 2, 0, 0.12, 4, 0.12), c: '#cfcfd8' }, { g: Bx.SPL, m: M(0, info.top + 4.1, 0, 0.4), c: '#ff3b3b' });
      } else {
        P.push({ g: Bx.BOX, m: M(0, 1.1, r * 0.55, 1.3, 2.2, r * 0.5), c: kind === 'shop' ? '#bde0fe' : '#7a4a2e' });
        P.push({ g: Bx.SPL, m: M(0.4, 1.1, r * 0.8 + 0.02, 0.09), c: '#ffd23f' });
      }
      const mesh = new T.Mesh(G.merge(P), this.bmat);
      mesh.position.set(x, 0, z); mesh.rotation.y = yaw; mesh.castShadow = mesh.receiveShadow = true; this.scene.add(mesh);
      if (shop) {
        const sign = new T.Mesh(new T.PlaneGeometry(r * 1.8, r * 0.45), new T.MeshBasicMaterial({ map: this.signTex(shop[0], shop[1]), transparent: true }));
        sign.position.set(0, info.by + 1.3, r + 0.12); mesh.add(sign);
      }
      const b = { kind, mesh, x, z, r, yaw, h: info.top, alive: true, fallT: -1,
        minS: kind === 'house' ? 3.2 : kind === 'shop' ? 4.2 : Math.max(6.5, h / 5.2),
        mass: kind === 'house' ? 6 : kind === 'shop' ? 10 : h * 2.2 };
      b.col = this.addCol({ x, z, r: r * 1.3, kind: 'bld', ref: b });
      this.buildings.push(b);
    },
    statue(x, z) {
      const P = [], Bx = G.P;
      P.push({ g: Bx.CYL, m: M(0, 1.1, 0, 4, 2.2, 4), c: '#efe6d6' }, { g: Bx.CYL, m: M(0, 2.3, 0, 3.4, 0.3, 3.4), c: '#d4c6ae' });
      G.dick(P, { y0: 2.4, r: 1.5, h: 7, br: 1.5, skin: '#ffcc33', tip: '#ffb000' });
      for (const sx of [-1, 1]) P.push({ g: Bx.BOX, m: M(sx * 0.6, 11.4, 1.6, 0.9, 0.5, 0.2), c: '#111018' });
      P.push({ g: Bx.BOX, m: M(0, 11.5, 1.65, 0.5, 0.12, 0.12), c: '#111018' });
      const m = new T.Mesh(G.merge(P), BC.mats.vc); m.position.set(x, 0, z); m.castShadow = m.receiveShadow = true; this.scene.add(m);
      this.addCol({ x, z, r: 4.3, kind: 'statue' });
    },
    makeProps(PD) {
      const geos = { tree: G.tree(), lamp: G.lamp(), hydrant: G.hydrant() };
      const meta = { tree: { r: 0.6, minS: 2.6, mass: 2.2 }, lamp: { r: 0.35, minS: 1.8, mass: 1.2 }, hydrant: { r: 0.35, minS: 1.3, mass: 0.6 } };
      const q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3();
      for (const kind in PD) {
        const L = PD[kind], im = new T.InstancedMesh(geos[kind], BC.mats.vc, L.length);
        im.castShadow = kind !== 'hydrant'; im.receiveShadow = true; this.scene.add(im); this.pmesh[kind] = im;
        L.forEach((o, idx) => {
          e.set(0, o.yaw, 0); q.setFromEuler(e);
          const mat = new T.Matrix4().compose(p.set(o.x, 0, o.z), q, s.set(o.s, o.s, o.s)); im.setMatrixAt(idx, mat);
          const it = { kind, idx, x: o.x, z: o.z, s: o.s, mat, alive: true, geo: geos[kind], minS: meta[kind].minS * o.s, mass: meta[kind].mass * o.s };
          it.col = this.addCol({ x: o.x, z: o.z, r: meta[kind].r * o.s, kind: 'prop', ref: it });
          this.props.push(it);
        });
        im.instanceMatrix.needsUpdate = true;
      }
    },
    makeSecrets() {
      const geo = G.statuette();
      SECRETS.forEach(s => {
        let x = s.x, z = s.z; if (this.blocked(x, z, 1)) { x += 4; z += 4; }
        const m = new T.Mesh(geo, BC.mats.vc); m.position.set(x, 0.3, z); m.scale.setScalar(0.8); m.castShadow = true; this.scene.add(m);
        this.secrets.push({ id: s.id, x, z, mesh: m });
      });
    },
    scenery() {
      const sc = this.scene, rng = this.rng;
      const hillM = [BC.toon({ color: '#6cc35a' }), BC.toon({ color: '#5fb64f' }), BC.toon({ color: '#7fd06a' })];
      for (let k = 0; k < 36; k++) {
        const a = k / 36 * 6.283 + rng() * 0.1, d = 205 + rng() * 30, r = 28 + rng() * 22;
        const h = new T.Mesh(G.P.SPL, hillM[k % 3]); h.scale.set(r, r * (0.45 + rng() * 0.25), r); h.position.set(Math.cos(a) * d, -2, Math.sin(a) * d); h.receiveShadow = true; sc.add(h);
      }
      for (let k = 0; k < 8; k++) {
        const a = k / 8 * 6.283 + 0.3, d = 330 + rng() * 90, P = [];
        G.dick(P, { r: 14 + rng() * 8, h: 40 + rng() * 45, br: 18, skin: '#93b98c', tip: '#b8d4ae' });
        const m = new T.Mesh(G.merge(P), BC.mats.vc); m.position.set(Math.cos(a) * d, -4, Math.sin(a) * d); sc.add(m);
      }
      const c = document.createElement('canvas'); c.width = 1024; c.height = 220; const g = c.getContext('2d');
      g.font = '180px "Luckiest Guy", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = 22; g.strokeStyle = '#ff4f9a'; g.strokeText('BITE CITY', 512, 118); g.fillStyle = '#ffffff'; g.fillText('BITE CITY', 512, 118);
      const sign = new T.Mesh(new T.PlaneGeometry(90, 19.3), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, fog: false }));
      sign.position.set(0, 17, -206); sc.add(sign);
      const cloudG = []; for (let k = 0; k < 3; k++) {
        const P = []; G.dick(P, { r: 3 + k, h: 9 + k * 3, br: 3.4 + k, skin: '#ffffff', tip: '#fff0f6' });
        P.push({ g: G.P.SPL, m: M(2.5, 6, 2, 4) , c: '#ffffff' }, { g: G.P.SPL, m: M(-2.5, 9, -1.5, 3.5), c: '#ffffff' });
        cloudG.push(G.merge(P, new T.Matrix4().makeRotationZ(-Math.PI / 2)));
      }
      const cm = BC.toon({ vertexColors: true, fog: false });
      for (let k = 0; k < 10; k++) {
        const m = new T.Mesh(cloudG[k % 3], cm); m.position.set(U.rand(-350, 350), U.rand(95, 135), U.rand(-350, 350)); m.rotation.y = U.rand(-0.4, 0.4);
        m.userData.v = U.rand(2, 5); sc.add(m); this.clouds.push(m);
      }
    },

    destroyProp(it, sx, sz) {
      if (!it.alive) return;
      it.alive = false; it.col.alive = false;
      const im = this.pmesh[it.kind]; im.setMatrixAt(it.idx, ZERO); im.instanceMatrix.needsUpdate = true;
      const m = new T.Mesh(it.geo, BC.mats.vc); m.applyMatrix4(it.mat); m.castShadow = true; this.scene.add(m);
      const dx = it.x - sx, dz = it.z - sz, d = Math.hypot(dx, dz) || 1;
      this.debris.push({ m, vx: dx / d * U.rand(8, 14), vy: U.rand(8, 13), vz: dz / d * U.rand(8, 14), sx: U.rand(-6, 6), sz: U.rand(-6, 6), t: 0 });
      BC.FX.burst(it.x, 1, it.z, 8, it.kind === 'tree' ? ['#4cc26a', '#8a5a35'] : it.kind === 'lamp' ? ['#fff2a8', '#5b6170'] : ['#e63946', '#5ec8ff', '#ffffff'], 6, 0.18, 0.7);
      BC.Audio.play('bonk', 0.8);
    },
    destroyBuilding(b, sx, sz) {
      if (!b.alive) return;
      b.alive = false; b.col.alive = false; b.fallT = 0;
      const dx = b.x - sx, dz = b.z - sz, d = Math.hypot(dx, dz) || 1;
      b.axis = new T.Vector3(dz / d, 0, -dx / d);
      BC.FX.burst(b.x, 2, b.z, 30, ['#e9dfcf', '#ffffff', '#cfc6b8', '#ffd6a5'], 10 + b.r, 0.5 + b.r * 0.12, 1.3, -10);
      BC.FX.shake = Math.min(1.4, 0.4 + b.r * 0.08); BC.Audio.play('destroy');
      BC.FX.text(b.x, b.h * 0.6, b.z, b.kind === 'tower' ? 'TOUR RASÉE !' : 'BADABOUM !', 'pink');
    },
    update(dt) {
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const o = this.debris[i]; o.t += dt;
        o.vy -= 26 * dt; o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z += o.vz * dt;
        o.m.rotation.x += o.sx * dt; o.m.rotation.z += o.sz * dt;
        if (o.m.position.y < 0) { o.m.position.y = 0; o.vy *= -0.35; o.vx *= 0.6; o.vz *= 0.6; o.sx *= 0.5; o.sz *= 0.5; }
        if (o.t > 2) o.m.scale.multiplyScalar(Math.max(0, 1 - dt * 4));
        if (o.t > 2.6) { this.scene.remove(o.m); this.debris.splice(i, 1); }
      }
      for (const b of this.buildings) {
        if (b.fallT < 0 || !b.mesh.visible) continue;
        b.fallT += dt; const t = b.fallT, ang = Math.min(1.5, t * t * 0.9);
        b.mesh.quaternion.setFromAxisAngle(b.axis, ang).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), b.yaw));
        b.mesh.position.y = -t * t * b.h * 0.12;
        if (Math.random() < dt * 20) BC.FX.burst(b.x + U.rand(-b.r, b.r), 0.5, b.z + U.rand(-b.r, b.r), 2, ['#e9dfcf', '#ffffff'], 4, 0.4 + b.r * 0.1, 1, -2);
        if (t > 2.4) b.mesh.visible = false;
      }
      for (const c of this.clouds) { c.position.x += c.userData.v * dt; if (c.position.x > 380) c.position.x = -380; }
      const got = BC.Save.d.secrets;
      for (const s of this.secrets) { s.mesh.visible = !got.includes(s.id); s.mesh.rotation.y += dt * 1.5; }
    },
    restore() {
      for (const b of this.buildings) {
        b.alive = true; b.col.alive = true; b.fallT = -1; b.mesh.visible = true; b.mesh.position.y = 0;
        b.mesh.quaternion.setFromAxisAngle(new T.Vector3(0, 1, 0), b.yaw);
      }
      for (const it of this.props) { if (!it.alive) { it.alive = true; it.col.alive = true; this.pmesh[it.kind].setMatrixAt(it.idx, it.mat); this.pmesh[it.kind].instanceMatrix.needsUpdate = true; } }
      this.debris.forEach(o => this.scene.remove(o.m)); this.debris.length = 0;
    },
    LAYOUT,
  };
})(window.BC);
