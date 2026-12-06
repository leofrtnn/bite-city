/* BITE CITY — interface : HUD, minicarte, bannières, menus (skins, compétences, missions, succès, classement, réglages) */
(function (BC) {
  'use strict';
  const U = BC.U, $ = id => document.getElementById(id), esc = U.esc;
  const RAR = { commun: 'c', rare: 'r', 'épique': 'e', 'légendaire': 'l' };
  const UI = BC.UI = {
    bq: [], lastB: 0, f: 0, imgs: {},
    init() {
      this.el = {};
      ['hud', 'controls', 'menu', 'panel', 'pTitle', 'pBody', 'over', 'pause', 'banner', 'toasts', 'stageName', 'lenTxt', 'stageBar', 'coinTxt', 'lvlTxt', 'xpBar',
        'quest', 'mini', 'district', 'bossBar', 'bossName', 'bossHp', 'eventTag', 'combo', 'danger', 'bAbil', 'abilName', 'bDrive', 'bSwap', 'mLvl', 'mCoins', 'mBest',
        'dailyDot', 'overT', 'overSub', 'overLen', 'overRec', 'overStats', 'shieldTag', 'speedTag'].forEach(k => { this.el[k] = $(k); });
      $('play').onclick = () => { BC.Audio.init(); BC.Audio.play('click'); BC.Game.start(); };
      document.querySelectorAll('[data-panel]').forEach(b => { b.onclick = () => { BC.Audio.init(); BC.Audio.play('click'); this.panel(b.dataset.panel); }; });
      $('pClose').onclick = () => this.closePanel();
      $('panel').addEventListener('click', e => { if (e.target.id === 'panel') this.closePanel(); });
      $('again').onclick = () => { BC.Audio.play('click'); BC.Game.start(); };
      $('toMenu').onclick = () => { BC.Audio.play('click'); BC.Game.toMenu(); };
      $('pauseBtn').onclick = () => BC.Game.togglePause();
      $('resume').onclick = () => BC.Game.togglePause();
      $('quit').onclick = () => BC.Game.quit();
      this.el.pBody.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !b.disabled && b.tagName === 'BUTTON') this.act(b.dataset.act, b.dataset.id, b); });
      this.el.pBody.addEventListener('input', e => { if (e.target.dataset.act === 'sens') { BC.Save.d.settings.sens = +e.target.value; BC.Save.dirty = true; } });
      this.el.pBody.addEventListener('change', () => BC.Save.save());
      addEventListener('keydown', e => { if (e.code === 'Escape' && !this.el.panel.classList.contains('hidden')) this.closePanel(); });
      this.miniBg = this.buildMiniBg(); this.mctx = this.el.mini.getContext('2d');
    },
    show(el, on) { el.classList.toggle('hidden', !on); },
    showMenu() {
      const e = this.el; this.show(e.menu, true); this.show(e.hud, false); this.show(e.controls, false); this.show(e.over, false); this.show(e.pause, false);
      this.refreshMenu();
    },
    refreshMenu() {
      const S = BC.Save.d, e = this.el;
      e.mLvl.textContent = S.level; e.mCoins.textContent = S.coins; e.mBest.textContent = S.best ? BC.fmtCm(S.best) : '—';
      this.show(e.dailyDot, BC.Daily.pending() > 0);
    },
    showPlay() { const e = this.el; this.show(e.menu, false); this.show(e.over, false); this.show(e.pause, false); this.show(e.hud, true); this.show(e.controls, true); this.closePanel(); },
    showOver(r) {
      const e = this.el; this.show(e.hud, false); this.show(e.controls, false); this.show(e.over, true);
      e.overT.textContent = r.quit ? 'PARTIE TERMINÉE' : 'CROQUÉ !';
      e.overSub.textContent = r.quit ? 'Tu as quitté la ville. Voici ton bilan :' : `Tu t'es fait dévorer par : ${r.killer}`;
      e.overLen.textContent = BC.fmtCm(r.cm); this.show(e.overRec, r.record);
      const m = Math.floor(r.t / 60), s = Math.floor(r.t % 60);
      const rows = [['Stade atteint', BC.STAGES[r.stage].name], ['PNJ mangés', r.eaten], ['Décor détruit', r.destroyed], ['Combo max', '×' + r.maxCombo],
        ['Boss dévorés', r.bosses], ['Missions réussies', r.quests], ['Durée', m + ' min ' + String(s).padStart(2, '0') + ' s'], ['Pièces gagnées', '+' + r.coins]];
      e.overStats.innerHTML = rows.map(([a, b]) => `<div><span>${a}</span><b>${esc(b)}</b></div>`).join('');
    },
    showPause(on) { this.show(this.el.pause, on); },
    banner(t, sub) { this.bq.push([t, sub || '']); if (this.bq.length > 4) this.bq.shift(); },
    toast(t, sub) {
      const d = document.createElement('div'); d.className = 'toast';
      d.innerHTML = `<b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}`;
      this.el.toasts.appendChild(d);
      while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
      setTimeout(() => d.classList.add('out'), 2600); setTimeout(() => d.remove(), 3100);
    },
    bossBar(b) {
      const e = this.el; if (!e) return;
      if (!b) { this.show(e.bossBar, false); return; }
      this.show(e.bossBar, true); e.bossName.textContent = b.def.name + (b.ko ? ' · K.O.' : '');
      e.bossHp.style.width = Math.max(0, b.hp) + '%'; e.bossBar.classList.toggle('ko', b.ko);
    },
    frame(dt) {
      this.f++;
      const now = performance.now();
      if (this.bq.length && now - this.lastB > 1500) {
        const [t, sub] = this.bq.shift(), b = this.el.banner;
        b.innerHTML = `<div class="bt disp">${esc(t)}</div><div class="bs">${esc(sub)}</div>`;
        b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); this.lastB = now;
      }
      const P = BC.Player, e = this.el;
      if (P.combo >= 2 && P.comboT > 0) {
        if (this.lastCombo !== P.combo) { e.combo.textContent = 'COMBO ×' + P.combo; e.combo.classList.remove('pop'); void e.combo.offsetWidth; e.combo.classList.add('pop'); this.lastCombo = P.combo; }
        e.combo.style.opacity = Math.min(1, P.comboT * 1.5);
      } else { e.combo.style.opacity = 0; this.lastCombo = 0; }
      e.danger.style.opacity = (BC.NPC.danger * 0.9).toFixed(2);
      const S = BC.Save.d, key = S.ability, cd = P.cds[key] || 0, full = BC.ABIL[key].cd * (1 - 0.08 * S.skills.cool);
      e.bAbil.style.setProperty('--cd', (cd / full).toFixed(3));
      if (this.f % 3 === 0) this.drawMini();
      if (this.f % 6 !== 0) return;
      const st = P.stage, s = P.scale, nx = BC.STAGES[st + 1];
      e.stageName.textContent = BC.STAGES[st].name;
      e.lenTxt.textContent = BC.fmtLen(s);
      e.stageBar.style.width = (nx ? U.clamp((s - BC.STAGES[st].s) / (nx.s - BC.STAGES[st].s), 0, 1) * 100 : 100) + '%';
      e.coinTxt.textContent = S.coins; e.lvlTxt.textContent = S.level;
      e.xpBar.style.width = (S.xp / BC.Save.xpNeed(S.level) * 100) + '%';
      const qt = BC.Quest.hudText(); e.quest.textContent = qt; this.show(e.quest, !!qt);
      e.district.textContent = BC.City.district(P.x, P.z);
      const ev = BC.Quest.ev; this.show(e.eventTag, !!ev); if (ev) e.eventTag.textContent = ev.label + ' · ' + Math.ceil(ev.t) + ' s';
      this.show(e.shieldTag, P.shieldT > 0); this.show(e.speedTag, P.speedT > 0);
      e.abilName.textContent = BC.ABIL[key].name;
      this.show(e.bSwap, BC.Prog.unlocked().length > 1);
      this.show(e.bDrive, !!(P.nearCar || P.driving));
      e.bDrive.textContent = P.driving ? 'SORTIR' : 'CONDUIRE';
    },
    buildMiniBg() {
      const c = document.createElement('canvas'); c.width = c.height = 240; const g = c.getContext('2d'), k = 240 / 320, X = v => (v + 160) * k;
      g.fillStyle = '#79c95a'; g.fillRect(0, 0, 240, 240);
      g.fillStyle = '#5a5f6e'; for (let i = 0; i <= 6; i++) { const r = BC.CFG.roadC(i); g.fillRect(X(r - 7), X(-157), 14 * k, 314 * k); g.fillRect(X(-157), X(r - 7), 314 * k, 14 * k); }
      const col = { H: '#c9f0a8', S: '#f9d7c4', T: '#d7d3e6', K: '#86d16a', Q: '#f7c3c9' };
      BC.City.blocks.forEach(b => { g.fillStyle = col[b.type]; g.fillRect(X(b.x - 18), X(b.z - 18), 36 * k, 36 * k); });
      g.fillStyle = '#ff8fab'; BC.City.buildings.forEach(b => { g.beginPath(); g.arc(X(b.x), X(b.z), Math.max(1.5, b.r * k), 0, 7); g.fill(); });
      return c;
    },
    drawMini() {
      const g = this.mctx, k = 240 / 320, X = v => (v + 160) * k, P = BC.Player, pm = P.mass;
      g.drawImage(this.miniBg, 0, 0);
      for (const n of BC.NPC.list) {
        if (!n.alive || n.eaten || n.fly) continue;
        const r = n.mass / pm;
        g.fillStyle = n.golden ? '#ffcc00' : r < 0.8 ? '#1f9d5c' : r <= 1.3 ? '#f4a300' : '#e5383b';
        const sz = n.golden ? 5 : 2.4; g.fillRect(X(n.x) - sz / 2, X(n.z) - sz / 2, sz, sz);
      }
      const q = BC.Quest.cur;
      if (q && q.t === 'reach') { g.strokeStyle = '#ff4f9a'; g.lineWidth = 3; g.beginPath(); g.arc(X(q.x), X(q.z), 9, 0, 7); g.stroke(); }
      const B = BC.Boss;
      if (B.active) { g.fillStyle = '#b5001f'; g.beginPath(); g.arc(X(B.x), X(B.z), 6, 0, 7); g.fill(); }
      g.save(); g.translate(X(P.x), X(P.z)); g.rotate(-P.yaw);
      g.fillStyle = '#ffffff'; g.strokeStyle = '#2b1630'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, 8); g.lineTo(-5.5, -5); g.lineTo(5.5, -5); g.closePath(); g.fill(); g.stroke(); g.restore();
    },

    /* ---------- Panneaux du menu ---------- */
    closePanel() { this.show(this.el.panel, false); this.curPanel = null; },
    skinImg(k) {
      if (this.imgs[k.id]) return this.imgs[k.id];
      try {
        if (!this.pr) {
          const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(180, 180, false);
          const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xffffff, 0x99bb88, 0.85));
          const dl = new THREE.DirectionalLight(0xffffff, 0.7); dl.position.set(2, 4, 3); sc.add(dl);
          const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(1.7, 1.7, 5.4); cam.lookAt(0, 1.1, 0);
          this.pr = { r, sc, cam };
        }
        const { r, sc, cam } = this.pr, rig = BC.G.rig(k);
        rig.root.rotation.y = 0.35; sc.add(rig.root); rig.animate(0.016, { spd: 0 }); r.render(sc, cam);
        const url = r.domElement.toDataURL('image/png');
        sc.remove(rig.root); rig.root.traverse(o => { if (o.geometry) o.geometry.dispose(); });
        this.imgs[k.id] = url; return url;
      } catch (err) { return ''; }
    },
    panel(kind) {
      const S = BC.Save.d; let title = '', html = '';
      this.curPanel = kind;
      if (kind === 'skins') {
        title = 'Skins';
        html = `<p class="note">Tes pièces : <b>${S.coins}</b>. Gagne-en en mangeant, en détruisant et avec les missions.</p><div class="skins">` + BC.SKINS.map(k => {
          const own = S.owned.includes(k.id), eq = S.skin === k.id; let btn;
          if (eq) btn = '<button class="sbtn eq" disabled>Équipé</button>';
          else if (own) btn = `<button class="sbtn" data-act="equip" data-id="${k.id}">Équiper</button>`;
          else if (k.ach) btn = '<button class="sbtn" disabled>Battre un boss</button>';
          else btn = `<button class="sbtn buy" data-act="buy" data-id="${k.id}" ${S.coins < k.price ? 'disabled' : ''}>${k.price} pièces</button>`;
          const img = this.skinImg(k);
          return `<div class="skin r-${RAR[k.rar]}">${img ? `<img alt="" src="${img}">` : '<div class="noimg"></div>'}<b>${esc(k.name)}</b><span class="rar">${k.rar}</span>${btn}</div>`;
        }).join('') + '</div>';
      } else if (kind === 'skills') {
        title = 'Compétences';
        html = `<p class="note">Points à dépenser : <b>${S.sp}</b> · Niveau ${S.level} (${S.xp} / ${BC.Save.xpNeed(S.level)} XP). Un point par niveau.</p>` +
          Object.keys(BC.SKILLS).map(id => {
            const k = BC.SKILLS[id], lv = S.skills[id];
            return `<div class="row"><div class="grow"><b>${k.name}</b><small>${k.desc}</small><div class="pips">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(k.max - lv)}</div></div>` +
              `<button class="sbtn" data-act="skill" data-id="${id}" ${S.sp < 1 || lv >= k.max ? 'disabled' : ''}>+1</button></div>`;
          }).join('') + '<h3>Capacités spéciales</h3>' +
          BC.ABIL_ORDER.map(id => {
            const a = BC.ABIL[id], un = a.lvl <= S.level, eq = S.ability === id;
            return `<div class="row ${un ? '' : 'locked'}"><div class="grow"><b>${a.name}</b><small>${a.desc} · recharge ${a.cd} s</small></div>` +
              (un ? `<button class="sbtn" data-act="abil" data-id="${id}" ${eq ? 'disabled' : ''}>${eq ? 'Équipée' : 'Équiper'}</button>` : `<span class="lock">Niveau ${a.lvl}</span>`) + '</div>';
          }).join('');
      } else if (kind === 'daily') {
        title = 'Missions du jour';
        const dl = BC.Daily.ensure();
        html = '<p class="note">Trois nouvelles missions chaque jour. La progression compte sur toutes tes parties.</p>' + dl.list.map((m, i) =>
          `<div class="row"><div class="grow"><b>${esc(m.txt)}</b><div class="bar"><i style="width:${(m.p / m.n * 100).toFixed(0)}%"></i></div>` +
          `<small>${m.t === 'size' ? BC.fmtCm(m.p) + ' / ' + BC.fmtCm(m.n) : Math.floor(m.p) + ' / ' + m.n}</small></div>` +
          (m.claimed ? '<span class="lock">Récupéré</span>' : `<button class="sbtn buy" data-act="claim" data-id="${i}" ${m.done ? '' : 'disabled'}>+${m.rw}</button>`) + '</div>').join('');
      } else if (kind === 'ach') {
        title = 'Succès';
        html = `<p class="note">${Object.keys(S.ach).length} / ${BC.ACH.length} débloqués · Zgegs d'Or cachés trouvés : ${S.secrets.length} / 5</p><div class="achs">` +
          BC.ACH.map(a => `<div class="ach ${S.ach[a.id] ? 'got' : ''}"><b>${a.name}</b><small>${a.desc}</small></div>`).join('') + '</div>';
      } else if (kind === 'board') {
        title = 'Classement';
        const rows = BC.RIVALS.map(r => ({ n: r.n, cm: r.cm })).concat(S.runs.map(r => ({ n: 'Toi', cm: r.cm, me: 1 }))).sort((a, b) => b.cm - a.cm).slice(0, 12);
        const st = S.stats;
        html = '<p class="note">Classement local, sur cet appareil, contre les caïds de Bite City.</p><table class="board"><thead><tr><th>#</th><th>Joueur</th><th class="num">Taille max</th></tr></thead><tbody>' +
          rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.n)}</td><td class="num">${BC.fmtCm(r.cm)}</td></tr>`).join('') + '</tbody></table>' +
          `<div class="tot"><span>PNJ mangés <b>${st.eaten}</b></span><span>Décor détruit <b>${st.destroyed}</b></span><span>Boss vaincus <b>${st.bosses}</b></span><span>Parties <b>${st.runs}</b></span></div>`;
      } else if (kind === 'settings') {
        title = 'Réglages';
        html = `<div class="row"><div class="grow"><b>Son</b></div><button class="sbtn" data-act="sound">${S.settings.sound ? 'Activé' : 'Coupé'}</button></div>` +
          `<div class="row"><div class="grow"><b>Qualité graphique</b><small>Éco = plus fluide sur les téléphones modestes</small></div><button class="sbtn" data-act="quality">${S.settings.quality === 'high' ? 'Belle' : 'Éco'}</button></div>` +
          `<div class="row"><div class="grow"><b>Sensibilité caméra</b><input type="range" min="0.4" max="2" step="0.1" value="${S.settings.sens}" data-act="sens" aria-label="Sensibilité caméra"></div></div>` +
          `<div class="row"><div class="grow"><b>Effacer la progression</b><small>Pièces, skins, niveaux, succès : tout repart à zéro.</small></div><button class="sbtn danger" data-act="reset">Effacer</button></div>` +
          (BC.Save.ok ? '' : '<p class="note">Stockage indisponible dans ce navigateur : la progression ne sera pas conservée.</p>');
      }
      this.el.pTitle.textContent = title; this.el.pBody.innerHTML = html; this.show(this.el.panel, true);
    },
    act(a, id, btn) {
      const S = BC.Save.d;
      switch (a) {
        case 'buy': { const k = BC.skinDef(id); if (S.coins >= k.price && !S.owned.includes(id)) { S.coins -= k.price; S.owned.push(id); S.skin = id; BC.Player.applySkin(); BC.Audio.play('coin'); } break; }
        case 'equip': S.skin = id; BC.Player.applySkin(); BC.Audio.play('click'); break;
        case 'skill': if (S.sp > 0 && S.skills[id] < BC.SKILLS[id].max) { S.sp--; S.skills[id]++; BC.Audio.play('power'); } break;
        case 'abil': S.ability = id; BC.Audio.play('click'); break;
        case 'claim': BC.Daily.claim(+id); break;
        case 'sound': S.settings.sound = !S.settings.sound; BC.Audio.on = S.settings.sound; break;
        case 'quality': S.settings.quality = S.settings.quality === 'high' ? 'low' : 'high'; BC.Game.applyQuality(); break;
        case 'reset':
          if (!btn.dataset.confirm) { btn.dataset.confirm = '1'; btn.textContent = 'Sûr ? Re-clique'; return; }
          BC.Save.reset(); BC.Audio.on = true; BC.Player.applySkin(); BC.Game.toMenu(); break;
      }
      BC.Save.save(); this.panel(this.curPanel); this.refreshMenu();
    },
  };
})(window.BC);
