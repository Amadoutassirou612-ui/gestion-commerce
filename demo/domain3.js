/* ===== domain3.js : visibilité par profil, impayés, relevés, rapports, inventaire, prix de gros ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, M = GC.M, db = () => GC.db;

  /* Le Commercial ne voit que ses propres documents ; les autres profils voient tout */
  D.vis = () => { const u = GC.S.user; if (!u || u.role !== 'Vendeur') return db().docs; return db().docs.filter((d) => (d.by || d.cby) === u.nom); };

  /* Auteur du brouillon + coût d'achat figé à la validation (marge fiable) */
  const sd = D.saveDoc;
  D.saveDoc = function (d, validate) {
    if (!d.cby && GC.S.user) d.cby = GC.S.user.nom;
    if (validate && !d.seal && d.type !== 'BR') d.lines.forEach((l) => { if (l.cu == null) { const a = D.art(l.art); if (a) l.cu = a.pa; } });
    return sd.apply(D, arguments);
  };

  /* Prix de gros (a.pg) et code-barres (a.cb) : enregistrés avec la fiche article ; le prix de gros est autorisé à la vente (domain2) */
  const as = D.saveArt;
  D.saveArt = function (f, id) {
    const r = as.apply(D, arguments);
    if (!r) { const a = id ? D.art(id) : db().articles[db().articles.length - 1]; if (a) { a.pg = Math.max(0, +f.pg || 0); a.cb = (f.cb || '').trim(); } GC.save(); }
    return r;
  };

  const days = (d) => Math.floor((new Date(GC.today()) - new Date(d)) / 86400000);
  /* Impayés par ancienneté (factures validées avec un reste dû) */
  D.aged = () => {
    const map = {};
    db().docs.filter((d) => d.type === 'FA' && d.statut === 'Validé' && D.reste(d) > 0.5).forEach((d) => {
      const t = D.tiersOf(d) || {}, key = d.tiers || 'p:' + (d.passage && (d.passage.nom || '') + (d.passage.tel || '')) , nom = t.nom || (d.passage && d.passage.nom) || 'Client de passage', tel = t.tel || (d.passage && d.passage.tel) || '';
      const o = (map[key] = map[key] || { key, tiers: d.tiers || '', nom, tel, b: [0, 0, 0, 0], total: 0, n: 0 });
      const a = days(d.date), i = a <= 30 ? 0 : a <= 60 ? 1 : a <= 90 ? 2 : 3, r = D.reste(d); o.b[i] += r; o.total += r; o.n++;
    });
    const rows = Object.values(map).sort((a, b) => b.total - a.total), tot = [0, 0, 0, 0]; rows.forEach((r) => r.b.forEach((v, i) => (tot[i] += v)));
    return { rows, tot, total: tot.reduce((s, x) => s + x, 0) };
  };
  /* Relevé d'un client : factures, avoirs, règlements, remboursements, solde courant */
  D.statement = (tid) => {
    const ev = [];
    db().docs.filter((d) => d.tiers === tid && (d.type === 'FA' || d.type === 'AV') && d.statut !== 'Brouillon').forEach((d) => {
      if (d.type === 'FA') { ev.push({ t: d.validated || d.date, lib: 'Facture ' + d.num, deb: D.ttc(d), cre: 0 }); (d.pay || []).forEach((p) => ev.push({ t: p.date || d.date, lib: (p.m < 0 ? 'Remboursement' : 'Règlement') + ' (' + (p.mode || '') + ') — ' + d.num, deb: p.m < 0 ? -p.m : 0, cre: p.m > 0 ? p.m : 0 })); }
      else ev.push({ t: d.validated || d.date, lib: 'Avoir ' + d.num + ' (facture ' + d.of + ')', deb: 0, cre: D.ttc(d) });
    });
    ev.sort((a, b) => String(a.t).localeCompare(String(b.t))); let s = 0; ev.forEach((e) => { s += e.deb - e.cre; e.solde = s; });
    return { ev, solde: s };
  };
  /* Rapport de gestion sur une période (avoirs déduits) */
  D.rapport = (from, to) => {
    const art = {}, cli = {}; let ca = 0, cout = 0;
    db().docs.filter((d) => (d.type === 'FA' || d.type === 'AV') && d.statut === 'Validé' && (!from || d.date >= from) && (!to || d.date <= to)).forEach((d) => {
      const sg = d.type === 'AV' ? -1 : 1, t = D.tiersOf(d) || {}, k = d.tiers || 'p', cl = (cli[k] = cli[k] || { nom: t.nom || 'Clients de passage', ca: 0, n: 0 });
      cl.ca += sg * D.ht(d); cl.n++;
      d.lines.forEach((l) => { const a = (art[l.art] = art[l.art] || { nom: l.nom, ref: l.ref, q: 0, ca: 0, cout: 0 }), h = M.line(l.q, l.pu, l.r), c = M.line(l.q, l.cu != null ? l.cu : ((D.art(l.art) || {}).pa || 0), 0); a.q += sg * l.q; a.ca += sg * h; a.cout += sg * c; ca += sg * h; cout += sg * c; });
    });
    const A = Object.values(art).sort((a, b) => b.ca - a.ca), C = Object.values(cli).sort((a, b) => b.ca - a.ca);
    return { art: A, cli: C, ca, cout, marge: ca - cout };
  };
  /* Inventaire physique : une seule transaction, un ajustement par écart */
  D.inventory = (counts, note) => {
    if (!D.has('stockmv')) return 'Action non autorisée pour votre profil (inventaire).';
    return GC.tx(() => {
      const ST = D.stocks(); let n = 0;
      for (const c of counts) { const a = D.art(c.art); if (!a || c.counted == null || c.counted === '' || isNaN(+c.counted) || +c.counted < 0) continue; const diff = Math.round((+c.counted - (ST[a.id] || 0)) * 1000) / 1000; if (!diff) continue; const e = D.mvManual(a.id, 'Ajustement', diff, 'Inventaire du ' + GC.today() + (note ? ' — ' + note : '')); if (e) return e; n++; }
      GC.audit.log('stock.inventaire', 'Stock', GC.today(), { txt: 'Inventaire physique : ' + n + ' ajustement(s)' + (note ? ' — ' + note : '') }); GC.save(); return null;
    }, 'inventaire');
  };
  GC.audit.LAB['stock.inventaire'] = 'Inventaire physique';
  /* Import d'articles depuis un fichier CSV (texte) : une seule transaction */
  D.importArts = (text, fname) => {
    if (!D.canWrite('art')) return 'Action non autorisée pour votre profil (article).';
    return GC.tx(() => {
      const ls = String(text || '').replace(/^\ufeff/, '').split(/\r?\n/).filter((x) => x.trim()); if (!ls.length) return 'Fichier vide.';
      const sep = ls[0].split(';').length >= ls[0].split(',').length ? ';' : ',', num = (x) => +String(x || 0).replace(/\s/g, '') || 0; let n = 0, sk = 0;
      ls.forEach((l, i) => {
        const c = l.split(sep).map((x) => x.trim().replace(/^"|"$/g, '')); if (i === 0 && isNaN(+String(c[3] || '').replace(/\s/g, ''))) return;
        if (!c[1] || (c[0] && db().articles.some((a) => a.ref === c[0]))) { sk++; return; }
        const a = { id: GC.uid(), ref: c[0] || 'A-' + GC.pad(db().seq.A), nom: c[1], unite: c[2] || 'pièce', pa: num(c[3]), pv: num(c[4]), seuil: num(c[6]) || 5, actif: true }; db().seq.A++; db().articles.push(a); n++;
        const q = num(c[5]); if (q > 0) db().mouv.push({ id: GC.uid(), art: a.id, ref: a.ref, nom: a.nom, date: new Date().toISOString(), type: 'Stock initial', q, pu: a.pa, doc: '', by: GC.S.user ? GC.S.user.nom : '', note: 'Import CSV' });
      });
      GC.audit.log('article.import', 'Article', fname || 'CSV', { txt: n + ' article(s) importé(s)' + (sk ? ', ' + sk + ' ignoré(s)' : '') }); GC.save(); return { n, sk };
    }, 'import');
  };
})();
