/* ===== domain2.js : intégrité financière, sceaux, avoirs, droits (RBAC), transactions atomiques ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, M = GC.M, db = () => GC.db;

  /* ---------- Montants exacts + totaux figés ---------- */
  D.lineAmt = (l) => M.line(l.q, l.pu, l.r);
  D.calc = (d) => M.totals(d.lines, d.tva);
  D.ht = (d) => (d.tot ? d.tot.ht : D.calc(d).ht);
  D.ttc = (d) => (d.tot ? d.tot.ttc : D.calc(d).ttc);
  D.paid = (d) => Number(M.sum((d.pay || []).map((p) => p.m)));
  D.avoirsOf = (d) => db().docs.filter((x) => x.type === 'AV' && x.statut === 'Validé' && x.of === d.num);
  D.avTotal = (d) => Number(M.sum(D.avoirsOf(d).map((a) => D.ttc(a))));
  D.reste = (d) => (d.type === 'FA' ? D.ttc(d) - D.avTotal(d) - D.paid(d) : D.ttc(d) - D.paid(d));
  D.KIND.AV = { n: 'Avoir', p: 'Avoirs', cli: true, in: true, noNew: true };
  D.fmtNum = (t, n) => (t === 'FA' ? String(n).padStart(6, '0') : t + '-' + String(n).padStart(6, '0'));
  const oldSummary = D.summary;
  D.summary = (d) => { const s = oldSummary(d); s.total = GC.fmt(D.ttc(d)); return s; };

  /* ---------- Sceau d'un document validé ---------- */
  D.sealOf = (d) => GC.sha256(JSON.stringify([d.type, d.num, d.date, d.tva || 0, d.of || '', d.snap && d.snap.tiers, d.tot, d.lines.map((l) => [l.art, l.q, l.pu, l.r || 0, l.cu || 0])]));
  D.freeze = (d) => { d.tot = D.calc(d); d.seal = D.sealOf(d); };
  D.migrateSeals = () => { let n = 0; db().docs.forEach((d) => { if (d.statut !== 'Brouillon' && d.num && !d.seal) { D.freeze(d); n++; } }); if (n) GC.save(); return n; };
  D.check = () => {
    const bad = []; db().docs.forEach((d) => { if (d.statut === 'Brouillon' || !d.seal) return; if (D.sealOf(d) !== d.seal) bad.push(d.num); });
    return { ok: !bad.length, bad, count: db().docs.filter((d) => d.seal).length };
  };

  /* ---------- Droits (RBAC) appliqués dans la couche métier ---------- */
  D.ROLE_LABEL = { 'Gérant': 'Administrateur', 'Comptable': 'Comptable', 'Vendeur': 'Commercial', 'Magasinier': 'Magasinier' };
  D.roleLabel = (r) => D.ROLE_LABEL[r] || r;
  D.ROLES.Comptable = ['dash', 'jour', 'DE', 'BL', 'FA', 'AV', 'BR', 'art', 'cli', 'fou', 'mv', 'tre', 'arch', 'audit'];
  D.WRITE.Comptable = ['tre', 'jour', 'AV']; D.ROLES.Comptable.push('rel', 'rap'); D.ROLES.Magasinier.push('inv');
  D.ROLES['Gérant'] = null; D.ROLES.Vendeur = ['dash', 'vente', 'jour', 'DE', 'BL', 'FA', 'art', 'cli', 'arch'];
  D.CAP = { 'Gérant': null, 'Comptable': ['pay', 'void', 'avoir', 'treso', 'cloture'], 'Vendeur': ['pay', 'sell'], 'Magasinier': ['stockmv'] };
  D.has = (cap) => { const u = GC.S.user; if (!u) return true; const l = D.CAP[u.role]; return l === null || (l || []).includes(cap); };
  const priceOK = (d) => {
    if (!GC.S.user || D.CAP[GC.S.user.role] === null) return null;
    if (d.fromDE || d.fromBL || d.type === 'BR') return null;
    const rm = +db().soc.remiseMax || 0;
    for (const l of d.lines) { const a = D.art(l.art); if (!a) continue; if (+l.pu !== +a.pv && !(a.pg > 0 && +l.pu === +a.pg)) return 'Vous n’avez pas le droit de modifier un prix de vente.'; if ((+l.r || 0) > rm) return 'Remise supérieure au maximum autorisé (' + rm + ' %).'; }
    return null;
  };
  D.priceViolation = priceOK;
  const CAPLAB = { soc: 'Ma Société', users: 'gestion des utilisateurs', cloture: 'clôture de caisse', void: 'annulation', avoir: 'avoir / remboursement', treso: 'caisse', pay: 'règlement', sell: 'vente', stockmv: 'mouvement de stock', price: 'prix' };
  const REFUS = (what) => (what.length > 28 ? what : 'Action non autorisée pour votre profil (' + (CAPLAB[what] || what) + ').');
  let pend = [];

  /* ---------- Transactions : tout ou rien ---------- */
  let depth = 0;
  GC.fail = (e, ctx) => { const code = 'E' + (Date.now() % 100000); try { if (window.api && window.api.logError) window.api.logError(code + ' ' + ctx + ' ' + (e && e.stack || e)); else console.error(code, ctx, e); } catch (x) { /* ignoré */ } return code; };
  GC.tx = (fn, kind) => {
    if (depth) return fn();
    const snap = {}; Object.keys(db()).forEach((k) => { if (k !== 'assets' && k !== 'audit') snap[k] = JSON.stringify(db()[k]); }); const alen = db().audit.length;
    const undo = () => { Object.keys(snap).forEach((k) => (db()[k] = JSON.parse(snap[k]))); db().audit.length = alen; };
    depth++;
    try { const r = fn(); if (kind === 'quick' && r && r.err) undo(); return r; }
    catch (e) { undo(); const code = GC.fail(e, kind || 'tx'); const m = 'Opération annulée : aucune donnée n’a été modifiée. (code ' + code + ')'; return kind === 'quick' ? { err: m } : m; }
    finally { depth--; if (!depth) flushRefus(); }
  };

  const refuse = (name, what, quick) => { const m = REFUS(what); pend.push([name, what]); if (!depth) flushRefus(); return quick ? { err: m } : m; };
  const flushRefus = () => { const l = pend; pend = []; l.forEach(([n, w]) => { try { GC.audit.log('securite.refus', 'Sécurité', n, { txt: 'Refus : ' + (CAPLAB[w] || w) }); } catch (e) { /* ignoré */ } }); };
  const guard = (name, check, kind) => {
    const f = D[name]; if (!f) return;
    D[name] = function () {
      const a = arguments, quick = kind === 'quick', why = check.apply(null, a); if (why) return refuse(name, why, quick);
      return GC.tx(() => f.apply(D, a), kind || name);
    };
  };
  const w = (ent) => (D.canWrite(ent) ? '' : 'accès en écriture ' + ent);
  const cap = (c) => (D.has(c) ? '' : c);
  const dateErr = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d.date || '') && !isNaN(new Date(d.date)) ? ((d.type === 'FA' || d.type === 'BL' || d.type === 'BR') && d.date > GC.today() ? 'date dans le futur' : '') : 'date invalide');
  const sd0 = D.saveDoc;
  D.saveDoc = function (d, validate) {
    const e0 = dateErr(d); if (e0) return 'Date invalide : ' + e0 + '.';
    const r = sd0.apply(D, arguments); if (!r && validate && d.statut === 'Validé' && !d.seal) D.freeze(d); return r;
  };
  guard('saveDoc', (d) => w(d.type) || priceOK(d));
  guard('delDraft', () => '');
  guard('cancel', () => cap('void'));
  guard('pay', () => cap('pay'));
  guard('saveTre', () => cap('treso')); guard('delTre', () => cap('treso'));
  guard('quickSale', () => cap('sell') || w('vente'), 'quick');
  guard('cloturer', () => cap('cloture'));
  guard('mvManual', () => cap('stockmv'));
  guard('delArt', () => w('art'));
  guard('saveSoc', () => cap('soc')); guard('saveUser', () => cap('users')); guard('delUser', () => cap('users'));
  const sa = D.saveArt;
  D.saveArt = function (f, id) { if (w('art')) return refuse('saveArt', 'article'); if (id && !(D.CAP[GC.S.user && GC.S.user.role] === null || !GC.S.user)) { const a = D.art(id); if (a && (+a.pa !== +f.pa || +a.pv !== +f.pv)) return refuse('saveArt', 'modification de prix'); } return GC.tx(() => sa.apply(D, [f, id]), 'saveArt'); };
  const st = D.saveTie; D.saveTie = function (f, id) { if (w(f.type === 'cli' ? 'cli' : 'fou')) return refuse('saveTie', 'fiche'); return GC.tx(() => st.apply(D, [f, id]), 'saveTie'); };
  const dt = D.delTie; D.delTie = function (id) { if (!D.isG()) return refuse('delTie', 'suppression'); return GC.tx(() => dt.apply(D, [id]), 'delTie'); };

  /* ---------- Annulation : une facture et un avoir ne s'annulent jamais (on émet un avoir) ---------- */
  const cn = D.cancel;
  D.cancel = function (id, motif) {
    const d = db().docs.find((x) => x.id === id);
    if (d && (d.type === 'FA' || d.type === 'AV')) return 'Une facture validée ne peut pas être annulée : émettez un avoir.';
    return cn.apply(D, arguments);
  };

  /* ---------- Avoir (note de crédit) ---------- */
  D.avoirable = (fa) => fa.lines.map((l, i) => { const done = D.avoirsOf(fa).reduce((s, a) => s + a.lines.filter((x) => x.src === i).reduce((t, x) => t + x.q, 0), 0); return { i, l, left: Math.round((l.q - done) * 1000) / 1000 }; });
  D.avoir = (faId, sel, motif, restock) => {
    if (!D.has('avoir')) return refuse('avoir', 'avoir');
    return GC.tx(() => {
      const fa = db().docs.find((x) => x.id === faId);
      if (!fa || fa.type !== 'FA' || fa.statut !== 'Validé') return 'Seule une facture validée peut faire l’objet d’un avoir.';
      if (!(motif || '').trim()) return 'Le motif est obligatoire.';
      const av = D.avoirable(fa), lines = [];
      for (const s of sel) { const o = av[s.i]; if (!o || !(s.q > 0)) continue; if (s.q > o.left + 1e-9) return 'Quantité d’avoir supérieure à la quantité facturée restante (' + o.l.nom + ').'; lines.push(Object.assign({}, o.l, { q: s.q, src: s.i })); }
      if (!lines.length) return 'Choisissez au moins une ligne à créditer.';
      const now = new Date().toISOString(), n = { id: GC.uid(), type: 'AV', num: D.mkNum('AV'), date: GC.today(), tiers: fa.tiers, passage: fa.passage, lines, tva: fa.tva, statut: 'Validé', pay: [], notes: 'Avoir sur facture ' + fa.num + ' — ' + motif, of: fa.num, motif, restock: !!restock, created: now, validated: now, by: GC.S.user ? GC.S.user.nom : '' };
      n.snap = JSON.parse(JSON.stringify(fa.snap || { tiers: D.tiersOf(fa), soc: db().soc })); D.freeze(n);
      if (n.tot.ttc > D.ttc(fa) - D.avTotal(fa) + 1) return 'Le total de l’avoir dépasse le solde de la facture.';
      db().docs.push(n);
      if (restock) lines.forEach((l) => db().mouv.push({ id: GC.uid(), art: l.art, ref: l.ref, nom: l.nom, date: now, type: 'Retour ' + n.num, q: l.q, pu: l.pu * (1 - (l.r || 0) / 100), doc: n.num, by: n.by, note: motif }));
      GC.audit.log('doc.avoir', 'Avoir', n.num, { txt: 'Avoir ' + n.num + ' sur la facture ' + fa.num + ' — ' + GC.fmt(n.tot.ttc) + ' — motif : ' + motif, snap: D.summary(n) });
      GC.save(); return null;
    }, 'avoir');
  };
  /* Remboursement du trop-perçu (facture payée puis créditée) */
  D.refund = (faId, m, mode) => {
    if (!D.has('avoir')) return refuse('refund', 'remboursement');
    return GC.tx(() => {
      const fa = db().docs.find((x) => x.id === faId); if (!fa || fa.type !== 'FA') return 'Facture introuvable.';
      const due = -D.reste(fa); if (!(m > 0)) return 'Saisis un montant supérieur à 0.'; if (m > due) return 'Montant supérieur au trop-perçu (' + GC.fmt(due) + ').';
      fa.pay.push({ id: GC.uid(), date: new Date().toISOString(), mode: mode || 'Espèces', m: -m, refund: true, by: GC.S.user ? GC.S.user.nom : '' });
      GC.audit.log('reglement', 'Facture', fa.num, { txt: 'Remboursement client ' + GC.fmt(m) + ' (' + (mode || 'Espèces') + ')' }); GC.save(); return null;
    }, 'refund');
  };
  GC.audit.LAB['securite.refus'] = 'Refus de sécurité'; GC.audit.LAB['doc.avoir'] = 'Avoir émis';
  const oc = D.cash; D.cash = function () { return oc.apply(D, arguments).map((x) => { if (x.auto && x.m < 0 && /^Règlement/.test(x.l)) x.l = x.l.replace(/^Règlement/, 'Remboursement'); return x; }); };
})();
