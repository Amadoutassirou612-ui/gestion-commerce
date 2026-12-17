/* ===== views3.js : vente rapide (comptoir), ventes du jour & clôture de caisse, sortie papier ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, ic = U.ic, V = GC.views, A = GC.act;
  GC.S.f = GC.S.f || {};

  /* ---------- Sortie papier : appelée depuis l'aperçu avant impression ---------- */
  GC.print.out = (html, name, pdf) => {
    document.getElementById('print-root').innerHTML = html;
    const prev = document.title; document.title = name;
    if (pdf && window.api && window.api.pdf) window.api.pdf(String(name).replace(/[^\w\-éèêàç ]+/gi, '_')).then(() => (document.title = prev));
    else { window.print(); document.title = prev; }
  };
  const pvOut = (pdf) => { const p = GC.S.pv; if (!p) return; if (p.log) p.log(pdf); GC.print.out(p.html, p.name, pdf); };
  A.pvprint = () => pvOut(false);
  A.pvpdf = () => pvOut(true);

  /* ---------- Vente rapide ---------- */
  const P = () => (GC.S.pos = GC.S.pos || { cart: [], q: '', client: '', nom: '', tel: '', fidele: false, mode: 'comptant', paid: '', pmode: 'Espèces', recu: '' });
  const nums = () => {
    const s = P(), t = D.ttc({ lines: s.cart, tva: GC.db.soc.tva });
    const paid = s.mode === 'comptant' ? t : s.mode === 'credit' ? 0 : Math.min(t, Math.max(0, +s.paid || 0));
    return { t, paid, reste: t - paid, chg: s.mode === 'comptant' && s.pmode === 'Espèces' ? Math.max(0, (+s.recu || 0) - t) : 0 };
  };
  const posList = () => {
    const s = P(), q = s.q.toLowerCase(), ST = D.stocks();
    const l = GC.db.articles.filter((a) => a.actif !== false && (!q || (a.nom + ' ' + a.ref + ' ' + (a.cb || '')).toLowerCase().includes(q))).slice(0, 60);
    if (!GC.db.articles.length) return '<div class="empty">Aucun article. Crée d’abord tes articles dans le menu Articles.</div>';
    return l.length ? l.map((a) => { const st = ST[a.id] || 0; return '<div class="li pos-it" data-act="posadd" data-id="' + a.id + '"><span><b>' + E(a.nom) + '</b><br><small class="mut">' + E(a.ref) + ' · ' + (st <= 0 ? '<span style="color:hsl(var(--dan))">rupture</span>' : st + ' ' + E(a.unite)) + '</small></span><b class="num">' + GC.fmt(a.pv) + '</b></div>'; }).join('') : '<div class="empty">Aucun article trouvé.</div>';
  };
  const posCart = () => {
    const s = P(), ST = D.stocks();
    if (!s.cart.length) return '<div class="empty">Panier vide : touche un article pour l’ajouter.</div>';
    return '<table class="lt"><thead><tr><th>Article</th><th style="width:132px">Quantité</th><th style="width:112px">Prix</th><th class="r">Total</th><th></th></tr></thead><tbody>' + s.cart.map((l, i) => {
      const a = D.art(l.art) || {}, low = s.mode !== 'acompte' && l.q > (ST[l.art] || 0);
      return '<tr><td><b>' + E(a.nom) + '</b>' + (low ? '<div style="color:hsl(var(--dan));font-size:12px">Stock disponible : ' + (ST[l.art] || 0) + '</div>' : '') + '</td><td><div class="row" style="gap:4px"><button class="btn sm ic" data-act="posq" data-i="' + i + '" data-dl="-1">−</button><input class="inp" type="number" min="1" data-chg="posqty" data-i="' + i + '" value="' + l.q + '" style="width:58px;text-align:center"><button class="btn sm ic" data-act="posq" data-i="' + i + '" data-dl="1">+</button></div></td>' +
        '<td><input class="inp" type="number" min="0" data-chg="posprix" data-i="' + i + '" value="' + l.pu + '"></td><td class="r num b" id="pl' + i + '">' + GC.fmt(D.lineAmt(l)) + '</td><td><button class="btn sm ic gh" data-act="posrm" data-i="' + i + '">' + ic('x') + '</button></td></tr>';
    }).join('') + '</tbody></table>';
  };
  const HINT = { comptant: '', partiel: 'Le reste devient une créance du client.', credit: 'Toute la vente est à payer plus tard.', acompte: 'Commande : la marchandise sera remise plus tard. Un document « Devis / commande » numéroté est créé avec l’acompte ; transforme-le en facture à la livraison.' };
  const posPay = () => {
    const s = P(), n = nums(), m = s.mode, cli = GC.db.tiers.filter((x) => x.type === 'cli'), need = m !== 'comptant';
    const seg = (v, l) => '<button class="' + (m === v ? 'on' : '') + '" data-act="posmode" data-v="' + v + '">' + l + '</button>';
    let h = '<label class="fld"><span>Client</span><select class="inp" data-chg="poscli"><option value="">Client de passage</option>' + cli.map((c) => '<option value="' + c.id + '"' + (s.client === c.id ? ' selected' : '') + '>' + E(c.nom) + '</option>').join('') + '</select></label>';
    if (!s.client) h += '<div class="g2"><label class="fld"><span>Nom' + (need ? ' (obligatoire)' : '') + '</span><input class="inp" data-chg="posf" data-n="nom" value="' + E(s.nom) + '"></label><label class="fld"><span>Téléphone' + (need ? ' (obligatoire)' : '') + '</span><input class="inp" data-chg="posf" data-n="tel" value="' + E(s.tel) + '"></label></div><label class="row" style="gap:8px;margin:-2px 0 12px"><input type="checkbox" data-chg="posf" data-n="fidele"' + (s.fidele ? ' checked' : '') + '> Enregistrer comme client fidèle</label>';
    h += '<div class="seg">' + seg('comptant', 'Comptant') + seg('partiel', 'Partiel') + seg('credit', 'Crédit') + seg('acompte', 'Acompte') + '</div>';
    if (m === 'partiel' || m === 'acompte') h += '<label class="fld"><span>' + (m === 'acompte' ? 'Acompte versé' : 'Montant versé maintenant') + '</span><input class="inp" type="number" min="0" data-chg="posf" data-n="paid" value="' + E(s.paid) + '"></label>';
    if (m !== 'credit') h += '<label class="fld"><span>Mode de paiement</span><select class="inp" data-chg="posf" data-n="pmode">' + ['Espèces', 'Mobile Money', 'Virement', 'Chèque'].map((x) => '<option' + (s.pmode === x ? ' selected' : '') + '>' + x + '</option>').join('') + '</select></label>';
    if (m === 'comptant' && s.pmode === 'Espèces') h += '<label class="fld"><span>Montant reçu (facultatif)</span><input class="inp" type="number" min="0" data-chg="posf" data-n="recu" value="' + E(s.recu) + '"></label>';
    h += (HINT[m] ? '<p class="mut" style="margin:0 0 10px;font-size:12.5px">' + HINT[m] + '</p>' : '') + '<div class="tot" style="margin:4px 0 14px;min-width:0"><div class="big"><span>Total</span><span class="num" id="pos-t">' + GC.fmt(n.t) + '</span></div><div><span>' + (m === 'acompte' ? 'Acompte' : 'Versé maintenant') + '</span><b class="num" id="pos-p">' + GC.fmt(n.paid) + '</b></div><div><span>Reste dû</span><b class="num" id="pos-r">' + GC.fmt(n.reste) + '</b></div>' + (m === 'comptant' && s.pmode === 'Espèces' ? '<div><span>Monnaie à rendre</span><b class="num" id="pos-c">' + GC.fmt(n.chg) + '</b></div>' : '') + '</div>';
    const dis = s.cart.length ? '' : ' disabled';
    return h + '<div class="row" style="gap:8px"><button class="btn pri" style="flex:1;justify-content:center"' + dis + ' data-act="possale" data-print="1">' + ic('print') + (m === 'acompte' ? 'Enregistrer la commande et imprimer' : 'Encaisser et imprimer') + '</button><button class="btn"' + dis + ' data-act="possale" data-print="0">' + (m === 'acompte' ? 'Enregistrer' : 'Encaisser') + '</button></div>';
  };
  const posRefresh = () => { const a = document.getElementById('pos-cart'), b = document.getElementById('pos-pay'); if (a) a.innerHTML = posCart(); if (b) b.innerHTML = posPay(); };
  const posTotals = () => {
    const s = P(), n = nums(), set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    s.cart.forEach((l, i) => set('pl' + i, GC.fmt(D.lineAmt(l)))); set('pos-t', GC.fmt(n.t)); set('pos-p', GC.fmt(n.paid)); set('pos-r', GC.fmt(n.reste)); set('pos-c', GC.fmt(n.chg));
  };

  V.vente = () => {
    const s = P();
    return '<div class="wrap">' + U.head('Vente rapide', 'Comptoir : client de passage ou fidèle ; comptant, partiel, crédit ou acompte.', s.cart.length ? '<button class="btn" data-act="posclear">Vider le panier</button>' : '') +
      '<div class="pos"><div class="card"><div class="cb"><input class="inp qs-in" data-posq="1" placeholder="Rechercher un article (nom ou référence)…" value="' + E(s.q) + '" autocomplete="off"><div id="pos-list" style="margin-top:10px;max-height:62vh;overflow:auto">' + posList() + '</div></div></div>' +
      '<div><div class="card" style="margin-bottom:14px"><div class="cb" id="pos-cart">' + posCart() + '</div></div><div class="card"><div class="cb" id="pos-pay">' + posPay() + '</div></div></div></div></div>';
  };
  A.posadd = (el) => { const s = P(), a = D.art(el.dataset.id), l = s.cart.find((x) => x.art === a.id); if (l) l.q++; else s.cart.push({ art: a.id, q: 1, pu: a.pv, r: 0 }); posRefresh(); };
  A.posq = (el) => { const s = P(), l = s.cart[+el.dataset.i]; l.q = Math.max(1, l.q + +el.dataset.dl); posRefresh(); };
  A.posrm = (el) => { P().cart.splice(+el.dataset.i, 1); posRefresh(); };
  A.posclear = () => { GC.S.pos = null; GC.app.render(); };
  A.posqty = (el) => { P().cart[+el.dataset.i].q = Math.max(1, Math.round(+el.value) || 1); posTotals(); };
  A.posprix = (el) => { P().cart[+el.dataset.i].pu = Math.max(0, +el.value || 0); posTotals(); };
  A.poscli = (el) => { P().client = el.value; posRefresh(); };
  A.posmode = (el) => { P().mode = el.dataset.v; posRefresh(); };
  A.posf = (el) => { const s = P(), n = el.dataset.n; if (n === 'fidele') s.fidele = el.checked; else s[n] = el.value; if (n === 'pmode') document.getElementById('pos-pay').innerHTML = posPay(); else posTotals(); };
  A.possale = (el) => {
    const s = P(), r = D.quickSale({ lines: s.cart.map((l) => ({ art: l.art, q: l.q, pu: l.pu, r: l.r || 0 })), client: s.client, nom: s.nom, tel: s.tel, mode: s.mode, paid: s.paid, pmode: s.pmode, fidele: s.fidele });
    if (r.err) return U.info(r.err, 'Vente non enregistrée');
    const d = r.doc; GC.S.pos = null; GC.app.render(); U.toast((d.type === 'DE' ? 'Commande enregistrée : ' : 'Vente enregistrée : facture ') + d.num);
    if (el.dataset.print === '1') V.previewDoc(d);
  };
  document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.posq !== undefined) { P().q = e.target.value; const l = document.getElementById('pos-list'); if (l) l.innerHTML = posList(); } else if (e.target.id === 'cl_m') { const x = document.getElementById('cl_e'); if (x) x.textContent = e.target.value === '' ? '—' : GC.fmt((+e.target.value || 0) - GC.S.clTheo); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.posq !== undefined) { const f = document.querySelector('#pos-list .pos-it'); if (f) { A.posadd(f); const i = document.querySelector('[data-posq]'); if (i) i.focus(); } } });

  /* ---------- Ventes du jour & clôture de caisse ---------- */
  const shift = (date, n) => { const d = new Date(date + 'T12:00:00'); d.setDate(d.getDate() + n); return GC.day(d.toISOString()); };
  V.jour = () => {
    const date = (GC.S.f.jour = GC.S.f.jour || GC.today()), J = D.jour(date), c = J.clot;
    const rows = J.sales.slice().reverse().map((d) => ({ id: d.id, d, heure: d.validated ? new Date(d.validated).toLocaleTimeString(GC.i18n.loc(), { hour: '2-digit', minute: '2-digit' }) : '', num: d.num, cli: D.tiersOf(d).nom || 'Client de passage', tot: D.ttc(d) }));
    const cols = [
      { l: 'Heure', k: 'heure' }, { l: 'N°', f: (r) => '<b>' + E(r.num) + '</b>', t: (r) => r.num }, { l: 'Client', k: 'cli' },
      { l: 'Total', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.tot) + '</span>', s: (r) => r.tot, t: (r) => String(r.tot) },
      { l: 'Payé', al: 'r', f: (r) => '<span class="num">' + GC.fmt(D.paid(r.d)) + '</span>', s: (r) => D.paid(r.d), t: () => '' },
      { l: 'Reste dû', al: 'r', f: (r) => (r.d.statut === 'Validé' ? '<span class="num">' + GC.fmt(D.reste(r.d)) + '</span>' : '—'), s: (r) => D.reste(r.d), t: () => '' },
      { l: 'Statut', f: (r) => U.badge(r.d.statut, r.d.statut === 'Validé' ? 'ok' : 'dan') + (r.d.statut === 'Validé' ? (D.reste(r.d) <= 0.5 ? ' ' + U.badge('Soldé', 'ok') : D.paid(r.d) > 0 ? ' ' + U.badge('Partiel', 'war') : ' ' + U.badge('Crédit', 'dan')) : ''), t: (r) => r.d.statut }
    ];
    const kpi = (l, v) => '<div class="card kpi"><span>' + l + '</span><b class="num">' + v + '</b></div>';
    const modes = Object.keys(J.byMode);
    return '<div class="wrap">' + U.head('Ventes du jour', 'Journal des ventes, encaissements par mode et clôture de caisse.', '<button class="btn ic" data-act="jourd" data-dl="-1">' + ic('cl') + '</button><input class="inp" type="date" style="width:160px" data-chg="jourset" value="' + date + '"><button class="btn ic" data-act="jourd" data-dl="1">' + ic('cr') + '</button><button class="btn" data-act="jourprint">' + ic('print') + 'État du jour</button>') +
      '<div class="kpis">' + kpi('Ventes (factures)', J.valid.length) + kpi('Chiffre d’affaires', GC.fmt(J.ca)) + kpi('Encaissé ce jour', GC.fmt(J.enc)) + kpi('Crédit accordé (reste dû)', GC.fmt(J.credit)) + kpi('Espèces attendues en caisse', GC.fmt(J.theo)) + '</div>' +
      '<div class="cols"><div>' + U.table('jour', cols, rows, { row: 'opendoc', search: false, empty: 'Aucune vente ce jour.' }) + '</div><div>' +
      '<div class="card" style="margin-bottom:14px"><h3>Encaissements par mode</h3><div class="cb">' + (modes.length ? modes.map((m) => '<div class="li"><span>' + E(m) + '</span><span class="num"><b>' + GC.fmt(J.byMode[m].i - J.byMode[m].o) + '</b>' + (J.byMode[m].o ? ' <small class="mut">(sorties ' + GC.fmt(J.byMode[m].o) + ')</small>' : '') + '</span></div>').join('') : '<div class="empty">Aucun mouvement de caisse.</div>') + '</div></div>' +
      '<div class="card"><h3>Clôture de caisse</h3><div class="cb">' + (c ? '<div class="li"><span>Espèces attendues</span><b class="num">' + GC.fmt(c.theo) + '</b></div><div class="li"><span>Espèces comptées</span><b class="num">' + GC.fmt(c.compte) + '</b></div><div class="li"><span>Écart</span><b class="num" style="color:hsl(var(--' + (c.ecart === 0 ? 'ok' : 'dan') + '))">' + (c.ecart > 0 ? '+' : '') + GC.fmt(c.ecart) + '</b></div><p class="mut" style="font-size:12.5px;margin:8px 0 0">Clôturée par ' + E(c.by) + ' le ' + GC.dt(c.at) + (c.note ? ' — ' + E(c.note) : '') + '</p>' : '<p class="mut" style="margin-top:0">Compte les espèces en caisse et enregistre l’écart avec le montant attendu.</p><button class="btn pri" data-act="jourclose">' + ic('lock') + 'Clôturer la caisse</button>') + '</div></div></div></div></div>';
  };
  A.jourset = (el) => { GC.S.f.jour = el.value || GC.today(); GC.app.render(); };
  A.jourd = (el) => { GC.S.f.jour = shift(GC.S.f.jour || GC.today(), +el.dataset.dl); GC.app.render(); };
  A.jourprint = () => { const date = GC.S.f.jour || GC.today(); GC.print.preview(GC.print.jourHTML(date), 'Ventes-' + date, () => GC.audit.log('rapport.imprimer', 'Rapport', date, { txt: 'État des ventes du jour imprimé : ' + GC.date(date + 'T12:00:00') })); };
  A.jourclose = () => {
    const date = GC.S.f.jour || GC.today(), J = D.jour(date); GC.S.clTheo = J.theo;
    U.modal({ title: 'Clôture de caisse — ' + GC.date(date + 'T12:00:00'), size: 'n', body: '<div class="li"><span>Espèces attendues en caisse</span><b class="num">' + GC.fmt(J.theo) + '</b></div><p class="mut" style="font-size:12.5px">Espèces encaissées moins espèces sorties (paiements fournisseurs, dépenses) pour cette journée.</p>' + U.fld('cl_m', 'Espèces comptées', '', { type: 'number', attr: 'min="0"', focus: 1 }) + '<div class="li"><span>Écart</span><b class="num" id="cl_e">—</b></div>' + U.fld('cl_n', 'Note (facultatif)', ''), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="jourclosesave">Enregistrer la clôture</button>' });
  };
  A.jourclosesave = () => {
    const v = GC.val('cl_m'); if (v === '' || !(+v >= 0)) return U.err('Saisis le montant des espèces comptées.');
    const e = D.cloturer(GC.S.f.jour || GC.today(), +v, GC.val('cl_n')); if (e) return U.err(e);
    U.close(); GC.app.render(); U.toast('Caisse clôturée.');
  };
})();
