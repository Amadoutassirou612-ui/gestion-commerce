/* Gestion Commerce — Plusieurs boutiques (points de vente)
   Chaque boutique a son stock, sa caisse et sa clôture ; seul le gérant voit toutes les boutiques et leur total.
   Tant qu'il n'y a qu'une boutique (db.shops absent), rien ne change. */
(function () {
  const GC = window.GC, D = GC.dom, db = () => GC.db;
  const ARR = ['docs', 'mouv', 'tre', 'clot'];
  const MAX_SHOPS = 20;

  D.shops = () => (Array.isArray(db().shops) ? db().shops : []);
  D.multi = () => D.shops().length > 1;
  D.shopName = (id) => { const s = D.shops().find((x) => x.id === id); return s ? s.nom : ''; };
  D.mainShop = () => (D.shops()[0] || {}).id || '';
  const me = () => { const u = GC.S.user; if (!u) return null; return (u.id && db().users.find((x) => x.id === u.id)) || u; };
  /* Boutique imposée à l'utilisateur ('' = aucune : le gérant voit tout) */
  D.userShop = () => {
    if (!D.multi()) return '';
    const u = me(); if (!u) return '';
    if (u.shop && D.shops().some((s) => s.id === u.shop)) return u.shop;
    return u.role === 'Gérant' ? '' : D.mainShop();     // un employé sans boutique travaille dans la boutique principale
  };
  /* Boutique affichée : celle de l'employé, ou le choix du gérant ('all' = toutes) */
  D.viewShop = () => {
    if (!D.multi()) return 'all';
    const us = D.userShop(); if (us) return us;
    const s = GC.S.shopSel; return s && D.shops().some((x) => x.id === s) ? s : 'all';
  };
  /* Boutique dans laquelle une opération est enregistrée */
  D.opShop = () => { const v = D.viewShop(); return v === 'all' ? D.mainShop() : v; };
  const shopOf = (x) => x.shop || D.opShop();

  /* ---------- Marquage des nouvelles écritures ---------- */
  const tagNew = () => {
    if (!D.shops().length) return;
    const op = D.opShop(), docs = db().docs, byNum = {};
    docs.forEach((d) => { if (d.num && d.shop) byNum[d.num] = d.shop; });
    docs.forEach((d) => {
      if (!d.shop) d.shop = byNum[d.of] || byNum[d.fromDE] || byNum[d.fromBL] || op;   // avoir, facture issue d'un devis ou d'un BL : même boutique
      if (d.num) byNum[d.num] = d.shop;
      (d.pay || []).forEach((p) => { if (!p.shop) p.shop = d.shop; });
    });
    db().mouv.forEach((m) => { if (!m.shop) m.shop = (m.doc && byNum[m.doc]) || op; });
    db().tre.forEach((x) => { if (!x.shop) x.shop = op; });
    db().clot.forEach((c) => { if (!c.shop) c.shop = op; });
  };
  D.tagShops = tagNew;

  /* Exécuter une fonction sur les seules données d'une boutique (lecture seulement) */
  D.withShop = (shop, fn) => {
    if (!D.multi() || !shop || shop === 'all') return fn();
    const keep = {}; ARR.forEach((k) => { keep[k] = db()[k]; db()[k] = keep[k].filter((x) => shopOf(x) === shop); });
    const r0 = GC.S._rend; GC.S._rend = true;
    try { return fn(); } finally { ARR.forEach((k) => { db()[k] = keep[k]; }); GC.S._rend = r0; }
  };
  /* Paiements d'une facture rattachés à sa boutique */
  const payShop = (d, p) => p.shop || d.shop || D.opShop();

  /* ---------- Stock par boutique ---------- */
  const st0 = D.stocks;
  D.stocks = (shop) => {
    if (!D.multi() || (GC.S._rend && shop === undefined)) return st0();
    const s = shop === undefined ? D.opShop() : shop; if (s === 'all') return st0();
    const o = {}; db().mouv.forEach((m) => { if (shopOf(m) === s) o[m.art] = (o[m.art] || 0) + m.q; }); return o;
  };

  /* ---------- Caisse et clôture par boutique ---------- */
  D.cloturer = (function (orig) {
    return function (date, compte, note) {
      if (!D.multi()) return orig.apply(D, arguments);
      const s = D.viewShop(); if (s === 'all') return 'Choisissez d’abord la boutique en haut de l’écran : chaque boutique clôture sa propre caisse.';
      const J = D.withShop(s, () => D.jour(date)); if (J.clot) return 'La caisse de cette boutique est déjà clôturée pour cette journée.';
      const c = { id: GC.uid(), date, theo: J.theo, compte, ecart: compte - J.theo, note: note || '', at: new Date().toISOString(), by: GC.S.user.nom, shop: s };
      db().clot.push(c);
      GC.audit.log('caisse.cloture', 'Caisse', date, { txt: 'Clôture de caisse (' + D.shopName(s) + ') du ' + GC.date(date) + ' : espèces attendues ' + GC.fmt(c.theo) + ', comptées ' + GC.fmt(compte), chg: [{ k: 'Écart', o: GC.fmt(0), n: GC.fmt(c.ecart) }] });
      GC.save(); return null;
    };
  })(D.cloturer);

  /* ---------- Toutes les opérations marquent leurs écritures ---------- */
  ['saveDoc', 'cancel', 'pay', 'saveTre', 'quickSale', 'mvManual', 'saveArt', 'avoir', 'refund', 'inventory', 'importArts', 'cloturer'].forEach((fn) => {
    const f = D[fn]; if (typeof f !== 'function') return;
    D[fn] = function () {
      const r = f.apply(D, arguments);
      try { tagNew(); } catch (e) { /* le marquage ne doit jamais bloquer une vente */ }
      return r;
    };
  });

  /* ---------- Création / modification des boutiques (gérant) ---------- */
  D.saveShop = (nom, id) => {
    if (!D.isG()) return 'Seul le gérant peut gérer les boutiques.';
    nom = String(nom || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!nom) return 'Saisissez le nom de la boutique.';
    if (!Array.isArray(db().shops)) db().shops = [];
    const L = db().shops;
    if (L.some((s) => s.nom.toLowerCase() === nom.toLowerCase() && s.id !== id)) return 'Une boutique porte déjà ce nom.';
    if (id) {
      const s = L.find((x) => x.id === id); if (!s) return 'Boutique introuvable.';
      const o = s.nom; s.nom = nom;
      GC.audit.log('boutique.modifier', 'Boutique', nom, { txt: 'Boutique renommée : ' + o + ' → ' + nom });
    } else {
      if (L.length >= MAX_SHOPS) return 'Nombre maximum de boutiques atteint.';
      if (!L.length) {
        // première activation : tout l'historique appartient à la boutique principale
        const p = { id: 'B1', nom: (db().soc.nom && db().soc.nom !== 'Ma société' ? db().soc.nom : 'Boutique principale').slice(0, 60), created: new Date().toISOString() };
        if (p.nom.toLowerCase() === nom.toLowerCase()) p.nom = 'Boutique principale';
        L.push(p);
        ARR.forEach((k) => db()[k].forEach((x) => { if (!x.shop) x.shop = 'B1'; }));
        db().docs.forEach((d) => (d.pay || []).forEach((q) => { if (!q.shop) q.shop = d.shop; }));
        GC.audit.log('boutique.creer', 'Boutique', p.nom, { txt: 'Boutique principale : ' + p.nom + ' (tout l’historique lui est rattaché)' });
      }
      let n = L.length + 1; while (L.some((s) => s.id === 'B' + n)) n++;
      L.push({ id: 'B' + n, nom, created: new Date().toISOString() });
      GC.audit.log('boutique.creer', 'Boutique', nom, { txt: 'Nouvelle boutique : ' + nom });
    }
    GC.save(); return null;
  };

  /* ---------- Rattacher un employé à une boutique ---------- */
  D.setUserShop = (uid, shop) => {
    if (!D.isG()) return 'Seul le gérant peut rattacher un employé à une boutique.';
    const u = db().users.find((x) => x.id === uid); if (!u) return 'Utilisateur introuvable.';
    if (shop && !D.shops().some((s) => s.id === shop)) return 'Boutique introuvable.';
    const o = u.shop || ''; if (o === (shop || '')) return null;
    if (shop) u.shop = shop; else delete u.shop;
    GC.audit.log('user.modifier', 'Utilisateur', u.login, { txt: 'Boutique de ' + u.nom + ' : ' + (shop ? D.shopName(shop) : 'toutes (gérant)'), chg: [{ k: 'Boutique', o: o ? D.shopName(o) : '—', n: shop ? D.shopName(shop) : '—' }] });
    GC.save(); return null;
  };

  /* ---------- Transfert de marchandise entre deux boutiques (gérant) ---------- */
  D.transfer = (artId, q, from, to, note) => {
    if (!D.isG()) return 'Seul le gérant peut transférer du stock entre boutiques.';
    if (!D.multi()) return 'Il faut au moins deux boutiques.';
    const a = D.art(artId); if (!a) return 'Choisissez un article.';
    q = Math.floor(Number(q)); if (!(q > 0) || q > 1e9) return 'Quantité invalide.';
    if (!D.shops().some((s) => s.id === from) || !D.shops().some((s) => s.id === to)) return 'Choisissez les deux boutiques.';
    if (from === to) return 'Choisissez deux boutiques différentes.';
    const dispo = D.stocks(from)[a.id] || 0; if (q > dispo) return 'Stock insuffisant dans ' + D.shopName(from) + ' : ' + dispo + ' disponible(s).';
    const now = new Date().toISOString(), by = GC.S.user.nom, n = String(note || '').slice(0, 200), base = { art: a.id, ref: a.ref, nom: a.nom, date: now, pu: a.pa, doc: '', by, note: n };
    db().mouv.push(Object.assign({ id: GC.uid(), type: 'Transfert vers ' + D.shopName(to), q: -q, shop: from }, base));
    db().mouv.push(Object.assign({ id: GC.uid(), type: 'Transfert depuis ' + D.shopName(from), q, shop: to }, base));
    GC.audit.log('stock.transfert', 'Article', a.ref, { txt: 'Transfert de ' + q + ' ' + (a.unite || '') + ' « ' + a.nom + ' » : ' + D.shopName(from) + ' → ' + D.shopName(to) });
    GC.save(); return null;
  };

  /* ---------- Rentabilité de chaque boutique (tableau du gérant) ---------- */
  D.shopStats = (shop) => D.withShop(shop, () => {
    const now = new Date(), mk = GC.mkey(now); let ca = 0, mg = 0, enc = 0, cash = 0, cre = 0, nb = 0;
    db().docs.forEach((d) => {
      if (d.statut !== 'Validé') { (d.pay || []).forEach((p) => { cash += (D.KIND[d.type].cli ? 1 : -1) * p.m; }); return; }
      const k = (d.date || '').slice(0, 7);
      if (d.type === 'FA') { cre += Math.max(0, D.reste(d)); if (k === mk) { nb++; ca += D.ttc(d); d.lines.forEach((l) => { mg += D.lineAmt(l) - l.q * (l.cu || 0); }); } }
      if (d.type === 'AV' && k === mk) ca -= D.ttc(d);   // même calcul que le tableau de bord
      (d.pay || []).forEach((p) => { cash += (D.KIND[d.type].cli ? 1 : -1) * p.m; if (D.KIND[d.type].cli && GC.day(p.date).slice(0, 7) === mk) enc += p.m; });
    });
    db().tre.forEach((x) => { cash += x.m; });
    const ST = D.stocks(shop === 'all' ? 'all' : undefined); let vs = 0;
    db().articles.filter((a) => a.actif !== false).forEach((a) => { vs += (ST[a.id] || 0) * (a.pa || 0); });
    return { ca, mg, enc, cash, cre, vs, nb };
  });
})();
