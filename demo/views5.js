/* ===== views5.js : relevés & impayés, rapports, inventaire, reçus, ticket de caisse, prix de gros, codes-barres ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, ic = U.ic, V = GC.views, A = GC.act, N = (x) => GC.num(x);
  GC.S.f = GC.S.f || {};
  const F = (k, d) => (GC.S.f[k] = GC.S.f[k] || d);

  /* ---------- Sorties : CSV (Excel) ---------- */
  GC.csvOut = (name, rows) => {
    const t = '﻿' + rows.map((r) => r.map((x) => '"' + (typeof x !== 'number' && /^[=+\-@\t\r]/.test(String(x == null ? '' : x)) ? "'" : '') + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    if (window.api && window.api.saveFile) window.api.saveFile(name, t).then((ok) => ok && U.toast('Fichier Excel (CSV) créé.'));
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/csv' })); a.download = name; a.click(); U.toast('Fichier Excel (CSV) créé.'); }
  };
  const tbl = (head, rows, foot) => '<div class="tw"><table class="t"><thead><tr>' + head.map((h, i) => '<th' + (i > 0 && h[0] === '#' ? ' class="r"' : '') + '>' + E(h.replace(/^#/, '')) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody>' + (foot ? '<tfoot>' + foot + '</tfoot>' : '') + '</table></div>';
  const tr = (cells, attr) => '<tr' + (attr || '') + '>' + cells.map((c, i) => '<td' + (c && c.r ? ' class="r num"' : '') + '>' + (c && c.h !== undefined ? c.h : c && c.r ? c.v : c) + '</td>').join('') + '</tr>';
  const R = (v) => ({ r: 1, v: N(v) });
  /* gabarit A4 d'un état : en-tête société + titre + tableau */
  const sheet = (title, sub, heads, rows, foot, extra) => '<div class="fx">' + GC.print.header(GC.db.soc) + '<div class="fx-row"><span class="fx-title">' + E(title) + '</span><span class="fx-no"></span><span class="fx-date">' + GC.date(GC.today() + 'T12:00:00') + '</span></div>' + (sub ? '<div class="fx-words" style="margin-top:6px">' + E(sub) + '</div>' : '') +
    '<table class="fx-t" style="margin-top:10px"><thead><tr>' + heads.map((h) => '<th>' + E(h.replace(/^#/, '')) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody>' + (foot ? '<tfoot>' + foot + '</tfoot>' : '') + '</table>' + (extra || '') + '<div class="fx-sign"><div>Le client</div><div>Le gérant' + (GC.db.soc.gerant ? '<small>' + E(GC.db.soc.gerant) + '</small>' : '') + '</div></div></div>';
  const pr = (cells) => '<tr>' + cells.map((c) => '<td' + (c && c.r ? ' class="r"' : '') + '>' + (c && c.r ? c.v : E(c)) + '</td>').join('') + '</tr>';

  /* ---------- Relevés & impayés ---------- */
  V.rel = () => {
    const s = F('rel', { tab: 'aged', cli: '' }), clients = GC.db.tiers.filter((t) => t.type === 'cli').sort((a, b) => a.nom.localeCompare(b.nom));
    const tabs = '<div class="seg" style="margin-bottom:14px"><button class="' + (s.tab === 'aged' ? 'on' : '') + '" data-act="reltab" data-v="aged">Impayés par ancienneté</button><button class="' + (s.tab === 'stmt' ? 'on' : '') + '" data-act="reltab" data-v="stmt">Relevé d’un client</button></div>';
    if (s.tab === 'aged') {
      const g = D.aged();
      return '<div class="wrap">' + U.head('Relevés & impayés', 'Qui vous doit de l’argent, et depuis combien de temps.', '<button class="btn" data-act="relcsv">' + ic('dl') + 'Excel (CSV)</button><button class="btn" data-act="relprint">' + ic('eye') + 'Imprimer</button>') + tabs +
        '<div class="kpis"><div class="card kpi"><div class="cb"><span>Total des impayés</span><b class="num">' + GC.fmt(g.total) + '</b></div></div><div class="card kpi"><div class="cb"><span>Plus de 60 jours</span><b class="num" style="color:hsl(var(--dan))">' + GC.fmt(g.tot[2] + g.tot[3]) + '</b></div></div></div>' +
        (g.rows.length ? tbl(['Client', 'Téléphone', '#0–30 j', '#31–60 j', '#61–90 j', '#+ de 90 j', '#Total'], g.rows.map((r) => tr([E(r.nom), E(r.tel), R(r.b[0]), R(r.b[1]), R(r.b[2]), R(r.b[3]), { r: 1, v: '<b>' + N(r.total) + '</b>' }], r.tiers ? ' data-act="relsel" data-id="' + r.tiers + '" style="cursor:pointer"' : '')), tr(['<b>TOTAL</b>', '', R(g.tot[0]), R(g.tot[1]), R(g.tot[2]), R(g.tot[3]), { r: 1, v: '<b>' + N(g.total) + '</b>' }])) : '<div class="card"><div class="cb empty">Aucun impayé : tous vos clients sont à jour.</div></div>') + '</div>';
    }
    const st = s.cli ? D.statement(s.cli) : null, t = s.cli ? D.tie(s.cli) : null;
    return '<div class="wrap">' + U.head('Relevés & impayés', 'Historique complet d’un client : factures, avoirs, règlements.', s.cli ? '<button class="btn" data-act="relcsv">' + ic('dl') + 'Excel (CSV)</button><button class="btn" data-act="relprint">' + ic('eye') + 'Imprimer le relevé</button>' : '') + tabs +
      '<div class="card" style="margin-bottom:14px"><div class="cb">' + U.sel('rel_c', 'Client', [['', 'Choisir…']].concat(clients.map((c) => [c.id, c.nom])), s.cli, 'data-chg="relcli"') + '</div></div>' +
      (st ? tbl(['Date', 'Opération', '#Débit', '#Crédit', '#Solde'], st.ev.map((e) => tr([GC.date(e.t), E(e.lib), R(e.deb), R(e.cre), R(e.solde)])), tr(['', '<b>SOLDE DÛ PAR LE CLIENT</b>', '', '', { r: 1, v: '<b>' + GC.fmt(st.solde) + '</b>' }])) : '<div class="card"><div class="cb empty">Choisis un client pour voir son relevé.</div></div>') + '</div>';
  };
  A.reltab = (el) => { F('rel', {}).tab = el.dataset.v; GC.app.render(); };
  A.relsel = (el) => { const s = F('rel', {}); s.tab = 'stmt'; s.cli = el.dataset.id; GC.app.render(); };
  A.relcli = (el) => { F('rel', {}).cli = el.value; GC.app.render(); };
  const agedRows = () => D.aged().rows.map((r) => [r.nom, r.tel, r.b[0], r.b[1], r.b[2], r.b[3], r.total]);
  A.relcsv = () => { const s = F('rel', {}); if (s.tab === 'aged') GC.csvOut('impayes-' + GC.today() + '.csv', [['Client', 'Téléphone', '0-30 j', '31-60 j', '61-90 j', '+90 j', 'Total']].concat(agedRows())); else { const t = D.tie(s.cli), st = D.statement(s.cli); GC.csvOut('releve-' + (t ? t.nom : '') + '-' + GC.today() + '.csv', [['Date', 'Opération', 'Débit', 'Crédit', 'Solde']].concat(st.ev.map((e) => [GC.date(e.t), e.lib, e.deb, e.cre, e.solde]))); } };
  A.relprint = () => {
    const s = F('rel', {});
    if (s.tab === 'aged') { const g = D.aged(); GC.print.preview(sheet('IMPAYÉS PAR ANCIENNETÉ', '', ['Client', 'Téléphone', '#0–30 j', '#31–60 j', '#61–90 j', '#+ 90 j', '#Total'], g.rows.map((r) => pr([r.nom, r.tel, { r: 1, v: N(r.b[0]) }, { r: 1, v: N(r.b[1]) }, { r: 1, v: N(r.b[2]) }, { r: 1, v: N(r.b[3]) }, { r: 1, v: N(r.total) }])), '<tr class="tl"><td colspan="2" class="lab">TOTAL</td>' + g.tot.map((x) => '<td class="r">' + N(x) + '</td>').join('') + '<td class="r">' + N(g.total) + '</td></tr>'), 'Impayes-' + GC.today(), () => GC.audit.log('rapport.imprimer', 'Rapport', 'impayés', { txt: 'État des impayés imprimé' })); return; }
    const t = D.tie(s.cli), st = D.statement(s.cli); GC.print.preview(sheet('RELEVÉ DE COMPTE', 'Client : ' + t.nom + (t.tel ? ' — ' + t.tel : ''), ['Date', 'Opération', '#Débit', '#Crédit', '#Solde'], st.ev.map((e) => pr([GC.date(e.t), e.lib, { r: 1, v: N(e.deb) }, { r: 1, v: N(e.cre) }, { r: 1, v: N(e.solde) }])), '<tr class="tl"><td colspan="4" class="lab">SOLDE DÛ</td><td class="r">' + GC.fmt(st.solde) + '</td></tr>'), 'Releve-' + t.nom, () => GC.audit.log('rapport.imprimer', 'Rapport', t.nom, { txt: 'Relevé client imprimé : ' + t.nom }), { tel: t.tel, email: t.email, nom: t.nom, what: 'votre relevé de compte (solde dû : ' + GC.fmt(st.solde) + ')' });
  };

  /* ---------- Rapports de gestion ---------- */
  V.rap = () => {
    const now = new Date(), s = F('rap', { from: GC.today().slice(0, 8) + '01', to: GC.today() }), g = D.rapport(s.from, s.to), tx = g.ca ? Math.round((g.marge / g.ca) * 1000) / 10 : 0;
    return '<div class="wrap">' + U.head('Rapports de gestion', 'Chiffre d’affaires et marges sur la période (avoirs déduits, hors TVA).', '<button class="btn" data-act="rapcsv">' + ic('dl') + 'Excel (CSV)</button><button class="btn" data-act="rapprint">' + ic('eye') + 'Imprimer</button>') +
      '<div class="card" style="margin-bottom:14px"><div class="cb"><div class="g2">' + U.fld('rp_f', 'Du', s.from, { type: 'date', attr: 'data-chg="rapset"' }) + U.fld('rp_t', 'Au', s.to, { type: 'date', attr: 'data-chg="rapset"' }) + '</div></div></div>' +
      '<div class="kpis"><div class="card kpi"><div class="cb"><span>Chiffre d’affaires HT</span><b class="num">' + GC.fmt(g.ca) + '</b></div></div><div class="card kpi"><div class="cb"><span>Coût d’achat des ventes</span><b class="num">' + GC.fmt(g.cout) + '</b></div></div><div class="card kpi"><div class="cb"><span>Marge brute</span><b class="num">' + GC.fmt(g.marge) + '</b><div class="dl mut">' + tx + ' %</div></div></div></div>' +
      '<div class="g2" style="align-items:start"><div><h3 style="margin:6px 0">Par article</h3>' + (g.art.length ? tbl(['Article', '#Qté', '#CA HT', '#Marge'], g.art.map((a) => tr([E(a.nom), R(a.q), R(a.ca), R(a.ca - a.cout)]))) : '<div class="empty">Aucune vente sur cette période.</div>') + '</div><div><h3 style="margin:6px 0">Par client</h3>' + (g.cli.length ? tbl(['Client', '#Factures', '#CA HT'], g.cli.map((c) => tr([E(c.nom), R(c.n), R(c.ca)]))) : '<div class="empty">Aucune vente sur cette période.</div>') + '</div></div></div>';
  };
  A.rapset = () => { const s = F('rap', {}); s.from = GC.val('rp_f') || s.from; s.to = GC.val('rp_t') || s.to; GC.app.render(); };
  A.rapcsv = () => { const s = F('rap', {}), g = D.rapport(s.from, s.to); GC.csvOut('rapport-' + s.from + '_' + s.to + '.csv', [['PAR ARTICLE'], ['Article', 'Référence', 'Quantité', 'CA HT', 'Coût', 'Marge']].concat(g.art.map((a) => [a.nom, a.ref, a.q, a.ca, a.cout, a.ca - a.cout])).concat([[], ['PAR CLIENT'], ['Client', 'Factures', 'CA HT']], g.cli.map((c) => [c.nom, c.n, c.ca]))); };
  A.rapprint = () => { const s = F('rap', {}), g = D.rapport(s.from, s.to); GC.print.preview(sheet('RAPPORT DE GESTION', 'Période du ' + GC.date(s.from + 'T12:00:00') + ' au ' + GC.date(s.to + 'T12:00:00') + ' — CA HT ' + GC.fmt(g.ca) + ' — Marge ' + GC.fmt(g.marge), ['Article', '#Qté', '#CA HT', '#Marge'], g.art.map((a) => pr([a.nom, { r: 1, v: N(a.q) }, { r: 1, v: N(a.ca) }, { r: 1, v: N(a.ca - a.cout) }])), '<tr class="tl"><td colspan="2" class="lab">TOTAL</td><td class="r">' + N(g.ca) + '</td><td class="r">' + N(g.marge) + '</td></tr>'), 'Rapport-' + s.from + '_' + s.to, () => GC.audit.log('rapport.imprimer', 'Rapport', s.from, { txt: 'Rapport de gestion imprimé' })); };

  /* ---------- Inventaire physique ---------- */
  V.inv = () => {
    const ST = D.stocks(), arts = GC.db.articles.filter((a) => a.actif !== false).sort((a, b) => a.nom.localeCompare(b.nom));
    return '<div class="wrap">' + U.head('Inventaire physique', 'Compte ton stock réel : les écarts deviennent des ajustements tracés.', '<button class="btn pri" data-act="invapply">' + ic('check') + 'Appliquer l’inventaire</button>') +
      '<div class="card" style="margin-bottom:14px"><div class="cb">' + U.fld('inv_note', 'Note (facultatif)', '', {}) + '</div></div>' +
      (arts.length ? tbl(['Article', '#Stock théorique', 'Quantité comptée', '#Écart'], arts.map((a) => '<tr><td><b>' + E(a.nom) + '</b> <small class="mut">' + E(a.ref) + '</small></td><td class="r num">' + (ST[a.id] || 0) + ' ' + E(a.unite) + '</td><td style="width:170px"><input class="inp" type="number" min="0" step="any" data-inv="' + a.id + '" data-th="' + (ST[a.id] || 0) + '" placeholder="—"></td><td class="r num" id="invd-' + a.id + '">—</td></tr>')) : '<div class="card"><div class="cb empty">Aucun article.</div></div>') + '</div>';
  };
  document.addEventListener('input', (e) => { const t = e.target; if (!t.dataset || t.dataset.inv === undefined) return; const c = document.getElementById('invd-' + t.dataset.inv); if (t.value === '') { c.textContent = '—'; c.style.color = ''; return; } const d = Math.round((+t.value - +t.dataset.th) * 1000) / 1000; c.textContent = (d > 0 ? '+' : '') + d; c.style.color = d ? (d < 0 ? 'hsl(var(--dan))' : 'hsl(var(--ok, 150 60% 35%))') : ''; });
  A.invapply = () => {
    const counts = [...document.querySelectorAll('[data-inv]')].filter((i) => i.value !== '').map((i) => ({ art: i.dataset.inv, counted: +i.value }));
    if (!counts.length) return U.err ? U.toast('Saisis au moins une quantité comptée.', true) : 0;
    const ST = D.stocks(), n = counts.filter((c) => Math.round((c.counted - (ST[c.art] || 0)) * 1000)).length;
    U.confirm(n + ' écart(s) seront enregistrés comme ajustements de stock. Continuer ?', () => { const e = D.inventory(counts, GC.val('inv_note')); if (e) return U.toast(e, true); U.toast('Inventaire appliqué.'); GC.app.render(); });
  };

  /* ---------- Reçu de paiement et ticket de caisse ---------- */
  A.drecu = () => {
    const d = GC.S.dr, p = [...(d.pay || [])].reverse().find((x) => x.m > 0); if (!p) return U.toast('Aucun règlement à imprimer.', true);
    const t = D.tiersOf(d) || {}, soc = GC.db.soc, i = d.pay.indexOf(p) + 1, no = 'REC-' + d.num + '-' + i;
    const html = '<div class="fx">' + GC.print.header(soc) + '<div class="fx-row"><span class="fx-title">REÇU DE PAIEMENT</span><span class="fx-no">N° ' + E(no) + '</span><span class="fx-date">' + GC.date(p.date || d.date) + '</span></div>' +
      '<div class="fx-words" style="margin-top:18px">Reçu de : <span>' + E(t.nom || (d.passage && d.passage.nom) || 'Client de passage') + '</span></div><div class="fx-words" style="margin-top:10px">La somme de : <span>' + E(GC.print.lettres(p.m)) + ' ' + E(soc.dev || 'GNF') + '</span> (' + GC.fmt(p.m) + ')</div>' +
      '<div class="fx-words" style="margin-top:10px">Mode de paiement : <span>' + E(p.mode || 'Espèces') + '</span></div><div class="fx-words" style="margin-top:10px">Pour : <span>règlement de la facture N° ' + E(d.num) + '</span> (total ' + GC.fmt(D.ttc(d)) + ')</div>' +
      '<div class="fx-words" style="margin-top:10px">Reste dû après ce règlement : <span>' + GC.fmt(Math.max(0, D.reste(d))) + '</span></div><div class="fx-sign"><div>Le client</div><div>Le gérant' + (soc.gerant ? '<small>' + E(soc.gerant) + '</small>' : '') + '</div></div></div>';
    GC.print.preview(html, no, () => GC.audit.log('document.imprimer', 'Reçu', no, { txt: 'Reçu de paiement imprimé ' + no }), GC.shareMeta(d, 'votre reçu de paiement N° ' + no + ' de ' + GC.fmt(p.m)));
  };
  A.dticket = () => {
    const d = GC.S.dr, soc = GC.db.soc, t = D.tiersOf(d) || {}, ln = (a, b) => '<div style="display:flex;justify-content:space-between;gap:6px"><span>' + a + '</span><span>' + b + '</span></div>';
    const html = '<div class="tk"><div style="text-align:center"><b>' + E(soc.nom || '') + '</b><br>' + E(soc.adr || '') + '<br>' + E(soc.tel || '') + '</div><hr>' + ln('Facture N°', E(d.num)) + ln('Date', GC.date(d.date)) + ln('Client', E(t.nom || (d.passage && d.passage.nom) || 'Passage')) + '<hr>' +
      d.lines.map((l) => '<div>' + E(l.nom) + '</div>' + ln(l.q + ' x ' + N(l.pu) + (l.r ? ' (-' + l.r + '%)' : ''), N(D.lineAmt(l)))).join('') + '<hr>' + (soc.tva ? ln('Sous-total HT', N(D.ht(d))) + ln('TVA ' + soc.tva + '%', N(D.ttc(d) - D.ht(d))) : '') + '<div style="font-size:15px">' + ln('<b>TOTAL</b>', '<b>' + GC.fmt(D.ttc(d)) + '</b>') + '</div>' + ln('Payé', N(D.paid(d))) + (D.reste(d) > 0.5 ? ln('Reste dû', N(D.reste(d))) : '') + '<hr><div style="text-align:center">' + E(soc.mentions || 'Merci de votre visite') + '</div></div>';
    GC.print.preview(html, 'Ticket-' + d.num, () => GC.audit.log('document.imprimer', 'Ticket', d.num, { txt: 'Ticket de caisse imprimé ' + d.num }));
  };

  /* ---------- Ventes du jour du Commercial : ses ventes seulement, pas de caisse ---------- */
  const vj = V.jour;
  V.jour = () => {
    const u = GC.S.user; if (!u || u.role !== 'Vendeur') return vj();
    const date = GC.today(), s = D.vis().filter((d) => d.type === 'FA' && d.statut === 'Validé' && d.date === date), ca = s.reduce((x, d) => x + D.ttc(d), 0);
    return '<div class="wrap">' + U.head('Mes ventes du jour', 'Les ventes que vous avez enregistrées aujourd’hui.') + '<div class="kpis"><div class="card kpi"><div class="cb"><span>Mon chiffre d’affaires</span><b class="num">' + GC.fmt(ca) + '</b></div></div><div class="card kpi"><div class="cb"><span>Ventes</span><b class="num">' + s.length + '</b></div></div></div>' +
      (s.length ? tbl(['N°', 'Client', '#Total', '#Payé', '#Reste dû'], s.map((d) => tr([E(d.num), E((D.tiersOf(d) || {}).nom || (d.passage && d.passage.nom) || 'Client de passage'), R(D.ttc(d)), R(D.paid(d)), R(Math.max(0, D.reste(d)))])) ) : '<div class="card"><div class="cb empty">Aucune vente aujourd’hui.</div></div>') + '</div>';
  };

  /* ---------- Vente rapide : tarif gros / détail et douchette code-barres ---------- */
  const vv = V.vente;
  V.vente = () => {
    const s = GC.S.pos = GC.S.pos || { cart: [], q: '', client: '', nom: '', tel: '', fidele: false, mode: 'comptant', paid: '', pmode: 'Espèces', recu: '' };
    const tg = '<div class="seg" style="margin-bottom:12px"><button class="' + (s.tarif !== 'gros' ? 'on' : '') + '" data-act="postarif" data-v="detail">Tarif détail</button><button class="' + (s.tarif === 'gros' ? 'on' : '') + '" data-act="postarif" data-v="gros">Tarif gros</button></div>';
    return vv().replace('<div class="pos">', tg + '<div class="pos">');
  };
  A.postarif = (el) => { const s = GC.S.pos; s.tarif = el.dataset.v; s.cart.forEach((l) => { const a = D.art(l.art); if (a) l.pu = s.tarif === 'gros' && a.pg > 0 ? a.pg : a.pv; }); GC.app.render(); };
  const pa = A.posadd;
  A.posadd = (el) => { pa(el); const s = GC.S.pos, a = D.art(el.dataset.id), l = s.cart.find((x) => x.art === a.id); if (s.tarif === 'gros' && a.pg > 0 && l && l.q === 1) { l.pu = a.pg; GC.app.render(); } };
  document.addEventListener('keydown', (e) => {
    const t = e.target; if (e.key !== 'Enter' || !t.dataset || t.dataset.posq === undefined) return;
    const q = t.value.trim().toLowerCase(); if (!q) return; const a = GC.db.articles.find((x) => x.actif !== false && ((x.cb && x.cb.toLowerCase() === q) || x.ref.toLowerCase() === q));
    if (a) { e.preventDefault(); e.stopImmediatePropagation(); GC.S.pos.q = ''; A.posadd({ dataset: { id: a.id } }); GC.app.render(); const i = document.querySelector('[data-posq]'); if (i) i.focus(); }
  }, true);

  /* ---------- Sauvegarde dans le compte du propriétaire (Google / OneDrive / iCloud), toujours chiffrée ---------- */
  const AND = !!window.AndroidBridge, PC = !!(window.api && window.api.cloudGet);
  GC.S.cloud = null; GC.S.cloudList = [];
  const refreshCloud = () => PC ? Promise.all([window.api.cloudGet(), window.api.cloudDetect()]).then(([c, l]) => { GC.S.cloud = c; GC.S.cloudList = l || []; }).catch(() => {}) : Promise.resolve();
  refreshCloud();
  const days = (d) => (d ? Math.floor((Date.now() - new Date(d)) / 86400000) : 999);
  const pwFields = (id) => '<p class="mut" style="margin-top:0">Choisissez un mot de passe pour protéger la sauvegarde (8 caractères minimum). <b>Notez-le bien : sans lui, la sauvegarde est illisible, pour tout le monde, vous compris.</b></p>' + U.fld(id + '1', 'Mot de passe de la sauvegarde', '', { type: 'password', focus: 1 }) + U.fld(id + '2', 'Confirmer', '', { type: 'password' });
  const pwOk = (id) => { const a = GC.raw(id + '1'); if (a.length < 8) { U.err('Mot de passe trop court (8 caractères minimum).'); return ''; } if (a !== GC.raw(id + '2')) { U.err('Les deux mots de passe sont différents.'); return ''; } return a; };
  const cloudCard = () => {
    let body;
    if (AND) {
      const last = GC.db.prefs && GC.db.prefs.cloudSent;
      body = '<p class="mut" style="margin:4px 0 10px">Automatique : le téléphone sauvegarde chaque jour les données dans <b>votre compte Google</b>, chiffrées (si « Sauvegarde Google » est activée dans les paramètres du téléphone).</p><p class="mut" style="margin:0 0 12px">En plus, envoyez une sauvegarde chiffrée vers votre <b>Google Drive</b> ou votre <b>Gmail</b>. Dernier envoi : <b>' + (last ? GC.date(last) : 'jamais') + '</b>.</p><button class="btn pri" data-act="cloudsend">Envoyer ma sauvegarde</button>';
    } else if (PC) {
      const c = GC.S.cloud;
      if (c && !GC.S.cloudChange) body = '<p class="mut" style="margin:4px 0 12px">Activée : une copie <b>chiffrée</b> part automatiquement dans <b>' + E(c.nom) + '</b> (' + E(c.dir) + '\\GestionCommerce-Sauvegardes). Dernière copie : <b>' + (c.last ? GC.dt(c.last) : 'à la prochaine vente') + '</b>.</p><button class="btn" data-act="cloudchange">Changer de compte</button> <button class="btn" data-act="cloudoff">Arrêter</button>';
      else {
        // Le client choisit lui-même où garder ses sauvegardes
        const SRV = [['google', 'Google Drive', 'compte Gmail', /google/i], ['onedrive', 'OneDrive', 'compte Microsoft (Outlook, Hotmail)', /onedrive/i], ['icloud', 'iCloud Drive', 'identifiant Apple', /icloud/i]];
        body = '<p class="mut" style="margin:4px 0 12px">Choisissez <b>où garder vos sauvegardes</b>. Une copie <b>chiffrée</b> y part automatiquement : personne ne peut la lire sans votre mot de passe, ni Google, ni Microsoft, ni Apple.</p><div style="display:grid;gap:8px;margin-bottom:10px">' +
          SRV.map(([k, nom, cpt, re]) => {
            const i = GC.S.cloudList.findIndex((x) => re.test(x.nom));
            return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;border:1px solid var(--line,#d9e0ea);border-radius:10px;padding:8px 12px"><span><b>' + nom + '</b><br><span class="mut" style="font-size:13px">' + (i >= 0 ? 'Connecté sur ce PC' : 'Avec votre ' + cpt + ' — pas encore installé') + '</span></span>' +
              (i >= 0 ? '<button class="btn pri" data-act="cloudpick" data-i="' + i + '">Utiliser</button>' : '<button class="btn" data-act="cloudget" data-k="' + k + '">Installer</button>') + '</div>';
          }).join('') + '</div>' +
          '<button class="btn" style="margin:0 8px 8px 0" data-act="cloudother">Autre dossier (disque, clé USB…)</button><button class="btn" style="margin:0 8px 8px 0" data-act="cloudrefresh">Actualiser</button>' +
          (c ? '<button class="btn" style="margin:0 0 8px" data-act="cloudkeep">Annuler</button>' : '') +
          '<p class="mut" style="font-size:13px;margin:4px 0 0">Après l’installation, connectez-vous avec votre compte dans l’outil de Google, Microsoft ou Apple, puis cliquez sur « Actualiser ».</p>';
      }
    } else body = '<p class="mut" style="margin:4px 0 0">Disponible dans l’application installée.</p>';
    return '<div class="card"><div class="cb"><b>' + (AND ? 'Sauvegarde dans votre compte Google' : 'Sauvegarde dans votre compte (Google, OneDrive, iCloud)') + '</b>' + body + '</div></div>';
  };
  const vb = V.bak;
  V.bak = () => vb().replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + cloudCard());
  const askPw = (title, dir, nom) => { GC.S.cloudSel = { dir, nom }; U.modal({ title, size: 'n', body: '<div class="er" id="er"></div>' + pwFields('cp'), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="cloudset">Activer</button>' }); };
  A.cloudchange = () => { GC.S.cloudChange = true; GC.app.render(); };
  A.cloudkeep = () => { GC.S.cloudChange = false; GC.app.render(); };
  A.cloudrefresh = async () => { await refreshCloud(); GC.app.render(); U.toast(GC.S.cloudList.length ? 'Comptes trouvés : ' + GC.S.cloudList.map((x) => x.nom).join(', ') : 'Aucun compte connecté pour le moment.'); };
  A.cloudget = (el) => { if (window.api && window.api.openHelp) window.api.openHelp(el.dataset.k); };
  A.cloudpick = (el) => { const x = GC.S.cloudList[+el.dataset.i]; if (x) askPw('Sauvegarde dans ' + x.nom, x.path, x.nom); };
  A.cloudother = async () => { if (!PC) return; const d = await window.api.cloudChoose(); if (d) askPw('Sauvegarde dans votre compte', d, /drive/i.test(d) ? 'Google Drive' : /onedrive/i.test(d) ? 'OneDrive' : /icloud/i.test(d) ? 'iCloud Drive' : 'Dossier choisi'); };
  A.cloudset = async () => {
    const pw = pwOk('cp'); if (!pw) return; const s = GC.S.cloudSel; GC.flush();
    const e = await window.api.cloudSet(s.dir, s.nom, pw); if (e) return U.err(e);
    GC.audit.log('systeme.sauvegarde', 'Système', s.nom, { txt: 'Sauvegarde chiffrée automatique activée vers ' + s.nom });
    GC.S.cloudChange = false; U.close(); U.toast('Sauvegarde dans votre compte activée.'); await refreshCloud(); GC.app.render();
  };
  A.cloudoff = () => U.confirm('Arrêter la sauvegarde dans votre compte ? Les copies déjà envoyées restent dans votre compte.', async () => { await window.api.cloudOff(); GC.audit.log('systeme.sauvegarde', 'Système', 'compte', { txt: 'Sauvegarde dans le compte arrêtée' }); await refreshCloud(); GC.app.render(); });
  A.cloudsend = () => U.modal({ title: 'Envoyer ma sauvegarde', size: 'n', body: '<div class="er" id="er"></div>' + pwFields('cs') + '<p class="mut">Le téléphone vous proposera ensuite <b>Drive</b> ou <b>Gmail</b> : choisissez votre compte.</p>', foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="cloudsendgo">Créer et envoyer</button>' });
  A.cloudsendgo = async () => {
    const pw = pwOk('cs'); if (!pw) return; GC.flush();
    const txt = await GC.encrypt(JSON.stringify(GC.db), pw), name = 'sauvegarde-gestion-commerce-' + GC.today() + '.gcbak';
    if (AND && window.AndroidBridge.shareFile) { if (!window.AndroidBridge.shareFile(name, txt)) return U.err('Envoi impossible.'); }
    else if (window.api && window.api.saveFile) await window.api.saveFile(name, txt);
    GC.db.prefs = GC.db.prefs || {}; GC.db.prefs.cloudSent = new Date().toISOString(); GC.save();
    GC.audit.log('systeme.sauvegarde', 'Système', 'envoi', { txt: 'Sauvegarde chiffrée envoyée vers le compte du propriétaire' });
    U.close(); U.toast('Sauvegarde chiffrée prête : choisissez Drive ou Gmail.');
  };
  /* Rappel : une fois par session, si aucune sauvegarde dans le compte */
  let reminded = false;
  const hook = () => { if (!GC.app || !GC.app.shell || GC.app.shell._cloud) return; const sh = GC.app.shell;
  GC.app.shell = function () {
    const r = sh.apply(this, arguments);
    if (!reminded && GC.S.user && D.isG()) setTimeout(() => refreshCloud().then(() => {
      if (reminded) return; reminded = true;
      if (AND && days(GC.db.prefs && GC.db.prefs.cloudSent) > 7) U.toast('Pensez à envoyer votre sauvegarde dans votre compte Google (menu Sauvegardes).');
      else if (PC && !GC.S.cloud) U.toast('Protégez vos données : activez la sauvegarde dans votre compte (menu Sauvegardes).');
    }), 1500);
    return r;
  }; GC.app.shell._cloud = 1; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else setTimeout(hook, 0);

  /* ---------- Mises à jour (PC) : vérification au démarrage + carte dans Sauvegardes ---------- */
  const UPC = !!(window.api && window.api.updCheck);
  GC.S.upd = null;
  const updCheck = async (manual) => {
    if (!UPC) return; const r = await window.api.updCheck(); GC.S.upd = r;
    if (r.error) { if (manual) U.toast(r.error); return; }
    if (r.available) updBar(); else if (manual) U.toast(r.latest ? 'Vous avez la dernière version.' : 'Aucune version publiée pour le moment.');
    if (GC.S.page === 'bak') GC.app.render();
  };
  const updBar = () => {
    if (!GC.S.user || !D.isG() || document.getElementById('updbar')) return;
    const b = document.createElement('div'); b.id = 'updbar'; b.className = 'updbar';
    b.innerHTML = '<span>Nouvelle version <b>' + E(GC.S.upd.latest) + '</b> disponible</span><button class="btn pri" data-act="updopen">Voir</button><button class="btn" data-act="updhide" aria-label="Plus tard">×</button>';
    document.body.appendChild(b);
  };
  A.updhide = () => { const b = document.getElementById('updbar'); if (b) b.remove(); };
  A.updcheck = () => updCheck(true);
  A.updopen = () => {
    const r = GC.S.upd || {};
    U.modal({ title: 'Mise à jour ' + E(r.latest || ''), size: 'n', body: '<div class="er" id="er"></div><p>Version actuelle : <b>' + E(r.current || '') + '</b> → nouvelle version : <b>' + E(r.latest || '') + '</b>' + (r.size ? ' (' + Math.round(r.size / 1048576) + ' Mo)' : '') + '.</p>' +
      (r.notes ? '<div class="card" style="margin:10px 0"><div class="cb" style="white-space:pre-wrap">' + E(r.notes) + '</div></div>' : '') +
      '<p class="mut">Vos données restent en place. L’application se ferme pendant l’installation, puis se rouvre toute seule. Faites-le de préférence hors des heures de vente.</p><div id="updprog" class="mut" style="font-weight:600"></div>',
      foot: '<button class="btn" data-act="mclose">Plus tard</button><button class="btn pri" data-act="updgo" id="updgo">Télécharger et installer</button>' });
  };
  A.updgo = async () => {
    const g = document.getElementById('updgo'); if (g) g.disabled = true; GC.flush();
    GC.audit.log('systeme.maj', 'Système', GC.S.upd.latest, { txt: 'Mise à jour vers la version ' + GC.S.upd.latest + ' lancée' }); GC.flush();
    const e = await window.api.updInstall(); if (e) { if (g) g.disabled = false; return U.err(e); }
    const pr = document.getElementById('updprog'); if (pr) pr.textContent = 'Installation… l’application va redémarrer.';
  };
  if (UPC && window.api.onUpdProgress) window.api.onUpdProgress((p) => { const pr = document.getElementById('updprog'); if (pr) pr.textContent = 'Téléchargement : ' + p + ' %'; });
  const updCard = () => {
    if (!UPC) return '';
    const r = GC.S.upd;
    const st = !r ? 'Vérification…' : r.error ? E(r.error) : r.available ? 'Nouvelle version <b>' + E(r.latest) + '</b> disponible.' : 'Vous avez la dernière version.';
    return '<div class="card"><div class="cb"><b>Mises à jour</b><p class="mut" style="margin:4px 0 12px">Version installée : <b>' + E((r && r.current) || '') + '</b>. ' + st + '</p>' +
      (r && r.available ? '<button class="btn pri" data-act="updopen">Installer la mise à jour</button> ' : '') + '<button class="btn" data-act="updcheck">Vérifier maintenant</button></div></div>';
  };
  const vb2 = V.bak;
  V.bak = () => vb2().replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + updCard());
  let updDone = false;
  const updHook = () => { if (!GC.app || !GC.app.shell || GC.app.shell._upd) return; const sh = GC.app.shell;
    GC.app.shell = function () { const r = sh.apply(this, arguments); if (UPC && !updDone && GC.S.user && D.isG()) { updDone = true; setTimeout(() => updCheck(false), 5000); setInterval(() => updCheck(false), 6 * 3600000); } return r; };
    GC.app.shell._upd = 1; GC.app.shell._cloud = 1; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(updHook, 0)); else setTimeout(updHook, 0);
})();
