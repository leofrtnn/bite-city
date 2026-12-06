/* BITE CITY — sauvegarde locale de la progression (localStorage, tolérant aux erreurs) */
(function (BC) {
  'use strict';
  const KEY = 'bitecity_save_v1';
  const def = () => ({
    coins: 0, xp: 0, level: 1, sp: 0,
    skills: { speed: 0, jaw: 0, appetite: 0, start: 0, cool: 0 },
    owned: ['classic'], skin: 'classic', ability: 'dash',
    best: 0,
    stats: { eaten: 0, destroyed: 0, bosses: 0, runs: 0, golden: 0, roadkill: 0, drives: 0, towers: 0, time: 0 },
    ach: {}, secrets: [], daily: null, runs: [],
    settings: { sound: true, quality: BC.U.isMobile ? 'low' : 'high', sens: 1 },
  });
  const S = BC.Save = {
    d: null, dirty: false, ok: true,
    load() {
      let raw = null;
      try { raw = JSON.parse(localStorage.getItem(KEY)); } catch (e) { this.ok = false; }
      const D = def();
      this.d = Object.assign(D, raw || {});
      for (const k of ['skills', 'stats', 'settings']) this.d[k] = Object.assign(def()[k], (raw && raw[k]) || {});
      if (!Array.isArray(this.d.owned) || !this.d.owned.length) this.d.owned = ['classic'];
      return this.d;
    },
    save() {
      try { localStorage.setItem(KEY, JSON.stringify(this.d)); this.dirty = false; } catch (e) { this.ok = false; }
    },
    reset() { this.d = def(); this.save(); },
    xpNeed(l) { return Math.round(60 * Math.pow(l, 1.55)); },
  };
})(window.BC);
