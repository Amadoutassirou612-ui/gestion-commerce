/* ===== domain.js : règles métier (documents, stock, caisse, référentiels) — toute écriture est tracée ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom;
  const db = () => GC.db;

  D.KIND = {
    DE: { n: 'Devis', p: 'Devis', cli: true, pay: true, acompte: true },
    BL: { n: 'Bon de livraison', p: 'Bons de livraison', cli: true, out: true },
    FA: { n: 'Facture', p: 'Factures', cli: true, out: true, pay: true },
    BR: { n: 'Réception', p: 'Réceptions (achats)', cli: false, pay: true }
  };
  D.ROLES = { 'Gérant': null, 'Vendeur': ['dash', 'vente', 'jour', 'DE', 'BL', 'FA', 'art', 'cli', 'arch'], 'Magasinier': ['dash', 'art', 'fou', 'BR', 'mv', 'arch'] };
  D.WRITE = { 'Gérant': null, 'Vendeur': ['cli', 'vente', 'jour', 'DE', 'BL', 'FA'], 'Magasinier': ['art', 'fou', 'BR', 'mv'] };
  const inList = (map, k) => { const u = GC.S.user; if (!u) return true; const l = map[u.role]; return !l || l.includes(k); };
  D.can = (page) => inList(D.ROLES, page);
  D.canWrite = (ent) => inList(D.WRITE, ent);
  D.isG = () => !GC.S.user || GC.S.user.role === 'Gérant';

  D.art = (id) => db().articles.find((a) => a.id === id);
  D.tie = (id) => db().tiers.find((t) => t.id === id);
  D.stocks = () => { const o = {}; db().mouv.forEach((m) => (o[m.art] = (o[m.art] || 0) + m.q)); return o; };
  D.lineAmt = (l) => l.q * l.pu * (1 - (l.r || 0) / 100);
  D.ht = (d) => d.lines.reduce((s, l) => s + D.lineAmt(l), 0);
  D.ttc = (d) => D.ht(d) * (1 + (d.tva || 0) / 100);
  D.paid = (d) => (d.pay || []).reduce((s, p) => s + p.m, 0);
  D.reste = (d) => D.ttc(d) - D.paid(d);
  D.tiersOf = (d) => (d.snap ? d.snap.tiers : D.tie(d.tiers) || (d.passage ? { nom: d.passage.nom || 'Client de passage', tel: d.passage.tel || '' } : null)) || {};

  /* Résumé lisible d'un document (utilisé pour les comparatifs avant/après du journal) */
  D.summary = (d) => ({
    tiers: (D.tiersOf(d).nom || ''), date: d.date, tva: (d.tva || 0) + ' %', notes: d.notes || '',
    lignes: d.lines.map((l) => (l.nom || '?') + ' × ' + l.q + ' à ' + GC.num(l.pu) + (l.r ? ' (−' + l.r + ' %)' : '')).join(' ; ') || '(aucune)',
    total: GC.fmt(D.ttc(d))
  });

  /* Numéros : facture = 6 chiffres sans préfixe (000901) comme le carnet papier ; autres documents = préfixe + 6 chiffres */
  D.fmtNum = (t, n) => (t === 'FA' ? String(n).padStart(6, '0') : t + '-' + String(n).padStart(6, '0'));
  D.mkNum = (t) => D.fmtNum(t, db().seq[t]++);
  D.maxFA = () => db().docs.filter((d) => d.type === 'FA' && d.num).reduce((m, d) => { const x = /(\d+)$/.exec(d.num); return x ? Math.max(m, +x[1]) : m; }, 0);
  D.newDoc = (type) => ({ id: GC.uid(), type, num: '', date: GC.today(), tiers: '', lines: [D.blank()], tva: db().soc.tva, statut: 'Brouillon', pay: [], notes: '', created: new Date().toISOString() });
  D.blank = () => ({ art: '', ref: '', nom: '', unite: '', q: 1, pu: 0, r: 0 });

  /* Enregistre un brouillon ou valide (numéro continu attribué à la validation, prix et identités figés) */
  D.saveDoc = (d, validate) => {
    const K = D.KIND[d.type], now = new Date().toISOString();
    if (d.statut !== 'Brouillon') return 'Un document validé ne peut plus être modifié.';
    if (!d.tiers && !d.passage) return 'Choisis un ' + (K.cli ? 'client' : 'fournisseur') + '.';
    d.lines = d.lines.filter((l) => l.art && l.q > 0);
    if (!d.lines.length) return 'Ajoute au moins une ligne avec un article et une quantité.';
    d.lines.forEach((l) => { const a = D.art(l.art); if (a) { l.ref = a.ref; l.nom = a.nom; l.unite = a.unite; } });
    const stockOut = K.out && !d.fromBL;
    if (validate && stockOut) {
      const st = D.stocks(), need = {};
      d.lines.forEach((l) => (need[l.art] = (need[l.art] || 0) + l.q));
      for (const id in need) if (need[id] > (st[id] || 0)) return 'Stock insuffisant pour ' + D.art(id).nom + ' : ' + (st[id] || 0) + ' disponible(s).';
    }
    const ex = db().docs.find((x) => x.id === d.id), before = ex ? D.summary(ex) : null;
    if (ex) db().docs[db().docs.indexOf(ex)] = d; else db().docs.push(d);
    if (validate) {
      d.num = D.mkNum(d.type); d.statut = 'Validé'; d.validated = now; d.by = GC.S.user.nom;
      if (d.fromDE) { const src = db().docs.find((x) => x.type === 'DE' && x.num === d.fromDE); if (src) { if ((src.pay || []).length) { d.pay = (d.pay || []).concat(src.pay); src.pay = []; GC.audit.log('reglement', 'Devis', src.num, { txt: 'Acompte(s) transféré(s) vers la facture ' + d.num }); } src.conv = d.num; } }
      const t = D.tie(d.tiers) || D.tiersOf(d), soc = Object.assign({}, db().soc); delete soc.tva;
      d.snap = { tiers: { code: t.code, nom: t.nom, tel: t.tel, adr: t.adr, email: t.email }, soc };
      d.lines.forEach((l) => {
        if (d.type !== 'BR') l.cu = (D.art(l.art) || {}).pa || 0;
        if (d.type !== 'DE' && !(K.out && d.fromBL)) db().mouv.push({ id: GC.uid(), art: l.art, ref: l.ref, nom: l.nom, date: now, type: (d.type === 'BR' ? 'Réception ' : d.type === 'FA' ? 'Vente ' : 'Livraison ') + d.num, q: (d.type === 'BR' ? 1 : -1) * l.q, pu: l.pu * (1 - (l.r || 0) / 100), doc: d.num, by: d.by, note: '' });
      });
      GC.audit.log('doc.valider', K.n, d.num, { txt: K.n + ' validé(e) — ' + GC.fmt(D.ttc(d)), snap: D.summary(d) });
    } else if (ex) GC.audit.log('doc.modifier', K.n, 'Brouillon', { txt: 'Brouillon modifié', chg: GC.diff(before, D.summary(d)) });
    else GC.audit.log('doc.creer', K.n, 'Brouillon', { txt: K.n + ' (brouillon) créé(e)', snap: D.summary(d) });
    GC.save(); return null;
  };

  D.delDraft = (id) => {
    const d = db().docs.find((x) => x.id === id); if (!d || d.statut !== 'Brouillon') return 'Seuls les brouillons peuvent être supprimés.';
    db().docs = db().docs.filter((x) => x.id !== id);
    GC.audit.log('doc.supprimer', D.KIND[d.type].n, 'Brouillon', { txt: 'Brouillon supprimé', snap: D.summary(d) }); GC.save(); return null;
  };

  /* Annulation motivée : contre-passation du stock, le document reste archivé */
  D.cancel = (id, motif) => {
    const d = db().docs.find((x) => x.id === id), K = D.KIND[d.type], now = new Date().toISOString();
    if (!motif) return 'Le motif est obligatoire.';
    if (d.statut !== 'Validé') return 'Seul un document validé peut être annulé.';
    if (d.conv) return 'Ce document a été transformé en facture ' + d.conv + ' : annule plutôt cette facture.';
    if (D.paid(d) > 0) return 'Ce document a des règlements enregistrés : il ne peut pas être annulé.';
    const mv = db().mouv.filter((m) => m.doc === d.num);
    if (d.type === 'BR') { const st = D.stocks(); for (const m of mv) if ((st[m.art] || 0) - m.q < 0) return 'Annulation impossible : une partie du stock reçu a déjà été vendue (' + m.nom + ').'; }
    mv.forEach((m) => db().mouv.push({ id: GC.uid(), art: m.art, ref: m.ref, nom: m.nom, date: now, type: 'Annulation ' + d.num, q: -m.q, pu: m.pu, doc: d.num, by: GC.S.user.nom, note: motif }));
    d.statut = 'Annulé'; d.cancel = { d: now, by: GC.S.user.nom, motif };
    GC.audit.log('doc.annuler', K.n, d.num, { txt: K.n + ' annulé(e) — motif : ' + motif, chg: [{ k: 'Statut', o: 'Validé', n: 'Annulé' }] }); GC.save(); return null;
  };

  D.pay = (id, m, mode) => {
    const d = db().docs.find((x) => x.id === id);
    if (!(m > 0)) return 'Saisis un montant supérieur à 0.';
    if (m > D.reste(d) + 0.5) return 'Montant trop élevé (reste dû : ' + GC.fmt(D.reste(d)) + ').';
    d.pay.push({ id: GC.uid(), date: new Date().toISOString(), mode, m, by: GC.S.user.nom });
    GC.audit.log('reglement', D.KIND[d.type].n, d.num, { txt: (d.type === 'FA' ? 'Règlement reçu ' : d.type === 'DE' ? 'Acompte reçu ' : 'Paiement fournisseur ') + GC.fmt(m) + ' (' + mode + ')', chg: [{ k: 'Reste dû', o: GC.fmt(D.reste(d) + m), n: GC.fmt(D.reste(d)) }] }); GC.save(); return null;
  };

  /* Facture issue d'un devis ou d'un bon de livraison (prix repris à l'identique ; un BL a déjà sorti le stock) */
  D.convert = (src) => {
    const n = D.newDoc('FA'); n.tiers = src.tiers; n.tva = src.tva; n.notes = 'Réf. ' + src.num;
    n.lines = JSON.parse(JSON.stringify(src.lines)).map((l) => { delete l.cu; return l; });
    if (src.type === 'BL') n.fromBL = src.num; if (src.type === 'DE') n.fromDE = src.num; if (src.passage) n.passage = Object.assign({}, src.passage); return n;
  };

  /* ===== Trésorerie ===== */
  D.cash = () => {
    const ev = [];
    db().docs.forEach((d) => (d.pay || []).forEach((p) => ev.push({ id: 'p' + p.id, t: p.date, l: (d.type === 'FA' ? 'Règlement ' : d.type === 'DE' ? 'Acompte ' : 'Paiement fournisseur ') + d.num + ' — ' + (D.tiersOf(d).nom || ''), mo: p.mode, m: D.KIND[d.type].cli ? p.m : -p.m, by: p.by, auto: 1 })));
    db().tre.forEach((x) => ev.push({ id: x.id, t: x.date, l: x.lib + (x.cat ? ' (' + x.cat + ')' : ''), mo: x.mode, m: x.m, by: x.by }));
    ev.sort((a, b) => (a.t < b.t ? -1 : 1)); let s = 0;
    return ev.map((x) => ((s += x.m), Object.assign(x, { solde: s })));
  };
  D.saveTre = (f) => {
    if (!f.lib) return 'Saisis un libellé.'; if (!(f.m > 0)) return 'Saisis un montant supérieur à 0.';
    const today = GC.today() === f.date, x = { id: GC.uid(), date: today ? new Date().toISOString() : new Date(f.date).toISOString(), lib: f.lib, cat: f.cat, mode: f.mode, m: f.sens === 'Entrée' ? f.m : -f.m, by: GC.S.user.nom };
    db().tre.push(x); GC.audit.log('caisse.ajouter', 'Caisse', f.sens, { txt: f.sens + ' ' + GC.fmt(f.m) + ' — ' + f.lib, snap: { cat: f.cat, mode: f.mode } }); GC.save(); return null;
  };
  D.delTre = (id) => {
    const x = db().tre.find((t) => t.id === id); if (!x) return 'Seules les opérations saisies à la main peuvent être supprimées.';
    db().tre = db().tre.filter((t) => t.id !== id);
    GC.audit.log('caisse.supprimer', 'Caisse', x.m > 0 ? 'Entrée' : 'Sortie', { txt: 'Opération supprimée : ' + x.lib + ' (' + GC.fmt(Math.abs(x.m)) + ')', snap: x }); GC.save(); return null;
  };

  /* ===== Vente rapide : client de passage ou enregistré ; comptant, crédit, partiel ou acompte (commande) ===== */
  D.quickSale = (s) => {
    const lines = s.lines.filter((l) => l.art && l.q > 0); if (!lines.length) return { err: 'Ajoute au moins un article.' };
    const nom = (s.nom || '').trim(), tel = (s.tel || '').trim(), reg = !!s.client;
    if (s.mode !== 'comptant' && !reg && !(nom && tel)) return { err: 'Pour un crédit, un paiement partiel ou un acompte, indique le nom et le téléphone du client (ou choisis un client enregistré).' };
    if (s.fidele && !reg && !(nom && tel)) return { err: 'Pour enregistrer un client fidèle, indique son nom et son téléphone.' };
    const d = D.newDoc(s.mode === 'acompte' ? 'DE' : 'FA'); d.lines = lines.map((l) => Object.assign(D.blank(), l)); d.notes = s.notes || '';
    if (reg) d.tiers = s.client; else d.passage = { nom, tel };
    const total = D.ttc(d); let pay = 0;
    if (s.mode === 'comptant') pay = total;
    else if (s.mode === 'partiel' || s.mode === 'acompte') {
      pay = +s.paid || 0; if (!(pay > 0)) return { err: 'Saisis le montant versé.' };
      if (s.mode === 'partiel' && pay >= total - 0.5) return { err: 'Le montant versé couvre déjà le total : choisis « Comptant ».' };
      if (pay > total + 0.5) return { err: 'Le montant versé dépasse le total.' };
    }
    const e = D.saveDoc(d, true); if (e) return { err: e };
    if (s.fidele && !reg) {
      const f = { type: 'cli', code: 'C-' + GC.pad(db().seq.C), nom, tel, adr: '', email: '' };
      if (!D.saveTie(f)) { const t = db().tiers[db().tiers.length - 1]; d.tiers = t.id; delete d.passage; }
    }
    if (pay > 0) { const er = D.pay(d.id, pay, s.pmode || 'Espèces'); if (er) return { err: er }; }
    GC.save(); return { doc: d };
  };

  /* ===== Journal du jour et clôture de caisse ===== */
  D.jour = (date) => {
    const sales = D.vis().filter((d) => d.type === 'FA' && d.statut !== 'Brouillon' && d.date === date), valid = sales.filter((d) => d.statut === 'Validé');
    const mv = D.cash().filter((x) => GC.day(x.t) === date), byMode = {}; let enc = 0, dep = 0;
    mv.forEach((x) => { const o = (byMode[x.mo] = byMode[x.mo] || { i: 0, o: 0 }); if (x.m > 0) { o.i += x.m; enc += x.m; } else { o.o -= x.m; dep -= x.m; } });
    const esp = byMode['Espèces'] || { i: 0, o: 0 };
    return { date, sales, valid, ca: valid.reduce((s, d) => s + D.ttc(d), 0), credit: valid.reduce((s, d) => s + Math.max(0, D.reste(d)), 0), mv, byMode, enc, dep, theo: esp.i - esp.o, clot: db().clot.find((c) => c.date === date) || null };
  };
  D.cloturer = (date, compte, note) => {
    const J = D.jour(date); if (J.clot) return 'Cette journée est déjà clôturée.';
    const c = { id: GC.uid(), date, theo: J.theo, compte, ecart: compte - J.theo, note: note || '', at: new Date().toISOString(), by: GC.S.user.nom };
    db().clot.push(c); GC.audit.log('caisse.cloture', 'Caisse', date, { txt: 'Clôture de caisse du ' + GC.date(date) + ' : espèces attendues ' + GC.fmt(c.theo) + ', comptées ' + GC.fmt(compte), chg: [{ k: 'Écart', o: GC.fmt(0), n: GC.fmt(c.ecart) }] }); GC.save(); return null;
  };

  /* ===== Stock ===== */
  D.mvManual = (artId, type, q, note) => {
    const a = D.art(artId); if (!a) return 'Choisis un article.'; if (!q || (type !== 'Ajustement' && q < 0)) return 'Quantité invalide.';
    const dl = type === 'Entrée' ? Math.abs(q) : type === 'Sortie' ? -Math.abs(q) : q, st = D.stocks()[a.id] || 0;
    if (st + dl < 0) return 'Stock insuffisant : ' + st + ' disponible(s).';
    db().mouv.push({ id: GC.uid(), art: a.id, ref: a.ref, nom: a.nom, date: new Date().toISOString(), type, q: dl, pu: a.pa, doc: '', by: GC.S.user.nom, note });
    GC.audit.log('stock.mouvement', 'Article', a.ref, { txt: type + ' ' + (dl > 0 ? '+' : '') + dl + ' ' + a.nom + (note ? ' — ' + note : ''), chg: [{ k: 'Stock', o: st, n: st + dl }] }); GC.save(); return null;
  };

  /* ===== Articles ===== */
  const ALAB = { ref: 'Référence', nom: 'Désignation', unite: 'Unité', pa: 'Prix d’achat', pv: 'Prix de vente', seuil: 'Seuil d’alerte', actif: 'Actif' };
  D.saveArt = (f, id) => {
    if (!f.nom) return 'Saisis la désignation.';
    if (db().articles.some((a) => a.ref === f.ref && a.id !== id)) return 'Cette référence existe déjà.';
    if (id) {
      const a = D.art(id), before = { ref: a.ref, nom: a.nom, unite: a.unite, pa: a.pa, pv: a.pv, seuil: a.seuil, actif: a.actif !== false };
      Object.assign(a, { ref: f.ref, nom: f.nom, unite: f.unite, pa: f.pa, pv: f.pv, seuil: f.seuil, actif: f.actif });
      GC.audit.log('article.modifier', 'Article', a.ref, { txt: 'Fiche article modifiée : ' + a.nom, chg: GC.diff(before, { ref: a.ref, nom: a.nom, unite: a.unite, pa: a.pa, pv: a.pv, seuil: a.seuil, actif: a.actif }, ALAB) });
    } else {
      const a = { id: GC.uid(), ref: f.ref || 'A-' + GC.pad(db().seq.A), nom: f.nom, unite: f.unite, pa: f.pa, pv: f.pv, seuil: f.seuil, actif: true }; db().seq.A++; db().articles.push(a);
      if (f.stock > 0) db().mouv.push({ id: GC.uid(), art: a.id, ref: a.ref, nom: a.nom, date: new Date().toISOString(), type: 'Stock initial', q: f.stock, pu: a.pa, doc: '', by: GC.S.user.nom, note: '' });
      GC.audit.log('article.creer', 'Article', a.ref, { txt: 'Article créé : ' + a.nom, snap: { pa: a.pa, pv: a.pv, stock: f.stock } });
    }
    GC.save(); return null;
  };
  D.delArt = (id) => {
    const a = D.art(id), used = db().mouv.some((m) => m.art === id) || db().docs.some((d) => d.lines.some((l) => l.art === id));
    if (used) { a.actif = false; GC.audit.log('article.archiver', 'Article', a.ref, { txt: 'Article archivé (historique conservé) : ' + a.nom, chg: [{ k: 'Actif', o: true, n: false }] }); GC.save(); return 'archivé'; }
    db().articles = db().articles.filter((x) => x.id !== id);
    GC.audit.log('article.supprimer', 'Article', a.ref, { txt: 'Article supprimé : ' + a.nom, snap: a }); GC.save(); return 'supprimé';
  };

  /* ===== Tiers ===== */
  const TLAB = { code: 'Code', nom: 'Nom', tel: 'Téléphone', adr: 'Adresse', email: 'Email' };
  D.saveTie = (f, id) => {
    if (!f.nom) return 'Saisis le nom.';
    if (id) {
      const t = D.tie(id), before = { code: t.code, nom: t.nom, tel: t.tel, adr: t.adr, email: t.email || '' };
      Object.assign(t, { code: f.code, nom: f.nom, tel: f.tel, adr: f.adr, email: f.email });
      GC.audit.log('tiers.modifier', f.type === 'cli' ? 'Client' : 'Fournisseur', t.code, { txt: 'Fiche modifiée : ' + t.nom, chg: GC.diff(before, { code: t.code, nom: t.nom, tel: t.tel, adr: t.adr, email: t.email }, TLAB) });
    } else {
      const t = { id: GC.uid(), type: f.type, code: f.code, nom: f.nom, tel: f.tel, adr: f.adr, email: f.email }; db().seq[f.type === 'cli' ? 'C' : 'F']++; db().tiers.push(t);
      GC.audit.log('tiers.creer', f.type === 'cli' ? 'Client' : 'Fournisseur', t.code, { txt: 'Fiche créée : ' + t.nom, snap: { tel: t.tel, adr: t.adr } });
    }
    GC.save(); return null;
  };
  D.delTie = (id) => {
    const t = D.tie(id); if (db().docs.some((d) => d.tiers === id)) return 'Cette fiche est liée à des documents : elle ne peut pas être supprimée.';
    db().tiers = db().tiers.filter((x) => x.id !== id); GC.audit.log('tiers.supprimer', t.type === 'cli' ? 'Client' : 'Fournisseur', t.code, { txt: 'Fiche supprimée : ' + t.nom, snap: t }); GC.save(); return null;
  };

  /* ===== Société ===== */
  const SLAB = { nom: 'Raison sociale', activite: 'Activité', ville: 'Ville', gerant: 'Gérant', adr: 'Adresse', tel: 'Téléphone', email: 'Email', nif: 'NIF / RCCM', dev: 'Devise', tva: 'TVA (%)', mentions: 'Mentions', remiseMax: 'Remise maximale (%)', wm: 'Filigrane', wmui: 'Filigrane écran', wmdoc: 'Filigrane documents' };
  D.saveSoc = (f, logoData) => {
    if (!f.nom) return 'Saisis la raison sociale.';
    if (f.nextFA && f.nextFA !== db().seq.FA && f.nextFA <= D.maxFA()) return 'Le numéro ' + f.nextFA + ' est déjà utilisé : choisis un numéro supérieur à ' + D.maxFA() + '.';
    const s = db().soc, keys = Object.keys(SLAB), before = {}, after = {}; keys.forEach((k) => { before[k] = s[k]; after[k] = f[k]; });
    const chg = GC.diff(before, after, SLAB);
    if (logoData !== undefined) {
      const id = logoData ? GC.sha256(logoData).slice(0, 16) : '';
      if (id !== s.logoId) { if (id) db().assets[id] = logoData; chg.push({ k: 'Logo', o: s.logoId ? 'ancien logo' : '(aucun)', n: id ? 'nouveau logo' : '(supprimé)' }); s.logoId = id; }
    }
    if (f.nextFA && f.nextFA !== db().seq.FA) { chg.push({ k: 'Prochain n° de facture', o: D.fmtNum('FA', db().seq.FA), n: D.fmtNum('FA', f.nextFA) }); db().seq.FA = f.nextFA; }
    keys.forEach((k) => (s[k] = f[k]));
    if (chg.length) GC.audit.log('societe.modifier', 'Société', s.nom, { txt: 'Fiche société modifiée', chg });
    GC.save(); return null;
  };

  /* ===== Utilisateurs ===== */
  D.hashPw = (id, pw) => GC.sha256('gc|' + id + '|' + pw);
  D.saveUser = (f, id) => {
    if (!f.nom || !f.login) return 'Saisis le nom et l’identifiant.';
    if (db().users.some((x) => x.login === f.login && x.id !== id)) return 'Cet identifiant existe déjà.';
    if ((!id || f.pw) && f.pw.length < 4) return 'Mot de passe trop court (4 caractères minimum).';
    let u;
    if (id) {
      u = db().users.find((x) => x.id === id);
      if (u.role === 'Gérant' && f.role !== 'Gérant' && db().users.filter((x) => x.role === 'Gérant').length < 2) return 'Il doit rester au moins un gérant.';
      const chg = GC.diff({ nom: u.nom, login: u.login, role: u.role }, { nom: f.nom, login: f.login, role: f.role }); if (f.pw) chg.push({ k: 'Mot de passe', o: '••••', n: 'modifié' });
      Object.assign(u, { nom: f.nom, login: f.login, role: f.role }); GC.audit.log('user.modifier', 'Utilisateur', u.login, { txt: 'Compte modifié : ' + u.nom, chg });
    } else { u = { id: GC.uid(), nom: f.nom, login: f.login, role: f.role }; db().users.push(u); GC.audit.log('user.creer', 'Utilisateur', u.login, { txt: 'Compte créé : ' + u.nom + ' (' + u.role + ')' }); }
    if (f.pw) u.h = D.hashPw(u.id, f.pw);
    if (GC.S.user && GC.S.user.id === u.id) { GC.S.user.nom = u.nom; GC.S.user.role = u.role; }
    GC.save(); return null;
  };
  D.delUser = (id) => {
    const u = db().users.find((x) => x.id === id);
    if (GC.S.user && id === GC.S.user.id) return 'Tu ne peux pas supprimer ton propre compte.';
    if (u.role === 'Gérant' && db().users.filter((x) => x.role === 'Gérant').length < 2) return 'Il doit rester au moins un gérant.';
    db().users = db().users.filter((x) => x.id !== id); GC.audit.log('user.supprimer', 'Utilisateur', u.login, { txt: 'Compte supprimé : ' + u.nom }); GC.save(); return null;
  };
})();
