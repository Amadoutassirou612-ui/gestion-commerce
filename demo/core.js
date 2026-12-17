/* ===== core.js : espace de noms, utilitaires, SHA-256, stockage ===== */
(function () {
  'use strict';
  const GC = (window.GC = { db: null, S: { page: 'dash', user: null, tb: {}, modals: [] }, views: {}, act: {}, ui: {}, dom: {}, audit: {}, print: {} });

  GC.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  GC.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
  GC.pad = (n) => String(n).padStart(4, '0');
  GC.num = (n) => Math.round(+n || 0).toLocaleString(GC.i18n.loc());
  GC.fmt = (n) => GC.num(n) + ' ' + GC.db.soc.dev;
  GC.date = (d) => (d ? new Date(d).toLocaleDateString(GC.i18n.loc()) : '');
  GC.dt = (d) => new Date(d).toLocaleString(GC.i18n.loc(), { dateStyle: 'short', timeStyle: 'medium' });
  GC.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  GC.day = (iso) => GC.mkey(new Date(iso)) + '-' + String(new Date(iso).getDate()).padStart(2, '0');
  GC.mkey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  GC.val = (id) => { const e = document.getElementById(id); return e ? String(e.value).trim() : ''; };
  GC.raw = (id) => { const e = document.getElementById(id); return e ? e.value : ''; };

  /* SHA-256 synchrone (chaîne binaire en entrée, hex en sortie) */
  function sha256(ascii) {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const maxWord = Math.pow(2, 32); let result = '', words = [], i, j;
    const bitLen = ascii.length * 8;
    let hash = (sha256.h = sha256.h || []), k = (sha256.k = sha256.k || []), pc = k.length;
    const comp = {};
    for (let c = 2; pc < 64; c++) {
      if (!comp[c]) {
        for (i = 0; i < 313; i += c) comp[i] = c;
        hash[pc] = (Math.pow(c, 0.5) * maxWord) | 0;
        k[pc++] = (Math.pow(c, 1 / 3) * maxWord) | 0;
      }
    }
    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (i = 0; i < ascii.length; i++) { j = ascii.charCodeAt(i); words[i >> 2] |= j << (((3 - i) % 4) * 8); }
    words[words.length] = (bitLen / maxWord) | 0;
    words[words.length] = bitLen;
    for (j = 0; j < words.length;) {
      const w = words.slice(j, (j += 16)), old = hash;
      hash = hash.slice(0, 8);
      for (i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2], a = hash[0], e = hash[4];
        const t1 = hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + k[i] +
          (w[i] = i < 16 ? w[i] : (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
      }
      for (i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
    }
    for (i = 0; i < 8; i++) for (j = 3; j + 1; j--) { const b = (hash[i] >> (j * 8)) & 255; result += (b < 16 ? 0 : '') + b.toString(16); }
    return result;
  }
  GC.sha256 = (s) => sha256(unescape(encodeURIComponent(s)));
  GC.sha256raw = sha256; // octets (chaîne binaire) → empreinte hexadécimale

  /* Différences champ par champ (ancienne -> nouvelle valeur) */
  GC.diff = (a, b, labels) => {
    const out = [];
    Object.keys(Object.assign({}, a, b)).forEach((k) => {
      if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) out.push({ k: (labels && labels[k]) || k, o: a[k] == null ? '' : a[k], n: b[k] == null ? '' : b[k] });
    });
    return out;
  };

  /* ===== Modèle de données ===== */
  GC.defaults = () => ({
    v: 3,
    soc: { nom: 'Ma société', gerant: '', adr: '', tel: '', email: '', nif: '', dev: 'GNF', tva: 0, mentions: '', logoId: '', activite: '', ville: 'Conakry', remiseMax: 0, wm: 'nom', wmui: true, wmdoc: true },
    assets: {}, users: [], tiers: [], articles: [], docs: [], mouv: [], tre: [], audit: [], clot: [],
    seq: { A: 1, C: 1, F: 1, DE: 1, BL: 1, FA: 1, BR: 1, AV: 1 }, prefs: { theme: 'auto' }
  });
  GC.normalize = (db) => {
    const d = GC.defaults();
    Object.keys(d).forEach((k) => { if (db[k] == null) db[k] = d[k]; });
    Object.keys(d.soc).forEach((k) => { if (db.soc[k] == null) db.soc[k] = d.soc[k]; });
    Object.keys(d.seq).forEach((k) => { if (db.seq[k] == null) db.seq[k] = 1; });
    return db;
  };

  /* Migration depuis la version 2 (localStorage 'gc1') */
  GC.migrate = (o) => {
    const db = GC.defaults();
    Object.assign(db.soc, o.soc || {});
    db.users = (o.users || []).map((u) => ({ id: u.id, nom: u.nom, login: u.login, role: u.role, h: u.h }));
    db.tiers = o.tiers || []; db.seq = Object.assign(db.seq, o.seq || {});
    db.articles = (o.articles || []).map((a) => Object.assign({ actif: true }, a));
    const A = (id) => db.articles.find((a) => a.id === id) || {};
    const L = (l) => Object.assign({ ref: A(l.art).ref || '', nom: A(l.art).nom || '', unite: A(l.art).unite || '' }, l);
    db.docs = (o.docs || []).map((d) => {
      const t = db.tiers.find((x) => x.id === d.tiers) || {};
      const n = Object.assign({ notes: '', by: '' }, d, { lines: (d.lines || []).map(L) });
      if (d.statut !== 'Brouillon') n.snap = { tiers: { code: t.code, nom: t.nom, tel: t.tel, adr: t.adr }, soc: Object.assign({}, db.soc) };
      return n;
    });
    db.mouv = (o.mouv || []).map((m) => Object.assign({ ref: A(m.art).ref || '', nom: A(m.art).nom || '', pu: A(m.art).pa || 0, doc: '', by: '' }, m));
    db.tre = (o.tre || []).map((x) => Object.assign({ by: '' }, x));
    GC.db = db;
    GC.S.user = { nom: 'Migration', role: 'Gérant' };
    GC.audit.log('systeme.migration', 'Système', 'v2→v3', { txt: 'Données reprises de la version 2' });
    (o.log || []).forEach((l) => GC.audit.log('legacy', 'Historique v2', '', { txt: '[' + l.u + ' · ' + GC.dt(l.d) + '] ' + l.t }));
    GC.S.user = null;
    return db;
  };

  /* ===== Stockage : fichier (Electron) ou localStorage (navigateur) ===== */
  GC.init = async () => {
    let txt = window.api ? await window.api.load() : localStorage.getItem('gc3'), db = null;
    if (txt) { try { db = JSON.parse(txt); } catch (e) { if (window.api) { try { db = JSON.parse(await window.api.loadBak()); } catch (e2) { } } } }
    if (!db) {
      const old = localStorage.getItem('gc1');
      db = old ? GC.migrate(JSON.parse(old)) : GC.defaults();
      GC.db = db;
    }
    GC.db = GC.normalize(db);
    GC.flush();
  };
  GC.saveFailed = () => { if (GC.ui && GC.ui.toast) GC.ui.toast('Enregistrement impossible : libérez de l’espace disque ou contactez le support. Ne fermez pas l’application.', true); };
  GC.save = () => { clearTimeout(GC._t); GC._t = setTimeout(GC.flush, 250); };
  GC.flush = () => {
    clearTimeout(GC._t);
    const t = JSON.stringify(GC.db);
    if (window.api) Promise.resolve(window.api.save(t)).then((ok) => { if (ok === false) GC.saveFailed(); }).catch(() => GC.saveFailed()); else { try { localStorage.setItem('gc3', t); } catch (e) { } }
  };
  window.addEventListener('beforeunload', () => { if (!GC.db) return; const t = JSON.stringify(GC.db); if (window.api && window.api.saveSync) window.api.saveSync(t); else GC.flush(); });
})();
