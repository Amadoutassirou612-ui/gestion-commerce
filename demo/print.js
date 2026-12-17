/* ===== print.js : modèle A4 universel (facture, devis, bon de livraison, réception) ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, E = GC.esc;

  /* Montant en lettres (français) */
  GC.print.lettres = (n) => {
    n = Math.round(n); if (n === 0) return 'zéro';
    const u = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'], d = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante'];
    const c = (n, fin) => {
      if (n < 20) return u[n];
      const t = Math.floor(n / 10), r = n % 10;
      if (t === 7) return 'soixante' + (r === 1 ? ' et onze' : '-' + u[10 + r]);
      if (t === 9) return 'quatre-vingt-' + u[10 + r];
      if (t === 8) return 'quatre-vingt' + (r ? '-' + u[r] : fin ? 's' : '');
      return d[t] + (r === 1 ? ' et un' : r ? '-' + u[r] : '');
    };
    const h = (n, fin) => {
      const k = Math.floor(n / 100), r = n % 100;
      if (!k) return c(r, fin);
      return (k > 1 ? u[k] + ' ' : '') + 'cent' + (k > 1 && !r && fin ? 's' : '') + (r ? ' ' + c(r, fin) : '');
    };
    const g = [[1e9, 'milliard'], [1e6, 'million']]; let s = [];
    g.forEach(([v, nm]) => { const k = Math.floor(n / v); if (k) { s.push(h(k, false) + ' ' + nm + (k > 1 ? 's' : '')); n %= v; } });
    const m = Math.floor(n / 1000); if (m) { s.push(m === 1 ? 'mille' : h(m, false) + ' mille'); n %= 1000; }
    if (n) s.push(h(n, true));
    return s.join(' ');
  };

  const TITLES = { DE: 'DEVIS', BL: 'BON DE LIVRAISON', FA: 'FACTURE', BR: 'BON DE RÉCEPTION', AV: 'AVOIR' };

  /* Filigrane de la société (nom ou logo) sur les documents imprimés */
  GC.print.wmHTML = (soc) => { if (soc.wmdoc === false) return ''; const lg = soc.logoId && GC.db.assets[soc.logoId]; return '<div class="fx-wmk">' + (soc.wm === 'logo' && lg ? '<img src="' + lg + '" alt="">' : E(soc.nom || '')) + '</div>'; };

  /* En-tête type carnet : nom, activité, adresse, téléphones, double filet ; puis titre, numéro en rouge, ville et date */
  GC.print.header = (soc, d) => {
    const logo = soc.logoId && GC.db.assets[soc.logoId] ? '<img src="' + GC.db.assets[soc.logoId] + '" alt="">' : '';
    let h = '<div class="fx-head">' + logo + '<div class="fx-name">' + E(soc.nom) + '</div>' + (soc.activite ? '<div class="fx-act">' + E(soc.activite) + '</div>' : '') + (soc.adr ? '<div class="fx-adr">' + E(soc.adr) + '</div>' : '') + (soc.tel ? '<div class="fx-tel">Tél : ' + E(soc.tel) + '</div>' : '') + '</div>';
    if (d) h += '<div class="fx-row"><span class="fx-title">' + TITLES[d.type] + '</span><span class="fx-no">N° ' + E(d.num || 'BROUILLON') + '</span><span class="fx-date">' + (soc.ville ? E(soc.ville) + ', le ' : 'Le ') + GC.date(d.date) + '</span></div>';
    return h;
  };

  /* Document complet : un document validé est rendu depuis ses instantanés (identique à l'original) */
  GC.print.docHTML = (d) => {
    const K = D.KIND[d.type], soc = d.snap ? d.snap.soc : GC.db.soc, t = D.tiersOf(d), dev = soc.dev || GC.db.soc.dev, fmt = (n) => GC.num(n) + ' ' + dev;
    const ht = D.ht(d), ttc = D.ttc(d), pd = D.paid(d), words = GC.print.lettres(ttc), unit = dev === 'GNF' ? 'francs guinéens' : dev;
    const kind = { DE: 'le présent devis', BL: 'le présent bon de livraison', FA: 'la présente facture', BR: 'le présent bon de réception', AV: 'le présent avoir' }[d.type];
    const rows = d.lines.map((l) => '<tr><td class="c">' + l.q + (l.unite && l.unite !== 'pièce' ? ' ' + E(l.unite) : '') + '</td><td>' + E(l.nom) + (l.r ? '<div class="fx-sm">Remise ' + l.r + ' %</div>' : '') + '</td><td class="r">' + GC.num(l.pu) + '</td><td class="r">' + GC.num(D.lineAmt(l)) + '</td></tr>').join('');
    const sub = (lab, val, b) => '<tr class="tl"><td colspan="3" class="lab' + (b ? '' : ' s') + '">' + lab + '</td><td class="val' + (b ? '' : ' s') + '">' + val + '</td></tr>';
    const foot = (d.tva ? sub('Total HT', fmt(ht)) + sub('TVA (' + d.tva + ' %)', fmt(ttc - ht)) : '') + sub(d.tva ? 'TOTAL TTC' : 'TOTAL', fmt(ttc), 1) + (d.type === 'FA' && D.avTotal(d) ? sub('Avoirs déduits', '− ' + fmt(D.avTotal(d))) : '') + (K.pay && pd ? sub(K.acompte ? 'Acompte versé' : 'Déjà réglé', fmt(pd)) + sub('Reste à payer', fmt(D.reste(d))) : '');
    const legal = [soc.nif ? 'NIF / RCCM : ' + soc.nif : '', soc.email].filter(Boolean).map(E).join(' — ');
    return '<div class="fx">' + (d.statut === 'Annulé' ? '<div class="fx-wm">ANNULÉ</div>' : '') + GC.print.wmHTML(soc) + GC.print.header(soc, d) +
      '<div class="fx-client">' + (K.cli ? 'Client' : 'Fournisseur') + ' : <span>' + E(t.nom || '') + '</span></div>' +
      '<table class="fx-t"><thead><tr><th style="width:14%">Quantité</th><th>Désignation</th><th style="width:17%">Prix unitaire</th><th style="width:19%">Prix total</th></tr></thead><tbody>' + rows + '</tbody><tfoot>' + foot + '</tfoot></table>' +
      (d.notes ? '<p class="fx-sm" style="margin:8px 0 0"><b>Note :</b> ' + E(d.notes) + '</p>' : '') +
      '<div class="fx-words">Arrêté ' + kind + ' à la somme de : <span>' + E(words.charAt(0).toUpperCase() + words.slice(1)) + ' ' + E(unit) + '</span></div><div class="fx-dots"></div>' +
      (soc.mentions ? '<div class="fx-nb"><u>NB</u> : ' + E(soc.mentions) + '</div>' : '') +
      '<div class="fx-sign"><div>Gérant' + (soc.gerant ? '<small>' + E(soc.gerant) + '</small>' : '') + '</div><div>' + (K.cli ? 'Client' : 'Fournisseur') + '</div></div>' +
      (legal ? '<div class="fx-legal">' + legal + '</div>' : '') + '</div>';
  };

  /* État des ventes du jour (même habillage que les factures) */
  GC.print.jourHTML = (date) => {
    const J = D.jour(date), soc = GC.db.soc, fmt = GC.fmt;
    const rows = J.sales.map((d) => '<tr><td>' + E(d.num) + (d.statut === 'Annulé' ? ' (annulée)' : '') + '</td><td>' + E(D.tiersOf(d).nom || 'Client de passage') + '</td><td class="r">' + GC.num(D.ttc(d)) + '</td><td class="r">' + GC.num(D.paid(d)) + '</td><td class="r">' + GC.num(Math.max(0, D.reste(d))) + '</td></tr>').join('') || '<tr><td colspan="5" class="c">Aucune vente ce jour.</td></tr>';
    const modes = Object.keys(J.byMode).map((m) => '<tr><td>' + E(m) + '</td><td class="r">' + GC.num(J.byMode[m].i) + '</td><td class="r">' + GC.num(J.byMode[m].o) + '</td><td class="r">' + GC.num(J.byMode[m].i - J.byMode[m].o) + '</td></tr>').join('') || '<tr><td colspan="4" class="c">Aucun mouvement de caisse.</td></tr>';
    const c = J.clot;
    return '<div class="fx">' + GC.print.header(soc) + '<div class="fx-row"><span class="fx-title">ÉTAT DES VENTES DU JOUR</span><span class="fx-no"></span><span class="fx-date">' + GC.date(date) + '</span></div>' +
      '<table class="fx-t" style="margin-top:10px"><thead><tr><th style="width:18%">N°</th><th>Client</th><th style="width:17%">Total</th><th style="width:17%">Payé</th><th style="width:17%">Reste dû</th></tr></thead><tbody>' + rows + '</tbody><tfoot><tr class="tl"><td colspan="2" class="lab">TOTAL DES VENTES (' + J.valid.length + ')</td><td class="val" colspan="3">' + fmt(J.ca) + ' — à crédit : ' + fmt(J.credit) + '</td></tr></tfoot></table>' +
      '<div class="fx-words" style="margin-top:16px">Encaissements du jour par mode de paiement</div><table class="fx-t" style="margin-top:6px"><thead><tr><th>Mode</th><th style="width:20%">Entrées</th><th style="width:20%">Sorties</th><th style="width:20%">Net</th></tr></thead><tbody>' + modes + '</tbody><tfoot><tr class="tl"><td class="lab">TOTAL</td><td class="val">' + GC.num(J.enc) + '</td><td class="val">' + GC.num(J.dep) + '</td><td class="val">' + fmt(J.enc - J.dep) + '</td></tr></tfoot></table>' +
      '<div class="fx-words" style="margin-top:16px">Clôture de caisse : <span>' + (c ? 'espèces attendues ' + fmt(c.theo) + ' — comptées ' + fmt(c.compte) + ' — écart ' + (c.ecart > 0 ? '+' : '') + fmt(c.ecart) + (c.note ? ' (' + E(c.note) + ')' : '') + ' — clôturé par ' + E(c.by) : 'non effectuée') + '</span></div>' +
      '<div class="fx-sign"><div>Le caissier</div><div>Le gérant' + (soc.gerant ? '<small>' + E(soc.gerant) + '</small>' : '') + '</div></div></div>';
  };

  /* Aperçu avant impression : la feuille A4 s'affiche à l'écran, puis Imprimer ou PDF */
  GC.print.preview = (html, name, log, meta) => {
    GC.S.pv = { html, name, log, meta: meta || {} };
    GC.ui.modal({ title: 'Aperçu avant impression', size: 'w', cls: 'pv', body: '<div class="pv"><div class="pv-sheet">' + html + '</div></div>', foot: '<button class="btn" data-act="mclose" style="margin-right:auto">Fermer</button><button class="btn" data-act="pvwa">' + GC.ui.ic('send') + 'WhatsApp</button><button class="btn" data-act="pvmail">' + GC.ui.ic('mail') + 'E-mail</button><button class="btn" data-act="pvpdf">' + GC.ui.ic('dl') + 'Enregistrer en PDF</button><button class="btn pri" data-act="pvprint" data-focus>' + GC.ui.ic('print') + 'Imprimer</button>' });
  };

  GC.print.doc = (d, pdf) => {
    document.getElementById('print-root').innerHTML = GC.print.docHTML(d);
    const prev = document.title; document.title = (d.num || 'Brouillon') + '-' + (D.tiersOf(d).nom || '');
    if (pdf && window.api && window.api.pdf) window.api.pdf(document.title.replace(/[^\w\-éèêàç ]+/gi, '_')).then(() => (document.title = prev));
    else { window.print(); document.title = prev; }
  };
  GC.print.html = (html, name) => { document.getElementById('print-root').innerHTML = html; window.print(); };
})();
