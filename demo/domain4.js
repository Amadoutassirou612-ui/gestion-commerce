/* ===== domain4.js : durcissement (audit de sécurité) =====
   Toutes les données venant de l'écran — ou d'une requête fabriquée à la main vers le serveur —
   sont vérifiées et nettoyées avant d'atteindre la logique métier. */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, db = () => GC.db;
  const N = (x) => { const n = typeof x === 'string' && x.trim() === '' ? NaN : Number(x); return isFinite(n) ? n : NaN; };
  const S = (x, max) => String(x == null ? '' : x).slice(0, max || 200);
  const admin = () => !GC.S.user || D.CAP[GC.S.user.role] === null;
  const MODES = ['Espèces', 'Mobile Money', 'Virement', 'Chèque'];

  /* ---------- Mots de passe : PBKDF2-HMAC-SHA256 (lent volontairement), compatible avec l'ancien format ---------- */
  const H = GC.sha256raw, bin = (h) => h.replace(/../g, (x) => String.fromCharCode(parseInt(x, 16)));
  const pbkdf2 = (pw, salt, it) => {
    let k = unescape(encodeURIComponent(pw)); if (k.length > 64) k = bin(H(k)); k = k + '\0'.repeat(64 - k.length);
    let ip = '', op = ''; for (let i = 0; i < 64; i++) { ip += String.fromCharCode(k.charCodeAt(i) ^ 0x36); op += String.fromCharCode(k.charCodeAt(i) ^ 0x5c); }
    const hmac = (m) => bin(H(op + bin(H(ip + m))));
    let u = hmac(unescape(encodeURIComponent(salt)) + '\0\0\0\x01'), t = u.split('').map((c) => c.charCodeAt(0));
    for (let i = 1; i < it; i++) { u = hmac(u); for (let j = 0; j < 32; j++) t[j] ^= u.charCodeAt(j); }
    return t.map((b) => ('0' + b.toString(16)).slice(-2)).join('');
  };
  const IT = 10000;
  D.pbkdf2 = pbkdf2;
  D.hashPw = (id, pw) => 'p2$' + IT + '$' + D.pbkdf2(String(pw), 'gc|' + id, IT);
  D.legacyHash = (id, pw) => GC.sha256('gc|' + id + '|' + pw);
  /* vérifie un mot de passe ; un ancien hachage correct est remplacé par le nouveau format */
  D.checkPw = (u, pw) => {
    if (!u || !u.h) return false; pw = String(pw);
    if (u.h.startsWith('p2$')) { const p = u.h.split('$'); return D.pbkdf2(pw, 'gc|' + u.id, +p[1]) === p[2]; }
    if (u.h === D.legacyHash(u.id, pw)) { u.h = D.hashPw(u.id, pw); GC.save(); return true; }
    return false;
  };
  D.PW_MIN = 6;

  /* ---------- Code de secours du gérant : remplace un mot de passe oublié, sans aide extérieure ----------
     Le code n'est jamais enregistré en clair (seulement son empreinte PBKDF2) ; il ne sert qu'une fois. */
  const RC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sans 0/O ni 1/I, pour éviter les erreurs de lecture
  D.recNorm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  D.newRecovery = (uid) => {
    const u = db().users.find((x) => x.id === uid); if (!u || u.role !== 'Gérant') return '';
    const r = new Uint8Array(12); window.crypto.getRandomValues(r);
    let c = ''; for (let i = 0; i < r.length; i++) c += RC[r[i] % RC.length];
    u.rh = 'p2$' + IT + '$' + D.pbkdf2(c, 'gcr|' + u.id, IT);
    GC.audit.log('user.secours', 'Utilisateur', u.login, { txt: 'Nouveau code de secours généré pour ' + u.nom });
    GC.save(); return c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8);
  };
  D.changeOwnPw = (old, pw) => {
    const me = GC.S.user, u = me && db().users.find((x) => x.id === me.id); if (!u) return 'Session expirée : reconnectez-vous.';
    if (!D.checkPw(u, old)) return 'Mot de passe actuel incorrect.';
    if (String(pw || '').length < D.PW_MIN) return 'Mot de passe trop court (' + D.PW_MIN + ' caractères minimum).';
    if (String(pw) === String(old)) return 'Le nouveau mot de passe doit être différent de l’ancien.';
    u.h = D.hashPw(u.id, pw);
    GC.audit.log('user.modifier', 'Utilisateur', u.login, { txt: 'Mot de passe changé par ' + u.nom, chg: [{ k: 'Mot de passe', o: '••••', n: 'modifié' }] });
    GC.save(); return '';
  };
  D.useRecovery = (login, code, pw) => {
    const bad = 'Identifiant ou code de secours incorrect.';
    const u = db().users.find((x) => x.login === String(login || '').toLowerCase()); if (!u || !u.rh) return bad;
    const p = u.rh.split('$'); if (D.pbkdf2(D.recNorm(code), 'gcr|' + u.id, +p[1]) !== p[2]) return bad;
    if (String(pw || '').length < D.PW_MIN) return 'Mot de passe trop court (' + D.PW_MIN + ' caractères minimum).';
    u.h = D.hashPw(u.id, pw); delete u.rh;   // code utilisé : un nouveau sera donné à la connexion
    GC.audit.log('user.modifier', 'Utilisateur', u.login, { txt: 'Mot de passe remplacé avec le code de secours', chg: [{ k: 'Mot de passe', o: '••••', n: 'réinitialisé' }] });
    GC.save(); return '';
  };

  /* ---------- Documents : on ne garde que les champs saisissables ; le reste vient du serveur ---------- */
  const sd = D.saveDoc;
  D.saveDoc = function (d, validate) {
    if (!d || typeof d !== 'object' || !D.KIND[d.type]) return 'Document invalide.';
    const ex = db().docs.find((x) => x.id === d.id);
    if (ex && (ex.statut !== 'Brouillon' || ex.type !== d.type)) return 'Un document validé ne peut plus être modifié.';
    const lines = (Array.isArray(d.lines) ? d.lines : []).slice(0, 500).map((l) => ({ art: S(l && l.art, 40), q: N(l && l.q), pu: N(l && l.pu), r: N((l && l.r) || 0) }));
    if (lines.some((l) => l.art && (!(l.q > 0) || !(l.pu >= 0) || !(l.r >= 0 && l.r <= 100)))) return 'Ligne invalide : quantité, prix ou remise incorrects.';
    if (lines.some((l) => l.art && !D.art(l.art))) return 'Article introuvable.';
    if (d.tiers && !D.tie(d.tiers)) return 'Client ou fournisseur introuvable.';
    const c = { id: S(d.id || GC.uid(), 40), type: d.type, num: '', date: S(d.date, 10), tiers: S(d.tiers, 40), lines, statut: 'Brouillon',
      tva: admin() ? Math.min(100, Math.max(0, N(d.tva) || 0)) : (ex ? ex.tva : db().soc.tva), notes: S(d.notes, 2000),
      pay: ex ? ex.pay : [], created: ex ? ex.created : new Date().toISOString(), cby: ex ? ex.cby : '' };
    if (d.passage && !c.tiers) c.passage = { nom: S(d.passage.nom, 120), tel: S(d.passage.tel, 40) };
    if (d.fromDE) { const s = db().docs.find((x) => x.type === 'DE' && x.num === d.fromDE); if (!s || s.statut !== 'Validé' || s.conv) return 'Devis d’origine introuvable ou déjà transformé.'; c.fromDE = s.num; }
    if (d.fromBL) {
      const s = db().docs.find((x) => x.type === 'BL' && x.num === d.fromBL);
      if (d.type !== 'FA' || !s || s.statut !== 'Validé' || s.conv) return 'Bon de livraison d’origine introuvable ou déjà facturé.';
      const key = (ls) => ls.filter((l) => l.art).map((l) => l.art + ':' + l.q).sort().join('|');
      if (key(s.lines) !== key(lines)) return 'Les quantités doivent être celles du bon de livraison ' + s.num + '.';
      c.fromBL = s.num;
    }
    Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, c);
    return sd.call(D, d, validate);
  };
  /* ---------- Règlements ---------- */
  const py = D.pay;
  D.pay = function (id, m, mode) {
    const d = db().docs.find((x) => x.id === id); if (!d) return 'Document introuvable.';
    if (d.statut !== 'Validé' || !(D.KIND[d.type].pay || d.type === 'DE')) return 'Ce document ne peut pas recevoir de règlement.';
    m = N(m); if (!(m > 0)) return 'Saisis un montant supérieur à 0.';
    return py.call(D, id, m, MODES.includes(mode) ? mode : 'Espèces');
  };
  const rf = D.refund; D.refund = (id, m, mode) => rf(id, N(m), MODES.includes(mode) ? mode : 'Espèces');
  const qs = D.quickSale;
  D.quickSale = function (s) {
    if (!s || !Array.isArray(s.lines)) return { err: 'Ajoute au moins un article.' };
    return qs.call(D, Object.assign({}, s, { lines: s.lines.slice(0, 500).map((l) => ({ art: S(l && l.art, 40), q: N(l && l.q), pu: N(l && l.pu), r: N((l && l.r) || 0) })), paid: N(s.paid) || 0, pmode: MODES.includes(s.pmode) ? s.pmode : 'Espèces', mode: ['comptant', 'credit', 'partiel', 'acompte'].includes(s.mode) ? s.mode : 'comptant', nom: S(s.nom, 120), tel: S(s.tel, 40), client: S(s.client, 40), notes: S(s.notes, 500) }));
  };
  /* ---------- Nombres saisis ailleurs ---------- */
  const mv = D.mvManual; D.mvManual = (a, t, q, n) => { q = N(q); if (!isFinite(q)) return 'Quantité invalide.'; if (!['Entrée', 'Sortie', 'Ajustement'].includes(t)) return 'Type de mouvement invalide.'; return mv(a, t, q, S(n, 300)); };
  const cl = D.cloturer; D.cloturer = (date, compte, note) => { compte = N(compte); if (!(compte >= 0)) return 'Saisis le montant des espèces comptées.'; return cl(S(date, 10), compte, S(note, 300)); };
  const tr = D.saveTre; D.saveTre = (f) => tr(Object.assign({}, f, { m: N(f && f.m), lib: S(f && f.lib, 200), sens: f && f.sens === 'Entrée' ? 'Entrée' : 'Sortie', mode: MODES.includes(f && f.mode) ? f.mode : 'Espèces', cat: S(f && f.cat, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(f && f.date) ? f.date : GC.today() }));
  const av = D.avoir; D.avoir = (id, sel, motif, rs) => av(id, (Array.isArray(sel) ? sel : []).map((x) => ({ i: Math.floor(N(x && x.i)), q: N(x && x.q) })).filter((x) => x.i >= 0 && x.q > 0), S(motif, 300), !!rs);
  const iv = D.inventory; D.inventory = (c, n) => iv((Array.isArray(c) ? c : []).map((x) => ({ art: S(x && x.art, 40), counted: N(x && x.counted) })).filter((x) => x.counted >= 0), S(n, 300));
  const sa = D.saveArt; D.saveArt = (f, id) => { f = Object.assign({}, f); ['pa', 'pv', 'pg', 'seuil', 'stock'].forEach((k) => { f[k] = Math.max(0, N(f[k]) || 0); }); ['ref', 'nom', 'unite', 'cb'].forEach((k) => (f[k] = S(f[k], 120).trim())); return sa(f, id); };
  const su = D.saveUser;
  D.saveUser = (f, id) => {
    f = Object.assign({}, f); if (!['Gérant', 'Comptable', 'Vendeur', 'Magasinier'].includes(f.role)) return 'Profil invalide.';
    if ((!id || f.pw) && String(f.pw || '').length < D.PW_MIN) return 'Mot de passe trop court (' + D.PW_MIN + ' caractères minimum).';
    f.nom = S(f.nom, 120); f.login = S(f.login, 60).toLowerCase(); return su(f, id);
  };
})();
