/* BITE CITY — progression : skins, capacités, compétences, succès, missions quotidiennes */
(function (BC) {
  'use strict';
  const U = BC.U;

  BC.SKINS = [
    { id: 'classic', name: 'Classique', skin: '#f7b9a8', tip: '#ff6f91', acc: null, price: 0, rar: 'commun' },
    { id: 'bronze', name: 'Bronzé des Îles', skin: '#c98a5e', tip: '#e0607a', acc: 'cap', price: 60, rar: 'commun' },
    { id: 'ice', name: 'Bleu Glacé', skin: '#8fd0ff', tip: '#3f7cff', acc: 'band', price: 90, rar: 'commun' },
    { id: 'punk', name: 'Zgeg Punk', skin: '#f2c0a2', tip: '#ff3fa4', acc: 'mohawk', price: 220, rar: 'rare' },
    { id: 'cowboy', name: 'Teub Cowboy', skin: '#e3a87e', tip: '#ff7a7a', acc: 'cowboy', price: 260, rar: 'rare' },
    { id: 'cool', name: 'Zigounette Cool', skin: '#6b4430', tip: '#c4566a', acc: 'shades', price: 320, rar: 'rare' },
    { id: 'gent', name: 'Gentlemanche', skin: '#fbe0cf', tip: '#e85d8a', acc: ['top', 'bow'], price: 550, rar: 'épique' },
    { id: 'alien', name: 'Zboub de Mars', skin: '#8fe06a', tip: '#2fd3c7', acc: 'shades', price: 700, rar: 'épique' },
    { id: 'gold', name: "Zob d'Or", skin: '#ffd23f', tip: '#ff9f1c', acc: 'crown', price: 2500, rar: 'légendaire' },
    { id: 'lava', name: 'Chibre de Lave', skin: '#3a2a2a', tip: '#ff5a1f', acc: 'halo', price: 0, rar: 'légendaire', ach: 'boss1' },
  ];
  BC.skinDef = id => BC.SKINS.find(s => s.id === id) || BC.SKINS[0];

  BC.ABIL = {
    dash: { name: 'Turbo', desc: 'Fonce et bouscule tout sur ton passage', lvl: 1, cd: 2.5 },
    mayo: { name: 'Canon à Mayo', desc: 'Étourdit les gros : tu peux alors les croquer !', lvl: 2, cd: 0.55 },
    suck: { name: 'Ventouse', desc: 'Aspire tous les petits autour de toi', lvl: 4, cd: 12 },
    slam: { name: 'Méga Slam', desc: 'Saut + onde de choc qui démolit le décor', lvl: 6, cd: 7 },
  };
  BC.ABIL_ORDER = ['dash', 'mayo', 'suck', 'slam'];

  BC.SKILLS = {
    speed: { name: 'Jambes de Feu', desc: '+8 % de vitesse par niveau', max: 5 },
    jaw: { name: 'Mâchoire XXL', desc: '+15 % de portée de croc', max: 5 },
    appetite: { name: 'Gros Appétit', desc: '+10 % de croissance', max: 5 },
    start: { name: 'Démarrage Musclé', desc: '+25 % de taille au départ', max: 5 },
    cool: { name: 'Récup Express', desc: '−8 % de recharge des capacités', max: 5 },
  };

  BC.ACH = [
    { id: 'first', name: 'Premier Croc', desc: 'Manger ton premier PNJ', t: s => s.stats.eaten >= 1 },
    { id: 'eat100', name: 'Glouton', desc: 'Manger 100 PNJ au total', t: s => s.stats.eaten >= 100 },
    { id: 'eat1000', name: 'Trou Noir', desc: 'Manger 1000 PNJ au total', t: s => s.stats.eaten >= 1000 },
    { id: 'chipo', name: 'Chipolata', desc: 'Atteindre le stade Chipolata Vaillante', t: (s, r) => r && r.stage >= 2 },
    { id: 'mandrin', name: 'Gros Mandrin', desc: 'Atteindre le stade Gros Mandrin', t: (s, r) => r && r.stage >= 4 },
    { id: 'titan', name: 'Titan', desc: 'Devenir Titan de Bite City', t: (s, r) => r && r.stage >= 6 },
    { id: 'god', name: 'Divinité', desc: 'Atteindre le stade Dieu Phallique', t: (s, r) => r && r.stage >= 7 },
    { id: 'boss1', name: 'Chasseur de Boss', desc: 'Vaincre et manger un boss (débloque le skin Chibre de Lave)', t: s => s.stats.bosses >= 1 },
    { id: 'golden', name: "Ruée vers l'or", desc: 'Manger un Zizi Doré', t: s => s.stats.golden >= 1 },
    { id: 'secrets', name: 'Archéologue', desc: "Trouver les 5 Zgegs d'Or cachés en ville", t: s => s.secrets.length >= 5 },
    { id: 'driver', name: 'Permis B', desc: 'Conduire une voiture', t: s => s.stats.drives >= 1 },
    { id: 'roadkill', name: 'Chauffard', desc: 'Renverser 10 PNJ en voiture', t: s => s.stats.roadkill >= 10 },
    { id: 'wreck', name: 'Démolisseur', desc: 'Détruire 100 éléments du décor', t: s => s.stats.destroyed >= 100 },
    { id: 'tower', name: 'Godzizi', desc: 'Raser une tour du Centre-Zgeg', t: s => s.stats.towers >= 1 },
    { id: 'combo', name: 'Combo Monstre', desc: 'Faire un combo ×10', t: (s, r) => r && r.maxCombo >= 10 },
  ];

  /* Adversaires fictifs du classement local */
  BC.RIVALS = [
    { n: 'Zgeg_du_93', cm: 5200 }, { n: 'BigChibre', cm: 2100 }, { n: 'LaTeubDOr', cm: 900 },
    { n: 'Popol_Le_Vrai', cm: 320 }, { n: 'MiniZob', cm: 95 }, { n: 'Petit_Robert', cm: 30 },
  ];

  /* ---------- Missions quotidiennes (générées depuis la date) ---------- */
  const DT = [
    { t: 'eat', g: r => { const n = [30, 50, 80][Math.floor(r() * 3)]; return { n, txt: `Manger ${n} PNJ`, rw: 40 + n }; } },
    { t: 'destroy', g: r => { const n = [15, 30, 50][Math.floor(r() * 3)]; return { n, txt: `Détruire ${n} éléments du décor`, rw: 40 + n }; } },
    { t: 'size', g: r => { const n = [150, 400, 1000][Math.floor(r() * 3)]; return { n, max: 1, txt: `Atteindre ${BC.fmtCm(n)} en une partie`, rw: 60 + n / 10 }; } },
    { t: 'boss', g: () => ({ n: 1, txt: 'Vaincre un boss', rw: 150 }) },
    { t: 'ability', g: r => { const n = [10, 20][Math.floor(r() * 2)]; return { n, txt: `Utiliser ta capacité ${n} fois`, rw: 50 }; } },
    { t: 'roadkill', g: r => { const n = [5, 10][Math.floor(r() * 2)]; return { n, txt: `Renverser ${n} PNJ en voiture`, rw: 70 }; } },
    { t: 'golden', g: () => ({ n: 1, txt: 'Manger un Zizi Doré', rw: 120 }) },
    { t: 'combo', g: r => { const n = [5, 8][Math.floor(r() * 2)]; return { n, max: 1, txt: `Faire un combo ×${n}`, rw: 60 }; } },
  ];
  BC.Daily = {
    ensure() {
      const d = BC.Save.d, day = U.today();
      if (!d.daily || d.daily.day !== day) {
        const r = U.seeded(U.hash(day)), pool = DT.slice(), list = [];
        for (let i = 0; i < 3; i++) {
          const k = Math.floor(r() * pool.length), def = pool.splice(k, 1)[0], m = def.g(r);
          list.push({ t: def.t, n: m.n, max: !!m.max, txt: m.txt, rw: Math.round(m.rw), p: 0, done: false, claimed: false });
        }
        d.daily = { day, list }; BC.Save.save();
      }
      return d.daily;
    },
    bump(t, v) {
      const dl = this.ensure();
      dl.list.forEach(m => {
        if (m.t !== t || m.done) return;
        m.p = m.max ? Math.max(m.p, v) : m.p + v;
        if (m.p >= m.n) { m.p = m.n; m.done = true; BC.UI && BC.UI.toast('Mission du jour accomplie !', m.txt); }
        BC.Save.dirty = true;
      });
    },
    claim(i) {
      const m = this.ensure().list[i]; if (!m || !m.done || m.claimed) return;
      m.claimed = true; BC.Save.d.coins += m.rw; BC.Save.save(); BC.Audio.play('coin');
    },
    pending() { return this.ensure().list.filter(m => m.done && !m.claimed).length; },
  };

  BC.Prog = {
    checkAch(run) {
      const s = BC.Save.d;
      BC.ACH.forEach(a => {
        if (s.ach[a.id] || !a.t(s, run)) return;
        s.ach[a.id] = Date.now(); BC.Save.dirty = true;
        BC.UI.toast('Succès débloqué !', a.name); BC.Audio.play('level');
        if (a.id === 'boss1' && !s.owned.includes('lava')) { s.owned.push('lava'); BC.UI.toast('Nouveau skin légendaire', 'Chibre de Lave'); }
      });
    },
    addXP(n) {
      const s = BC.Save.d; s.xp += n; let up = 0;
      while (s.xp >= BC.Save.xpNeed(s.level)) { s.xp -= BC.Save.xpNeed(s.level); s.level++; s.sp++; up++; }
      if (up) {
        BC.UI.banner('NIVEAU ' + s.level + ' !', '+1 point de compétence'); BC.Audio.play('level');
        const ab = BC.ABIL_ORDER.find(k => BC.ABIL[k].lvl === s.level);
        if (ab) { BC.UI.toast('Nouvelle capacité', BC.ABIL[ab].name + ' (bouton ⇄)'); }
        BC.Save.save();
      }
    },
    unlocked() { return BC.ABIL_ORDER.filter(k => BC.ABIL[k].lvl <= BC.Save.d.level); },
  };
})(window.BC);
