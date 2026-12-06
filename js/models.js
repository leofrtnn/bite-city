/* BITE CITY — modèles 3D procéduraux (tout est en forme de bite, version cartoon)
   Les pièces sont fusionnées en une seule géométrie à couleurs de sommets : peu de draw calls, bon pour mobile. */
(function (BC) {
  'use strict';
  const T = THREE, U = BC.U, G = BC.G = {};
  const SPH = new T.SphereGeometry(1, 20, 14), SPL = new T.SphereGeometry(1, 10, 7),
    CYL = new T.CylinderGeometry(1, 1, 1, 18, 1), CYL8 = new T.CylinderGeometry(1, 1, 1, 8, 1),
    CONE = new T.ConeGeometry(1, 1, 10), TOR = new T.TorusGeometry(1, 0.14, 8, 22),
    ARC = new T.TorusGeometry(1, 0.22, 6, 12, Math.PI), BOX = new T.BoxGeometry(1, 1, 1),
    SPM = new T.SphereGeometry(1, 14, 10), SPX = new T.SphereGeometry(1, 8, 6), TORL = new T.TorusGeometry(1, 0.14, 5, 14), CYL12 = new T.CylinderGeometry(1, 1, 1, 12, 1);
  G.P = { SPH, SPL, SPM, SPX, CYL, CYL8, CYL12, CONE, TOR, TORL, ARC, BOX };

  const _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  const M = G.M = (x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => {
    _e.set(rx, ry, rz); _q.setFromEuler(_e);
    return new T.Matrix4().compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
  };
  G.seg = (ax, ay, az, bx, by, bz, r) => {
    const a = new T.Vector3(ax, ay, az), b = new T.Vector3(bx, by, bz), d = b.clone().sub(a), len = d.length();
    _q.setFromUnitVectors(UP, d.normalize());
    return new T.Matrix4().compose(a.add(b).multiplyScalar(0.5), _q, new T.Vector3(r, len, r));
  };

  /* Fusion de pièces indexées {g, m, c, uv:[ru,rv]} -> BufferGeometry (position, normal, color, uv) */
  G.merge = function (parts, pre) {
    let nv = 0, ni = 0;
    const gs = parts.map(p => {
      const g = p.g.clone(); g.applyMatrix4(p.m); if (pre) g.applyMatrix4(pre);
      nv += g.attributes.position.count; ni += g.index.count; return g;
    });
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = new Float32Array(nv * 2);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0; const c = new T.Color();
    gs.forEach((g, k) => {
      const p = parts[k], n = g.attributes.position.count, u = g.attributes.uv.array;
      pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
      c.set(p.c);
      for (let i = 0; i < n; i++) {
        const o = (vo + i) * 3; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
        if (p.uv) { uv[(vo + i) * 2] = u[i * 2] * p.uv[0]; uv[(vo + i) * 2 + 1] = u[i * 2 + 1] * p.uv[1]; }
        else { uv[(vo + i) * 2] = 0.02; uv[(vo + i) * 2 + 1] = 0.02; }
      }
      const gi = g.index.array; for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += n; io += gi.length; g.dispose();
    });
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.setAttribute('uv', new T.BufferAttribute(uv, 2));
    out.setIndex(new T.BufferAttribute(idx, 1));
    out.computeBoundingSphere(); out.computeBoundingBox();
    return out;
  };
  G.outline = (geo, w) => {
    const g = geo.clone(), p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i++) p[i] += n[i] * w;
    return g;
  };

  /* La forme de base : deux boules, une tige, un gland et sa collerette. Verticale, base à y0. */
  G.dick = function (P, o) {
    const y0 = o.y0 || 0, r = o.r, h = o.h, br = o.br || r * 0.9, bo = o.bo != null ? o.bo : 0.78, S = o.sph || (o.lo ? SPL : SPH), TR = o.lo ? TORL : TOR;
    const by = y0 + br * 0.92;
    P.push({ g: S, m: M(-br * bo, by, 0, br), c: o.skin });
    P.push({ g: S, m: M(br * bo, by, 0, br), c: o.skin });
    P.push({ g: o.cyl || (o.lo ? CYL12 : CYL), m: M(0, by + h / 2, 0, r, h, r), c: o.skin, uv: o.uv });
    P.push({ g: S, m: M(0, by + h, 0, r * 1.18, r * 1.22, r * 1.18), c: o.tip });
    P.push({ g: TR, m: M(0, by + h - r * 0.18, 0, r * 1.1, r * 1.1, r * 1.2, Math.PI / 2), c: o.tip });
    return { by, gy: by + h, top: by + h + r * 1.22 };
  };

  /* Accessoires (sur un perso de hauteur ~2) */
  G.acc = function (P, acc, S) {
    if (!acc) return;
    (Array.isArray(acc) ? acc : [acc]).forEach(a => {
      switch (a) {
        case 'top':
          P.push({ g: CYL, m: M(0, 1.86, 0, 0.44, 0.04, 0.44), c: '#1d1622' });
          P.push({ g: CYL, m: M(0, 2.06, 0, 0.27, 0.38, 0.27), c: '#1d1622' });
          P.push({ g: CYL, m: M(0, 1.93, 0, 0.28, 0.08, 0.28), c: '#e63946' }); break;
        case 'cowboy':
          P.push({ g: CYL, m: M(0, 1.87, 0, 0.62, 0.04, 0.62), c: '#8b5a2b' });
          P.push({ g: CYL, m: M(0, 2.0, 0, 0.28, 0.26, 0.3), c: '#8b5a2b' });
          P.push({ g: CYL, m: M(0, 1.92, 0, 0.29, 0.06, 0.31), c: '#3b2414' }); break;
        case 'mohawk':
          for (let k = 0; k < 5; k++) { const z = -0.26 + k * 0.13; P.push({ g: CONE, m: M(0, 1.9 + 0.06 * Math.cos(z * 4), z, 0.08, 0.32, 0.08, z * 1.2), c: k % 2 ? '#5cff7a' : '#ff2fa0' }); }
          break;
        case 'shades':
          for (const sx of [-1, 1]) P.push({ g: BOX, m: M(sx * 0.15, 1.61, 0.44, 0.22, 0.13, 0.05), c: '#111018' });
          P.push({ g: BOX, m: M(0, 1.63, 0.45, 0.12, 0.03, 0.03), c: '#111018' }); break;
        case 'band': P.push({ g: TOR, m: M(0, 1.72, 0, 0.37, 0.37, 0.6, Math.PI / 2), c: '#ff3b3b' }); break;
        case 'cap':
          P.push({ g: S, m: M(0, 1.84, 0, 0.41, 0.22, 0.41), c: '#2f6bff' });
          P.push({ g: BOX, m: M(0, 1.83, 0.36, 0.36, 0.03, 0.26), c: '#2f6bff' }); break;
        case 'crown':
          P.push({ g: CYL, m: M(0, 1.98, 0, 0.25, 0.16, 0.25), c: '#ffcc00' });
          for (let k = 0; k < 5; k++) { const a2 = k / 5 * Math.PI * 2; P.push({ g: CONE, m: M(Math.cos(a2) * 0.21, 2.12, Math.sin(a2) * 0.21, 0.06, 0.14, 0.06), c: '#ffcc00' }); }
          P.push({ g: S, m: M(0, 1.99, 0.25, 0.05), c: '#ff2f6d' }); break;
        case 'halo': P.push({ g: TOR, m: M(0, 2.28, 0, 0.3, 0.3, 0.5, Math.PI / 2), c: '#fff3a0' }); break;
        case 'bow':
          P.push({ g: CONE, m: M(-0.09, 0.98, 0.36, 0.07, 0.14, 0.04, 0, 0, Math.PI / 2), c: '#e63946' });
          P.push({ g: CONE, m: M(0.09, 0.98, 0.36, 0.07, 0.14, 0.04, 0, 0, -Math.PI / 2), c: '#e63946' }); break;
        case 'angry':
          for (const sx of [-1, 1]) P.push({ g: BOX, m: M(sx * 0.15, 1.77, 0.41, 0.22, 0.05, 0.05, 0, 0, sx * 0.45), c: '#1b1020' });
          break;
      }
    });
  };

  /* Personnage complet fusionné (PNJ) */
  G.charParts = function (v, lo) {
    const S = lo ? SPL : SPH, X = lo ? SPX : SPH, P = [], shoe = v.shoe || '#ff4f5e';
    for (const sx of [-1, 1]) {
      P.push({ g: CYL8, m: M(sx * 0.19, 0.17, 0, 0.1, 0.34, 0.1), c: v.skin });
      P.push({ g: X, m: M(sx * 0.19, 0.06, 0.07, 0.15, 0.09, 0.24), c: shoe });
      P.push({ g: CYL8, m: G.seg(sx * 0.3, 1.12, 0, sx * 0.62, 0.82, 0.05, 0.075), c: v.skin });
      P.push({ g: X, m: M(sx * 0.64, 0.8, 0.06, 0.12), c: '#ffffff' });
      P.push({ g: X, m: M(sx * 0.14, 1.6, 0.34, 0.12, 0.13, 0.09), c: '#ffffff' });
      P.push({ g: X, m: M(sx * 0.13, 1.6, 0.42, 0.055, 0.065, 0.03), c: '#1b1020' });
    }
    G.dick(P, { y0: 0.28, r: 0.34, h: 0.95, br: 0.3, skin: v.skin, tip: v.tip, lo, sph: S });
    P.push({ g: ARC, m: M(0, 1.2, 0.335, 0.11, 0.11, 0.12, 0, 0, Math.PI), c: '#5a0f24' });
    G.acc(P, v.acc, S);
    return P;
  };

  /* Rig animé (joueur, boss) : membres articulés, yeux qui clignent, bouche qui croque */
  G.rig = function (def) {
    const mat = BC.mats.vc;
    const root = new T.Group(), scaler = new T.Group(), body = new T.Group(), inner = new T.Group();
    root.add(scaler); scaler.add(body); body.add(inner); body.position.y = 1; inner.position.y = -1;
    const R = { root, scaler, body, inner, phase: 0, blinkT: 2, squash: 0, t: 0 };
    const add = (parts, shadow = true) => { const me = new T.Mesh(G.merge(parts), mat); me.castShadow = shadow; return me; };
    R.build = d => {
      while (inner.children.length) { const c = inner.children.pop(); c.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
      const P = []; G.dick(P, { y0: 0.28, r: 0.34, h: 0.95, br: 0.3, skin: d.skin, tip: d.tip });
      const bg = G.merge(P);
      const bm = new T.Mesh(bg, mat); bm.castShadow = true; inner.add(bm);
      inner.add(new T.Mesh(G.outline(bg, 0.035), BC.mats.outline));
      R.eyes = new T.Group(); R.eyes.position.set(0, 1.6, 0.34); inner.add(R.eyes);
      const ew = [], ep = [];
      for (const sx of [-1, 1]) {
        ew.push({ g: SPH, m: M(sx * 0.14, 0, 0, 0.12, 0.13, 0.09), c: '#ffffff' });
        ep.push({ g: SPL, m: M(sx * 0.13, 0, 0.08, 0.055, 0.065, 0.03), c: '#1b1020' });
      }
      R.eyes.add(add(ew, false)); R.pupils = add(ep, false); R.eyes.add(R.pupils);
      R.smile = add([{ g: ARC, m: M(0, 0, 0, 0.11, 0.11, 0.12, 0, 0, Math.PI), c: '#5a0f24' }], false);
      R.smile.position.set(0, 1.2, 0.335); inner.add(R.smile);
      R.mouth = add([{ g: SPL, m: M(0, 0, 0, 1, 1, 1), c: '#4a0a1c' }, { g: SPL, m: M(0, -0.45, 0.35, 0.6, 0.35, 0.5), c: '#ff6b8b' }], false);
      R.mouth.position.set(0, 1.2, 0.3); R.mouth.scale.set(0.14, 0.02, 0.08); R.mouth.visible = false; inner.add(R.mouth);
      R.arms = [-1, 1].map(sx => {
        const g = new T.Group(); g.position.set(sx * 0.3, 1.12, 0);
        g.add(add([{ g: CYL8, m: G.seg(0, 0, 0, sx * 0.3, -0.3, 0.05, 0.075), c: d.skin }, { g: SPH, m: M(sx * 0.33, -0.32, 0.06, 0.12), c: '#ffffff' }]));
        inner.add(g); return g;
      });
      R.legs = [-1, 1].map(sx => {
        const g = new T.Group(); g.position.set(sx * 0.19, 0.34, 0);
        g.add(add([{ g: CYL8, m: M(0, -0.17, 0, 0.1, 0.34, 0.1), c: d.skin }, { g: SPH, m: M(0, -0.28, 0.07, 0.15, 0.09, 0.24), c: d.shoe || '#ff4f5e' }]));
        inner.add(g); return g;
      });
      const A = []; G.acc(A, d.acc, SPH); if (A.length) inner.add(add(A));
      R.extra = new T.Group(); inner.add(R.extra);
      if (R.stage) R.setStage(R.stage);
    };
    R.setStage = i => {
      R.stage = i;
      while (R.extra.children.length) { const c = R.extra.children.pop(); c.geometry.dispose(); }
      const P = [];
      if (i >= 3) P.push({ g: TOR, m: M(0, 1.0, 0, 0.37, 0.37, 0.7, Math.PI / 2), c: '#ffffff' });
      if (i >= 5) P.push({ g: TOR, m: M(0, 0.72, 0, 0.39, 0.39, 1.1, Math.PI / 2), c: '#ffcc00' }, { g: BOX, m: M(0, 0.72, 0.4, 0.2, 0.16, 0.06), c: '#ffcc00' });
      if (i >= 7) P.push({ g: TOR, m: M(0, 2.35, 0, 0.34, 0.34, 0.5, Math.PI / 2), c: '#fff3a0' });
      if (P.length) R.extra.add(add(P));
    };
    R.animate = (dt, st) => {
      R.t += dt;
      const spd = st.spd || 0;
      R.phase += dt * (5 + spd * 9) * (spd > 0.05 ? 1 : 0.25);
      const sw = Math.sin(R.phase) * spd;
      const [aL, aR] = R.arms, [lL, lR] = R.legs;
      if (st.air) {
        lL.rotation.x = U.damp(lL.rotation.x, -0.7, 14, dt); lR.rotation.x = U.damp(lR.rotation.x, 0.5, 14, dt);
        aL.rotation.z = U.damp(aL.rotation.z, -1.5, 12, dt); aR.rotation.z = U.damp(aR.rotation.z, 1.5, 12, dt);
      } else {
        lL.rotation.x = sw * 0.9; lR.rotation.x = -sw * 0.9;
        const idle = Math.sin(R.t * 2.2) * 0.08 * (1 - spd);
        aL.rotation.z = U.damp(aL.rotation.z, -idle - (st.chomp || 0) * 0.9, 12, dt);
        aR.rotation.z = U.damp(aR.rotation.z, idle + (st.chomp || 0) * 0.9, 12, dt);
        aL.rotation.x = -sw * 0.8; aR.rotation.x = sw * 0.8;
      }
      body.position.y = 1 + Math.abs(Math.sin(R.phase)) * 0.09 * spd;
      R.squash = U.damp(R.squash, 0, 7, dt);
      const sv = st.air ? U.clamp((st.vyN || 0) * 0.18, -0.15, 0.22) : Math.sin(R.t * 3) * 0.015;
      const k = sv - R.squash;
      body.scale.set(1 - k * 0.5, 1 + k, 1 - k * 0.5);
      if (st.roll >= 0) body.rotation.x = st.roll * Math.PI * 2;
      else body.rotation.x = U.damp(body.rotation.x % (Math.PI * 2), spd * 0.16 + (st.chomp || 0) * 0.4, 10, dt);
      const c = st.chomp || 0;
      R.mouth.visible = c > 0.04; R.smile.visible = !R.mouth.visible;
      R.mouth.scale.y = 0.02 + 0.17 * Math.sin(Math.min(1, c) * Math.PI);
      R.blinkT -= dt;
      R.eyes.scale.y = R.blinkT < 0 ? 0.12 : 1;
      if (R.blinkT < -0.12) R.blinkT = U.rand(1.5, 4.5);
      R.pupils.position.x = Math.sin(R.t * 0.7) * 0.015;
      if (st.dizzy) R.pupils.position.y = Math.sin(R.t * 12) * 0.02;
    };
    R.build(def);
    return R;
  };

  /* Voiture / moto : une bite couchée sur roues (les boules à l'arrière) */
  const vehCache = {};
  G.vehicle = (type, color) => {
    const key = type + color; if (vehCache[key]) return vehCache[key];
    const moto = type === 'moto', P = [];
    const r = moto ? 0.34 : 0.75, h = moto ? 2.2 : 3.1, br = moto ? 0.45 : 0.8;
    const info = G.dick(P, { r, h, br, bo: moto ? 0 : 0.85, skin: color, tip: '#ff6f91' });
    const len = info.top, lift = br;
    const pre = new T.Matrix4().makeTranslation(0, lift, -len / 2).multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
    const body = G.merge(P, pre);
    const W = [], wr = moto ? 0.55 : 0.48;
    const wheels = moto ? [[0, 0.95], [0, -0.75]] : [[-0.85, 1.25], [0.85, 1.25], [-1.15, -1.1], [1.15, -1.1]];
    wheels.forEach(([x, z]) => {
      W.push({ g: CYL, m: M(x, wr, z, wr, moto ? 0.22 : 0.32, wr, 0, 0, Math.PI / 2), c: '#20202a' });
      W.push({ g: CYL8, m: M(x * 1.02, wr, z, wr * 0.45, moto ? 0.24 : 0.34, wr * 0.45, 0, 0, Math.PI / 2), c: '#d9d9e3' });
    });
    if (!moto) W.push({ g: BOX, m: M(0, 1.55, 0.15, 1.1, 0.5, 0.08, -0.5), c: '#bfe9ff' });
    else W.push({ g: CYL8, m: G.seg(-0.5, 1.5, 0.7, 0.5, 1.5, 0.7, 0.05), c: '#333' });
    const wheelsGeo = G.merge(W);
    const drv = [];
    drv.push({ g: CYL8, m: M(0, 1.45, -0.35, 0.28, 0.5, 0.28), c: '#f7b9a8' });
    drv.push({ g: SPL, m: M(0, 1.78, -0.35, 0.33, 0.36, 0.33), c: '#ff7f9e' });
    for (const sx of [-1, 1]) {
      drv.push({ g: SPL, m: M(sx * 0.11, 1.82, -0.08, 0.1, 0.11, 0.07), c: '#fff' });
      drv.push({ g: SPL, m: M(sx * 0.1, 1.82, -0.02, 0.045, 0.055, 0.03), c: '#111' });
    }
    const out = { body, wheels: wheelsGeo, driver: G.merge(drv), len, radius: moto ? 1.5 : 2.2 };
    vehCache[key] = out; return out;
  };

  /* Décor */
  G.tree = () => { const P = []; G.dick(P, { r: 0.42, h: 3.2, br: 0.5, skin: '#8a5a35', tip: '#8a5a35', lo: 1, cyl: CYL8 }); P.pop(); P.pop();
    P.push({ g: SPM, m: M(0, 4.9, 0, 2.1, 2.5, 2.1), c: '#4cc26a' }, { g: TORL, m: M(0, 3.7, 0, 1.85, 1.85, 2.2, Math.PI / 2), c: '#3aa95a' });
    return G.merge(P); };
  G.lamp = () => { const P = []; G.dick(P, { r: 0.14, h: 4.6, br: 0.24, skin: '#5b6170', tip: '#fff2a8', cyl: CYL8, lo: 1, sph: SPX }); return G.merge(P); };
  G.hydrant = () => { const P = []; G.dick(P, { r: 0.2, h: 0.45, br: 0.2, skin: '#e63946', tip: '#ffd23f', cyl: CYL8, lo: 1, sph: SPX });
    P.push({ g: CYL8, m: M(0, 0.5, 0, 0.08, 0.5, 0.08, 0, 0, Math.PI / 2), c: '#e63946' }); return G.merge(P); };
  G.statuette = () => G.merge(G.charParts({ skin: '#ffd23f', tip: '#ffb300', acc: 'crown', shoe: '#ffb300' }, true)
    .concat([{ g: CYL, m: M(0, -0.15, 0, 0.6, 0.3, 0.6), c: '#7a4a2e' }]));
  G.pickup = kind => {
    const P = [];
    if (kind === 'potion') { P.push({ g: SPH, m: M(0, 0, 0, 0.5), c: '#ff4f9a' }, { g: CYL, m: M(0, 0.55, 0, 0.18, 0.4, 0.18), c: '#ffd6e7' }, { g: CYL, m: M(0, 0.82, 0, 0.21, 0.16, 0.21), c: '#8b5a2b' }, { g: SPH, m: M(0.18, 0.15, 0.32, 0.12), c: '#ffffff' }); }
    if (kind === 'bolt') { P.push({ g: CONE, m: M(0.12, 0.3, 0, 0.3, 0.8, 0.12, 0, 0, -0.5), c: '#ffd23f' }, { g: CONE, m: M(-0.12, -0.3, 0, 0.3, 0.8, 0.12, 0, 0, Math.PI - 0.5), c: '#ffd23f' }); }
    if (kind === 'shield') { P.push({ g: SPH, m: M(0, 0, 0, 0.5), c: '#5ec8ff' }, { g: TOR, m: M(0, 0, 0, 0.62, 0.62, 0.8), c: '#ffffff' }); }
    if (kind === 'coin') { P.push({ g: CYL, m: M(0, 0, 0, 0.55, 0.14, 0.55, Math.PI / 2), c: '#ffcc00' }, { g: CYL, m: M(0, 0, 0.02, 0.38, 0.16, 0.38, Math.PI / 2), c: '#ffe680' }); }
    return G.merge(P);
  };
})(window.BC);
