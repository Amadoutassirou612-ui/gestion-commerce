/* ===== views.js (1/2) : tableau de bord, documents, archives ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, ic = U.ic, V = GC.views, A = GC.act;
  GC.S.f = GC.S.f || {};
  const stBadge = (d) => U.badge(d.statut, d.statut === 'Validé' ? 'ok' : d.statut === 'Annulé' ? 'dan' : 'war');
  const payBadge = (d) => { if (!D.KIND[d.type].pay || d.statut !== 'Validé') return ''; if (D.KIND[d.type].acompte) return D.paid(d) > 0 ? U.badge('Acompte versé', 'pri') : ''; const r = D.reste(d); return r < -0.5 ? U.badge('À rembourser', 'dan') : r <= 0.5 ? U.badge('Soldé', 'ok') : D.paid(d) > 0 ? U.badge('Partiel', 'war') : U.badge(d.type === 'FA' ? 'Impayé' : 'À payer', 'dan'); };
  const done = (m) => { U.toast(m); GC.app.render(); };

  /* ---------- Tableau de bord ---------- */
  V.dash = () => {
    const now = new Date(), mk = GC.mkey(now), pk = GC.mkey(new Date(now.getFullYear(), now.getMonth() - 1, 1)), ST = D.stocks(), months = [];
    for (let i = 11; i >= 0; i--) { const x = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ k: GC.mkey(x), l: x.toLocaleDateString(GC.i18n.loc(), { month: 'short' }), v: 0 }); }
    let ca = 0, cp = 0, enc = 0, cre = 0, mg = 0, cash = 0; const top = {};
    D.vis().forEach((d) => {
      if (d.type === 'AV' && d.statut === 'Validé') { const k = d.date.slice(0, 7), t = D.ttc(d), m = months.find((x) => x.k === k); if (m) m.v -= t; if (k === pk) cp -= t; if (k === mk) ca -= t; }
      if (d.type === 'FA' && d.statut === 'Validé') {
        const t = D.ttc(d), k = d.date.slice(0, 7), m = months.find((x) => x.k === k); if (m) m.v += t; cre += D.reste(d); if (k === pk) cp += t;
        if (k === mk) { ca += t; d.lines.forEach((l) => { const a = D.lineAmt(l); mg += a - l.q * (l.cu || 0); const o = (top[l.art] = top[l.art] || { n: l.nom, v: 0, q: 0 }); o.v += a; o.q += l.q; }); }
      }
      (d.pay || []).forEach((p) => { cash += (D.KIND[d.type].cli ? 1 : -1) * p.m; if (D.KIND[d.type].cli && GC.day(p.date).slice(0, 7) === mk) enc += p.m; });
    });
    GC.db.tre.forEach((x) => (cash += x.m));
    let vs = 0, rup = 0, bas = 0; const low = [];
    GC.db.articles.filter((a) => a.actif !== false).forEach((a) => { const s = ST[a.id] || 0; vs += s * a.pa; if (s <= 0) rup++; else if (s <= a.seuil) bas++; if (s <= a.seuil) low.push({ a, s }); });
    const dl = cp ? Math.round(((ca - cp) / cp) * 100) : null, g = D.isG();
    const kpi = (l, v, i, sub) => '<div class="card kpi"><span>' + l + ic(i) + '</span><b class="num">' + v + '</b>' + (sub || '<div class="dl mut">&nbsp;</div>') + '</div>';
    const tops = Object.values(top).sort((a, b) => b.v - a.v).slice(0, 5), tmax = tops.length ? tops[0].v : 1;
    const act = GC.db.audit.filter((e) => e.act !== 'auth.connexion' && e.act !== 'auth.deconnexion').slice(-6).reverse();
    const quick = [['FA', 'Nouvelle facture', ''], ['DE', 'Nouveau devis', ''], ['BR', 'Réception', '']].filter((x) => D.can(x[0]) && D.canWrite(x[0])).map((x) => '<button class="btn ' + x[2] + '" data-act="newdoc" data-k="' + x[0] + '">' + ic('plus') + x[1] + '</button>').join('');
    return '<div class="wrap">' + U.head('Bonjour, ' + E((GC.S.user.nom || '').split(' ')[0]), 'Activité de ' + E(GC.db.soc.nom) + ' — ' + now.toLocaleDateString(GC.i18n.loc(), { month: 'long', year: 'numeric' }), (D.can('vente') ? '<button class="btn pri" data-act="nav" data-p="vente">' + ic('plus') + 'Vente rapide</button>' : '') + quick) +
      '<div class="kpis">' + kpi('Chiffre d’affaires du mois', GC.fmt(ca), 'trend' in {} ? '' : 'wallet', dl == null ? '<div class="dl mut">Pas de mois précédent</div>' : '<div class="dl ' + (dl >= 0 ? 'up' : 'dn') + '">' + (dl >= 0 ? '▲ +' : '▼ ') + dl + ' % vs mois dernier</div>') +
      kpi('Encaissé ce mois', GC.fmt(enc), 'check') + kpi('Créances clients', GC.fmt(cre), 'file') +
      (g ? kpi('Marge brute du mois (HT)', GC.fmt(mg), 'swap') + kpi('Solde de caisse', GC.fmt(cash), 'wallet') + kpi('Valeur du stock', GC.fmt(vs), 'box', '<div class="dl ' + (rup ? 'dn' : 'mut') + '">' + rup + ' rupture(s) · ' + bas + ' stock bas</div>') : '') + '</div>' +
      '<div class="cols"><div class="card"><h3>Ventes des 12 derniers mois (TTC)</h3><div class="cb">' + U.bars(months, GC.fmt) + '</div></div>' +
      '<div class="card"><h3>Meilleures ventes du mois</h3><div class="cb">' + (tops.length ? tops.map((t) => '<div class="li" style="display:block"><div class="row sb"><span>' + E(t.n) + '</span><b class="num">' + GC.fmt(t.v) + '</b></div><div class="bar"><i style="width:' + Math.round((t.v / tmax) * 100) + '%"></i></div></div>').join('') : '<div class="empty">Aucune vente validée ce mois-ci.</div>') + '</div></div></div>' +
      '<div class="cols" style="margin-top:14px"><div class="card"><h3>Stock à surveiller</h3><div class="cb">' + (low.length ? low.slice(0, 7).map((x) => '<div class="li"><span>' + E(x.a.nom) + '</span><span>' + U.badge(x.s <= 0 ? 'Rupture' : x.s + ' ' + x.a.unite, x.s <= 0 ? 'dan' : 'war') + '</span></div>').join('') : '<div class="empty">Aucun article sous son seuil d’alerte.</div>') + '</div></div>' +
      (g ? '<div class="card"><h3>Activité récente</h3><div class="cb">' + (act.length ? act.map((e) => '<div class="li"><span>' + E(e.txt || e.act) + '<br><small class="mut">' + E(e.u) + ' · ' + GC.dt(e.d) + '</small></span></div>').join('') + '<div style="margin-top:8px"><button class="btn sm gh" data-act="nav" data-p="audit">Voir tout le journal ' + ic('cr') + '</button></div>' : '<div class="empty">Aucune activité.</div>') + '</div></div>' : '') + '</div></div>';
  };

  /* ---------- Listes de documents ---------- */
  V.docs = (type) => {
    const K = D.KIND[type], f = GC.S.f[type] || 'all', all = D.vis().filter((d) => d.type === type);
    const cnt = (fn) => all.filter(fn).length;
    let list = all.slice().reverse();
    if (f === 'impaye') list = list.filter((d) => d.statut === 'Validé' && D.reste(d) > 0.5); else if (f !== 'all') list = list.filter((d) => d.statut === f);
    const rows = list.map((d) => ({ id: d.id, num: d.num || 'Brouillon', date: d.date, tiers: D.tiersOf(d).nom || '', tot: D.ttc(d), reste: D.reste(d), d }));
    const tab = (v, l, n) => '<button class="' + (f === v ? 'on' : '') + '" data-act="dtab" data-t="' + type + '" data-v="' + v + '">' + l + ' <span class="mut">' + n + '</span></button>';
    const cols = [
      { l: 'N°', f: (r) => '<b>' + E(r.num) + '</b>', t: (r) => r.num }, { l: 'Date', f: (r) => GC.date(r.date), s: (r) => r.date, t: (r) => GC.date(r.date) },
      { l: K.cli ? 'Client' : 'Fournisseur', k: 'tiers' }, { l: 'Total', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.tot) + '</span>', s: (r) => r.tot, t: (r) => String(r.tot) },
      { l: 'Statut', f: (r) => stBadge(r.d) + ' ' + payBadge(r.d), t: (r) => r.d.statut }
    ];
    if (K.pay && !K.acompte) cols.push({ l: 'Reste dû', al: 'r', f: (r) => (r.d.statut === 'Validé' ? '<span class="num">' + GC.fmt(r.reste) + '</span>' : '<span class="mut">—</span>'), s: (r) => (r.d.statut === 'Validé' ? r.reste : -1), t: () => '' });
    return '<div class="wrap">' + U.head(K.p, 'Brouillons modifiables ; une fois validé, un document est figé et archivé.', D.canWrite(type) && !K.noNew ? '<button class="btn pri" data-act="newdoc" data-k="' + type + '">' + ic('plus') + (/^(facture|réception)/i.test(K.n) ? 'Nouvelle ' : 'Nouveau ') + K.n.toLowerCase() + '</button>' : '') +
      '<div class="tabs">' + tab('all', 'Tous', all.length) + tab('Brouillon', 'Brouillons', cnt((d) => d.statut === 'Brouillon')) + tab('Validé', 'Validés', cnt((d) => d.statut === 'Validé')) + (K.pay && !K.acompte ? tab('impaye', 'À encaisser / payer', cnt((d) => d.statut === 'Validé' && D.reste(d) > 0.5)) : '') + tab('Annulé', 'Annulés', cnt((d) => d.statut === 'Annulé')) + '</div>' +
      U.table('doc' + type, cols, rows, { row: 'opendoc', empty: 'Aucun document pour ce filtre.' }) + '</div>';
  };
  A.dtab = (el) => { GC.S.f[el.dataset.t] = el.dataset.v; GC.app.render(); };
  A.newdoc = (el) => V.docDialog(null, el.dataset.k);
  A.opendoc = (el) => V.docDialog(el.dataset.id);

  /* ---------- Archives ---------- */
  V.arch = () => {
    const f = (GC.S.f.arch = GC.S.f.arch || { tab: 'arch', type: '', from: '', to: '' });
    let list = D.vis().filter((d) => (f.tab === 'arch' ? d.statut !== 'Brouillon' : d.statut === 'Brouillon') && (!f.type || d.type === f.type) && (!f.from || d.date >= f.from) && (!f.to || d.date <= f.to)).reverse();
    const rows = list.map((d) => ({ id: d.id, num: d.num || 'Brouillon', type: D.KIND[d.type].n, date: d.date, tiers: D.tiersOf(d).nom || '', tot: D.ttc(d), d }));
    const cols = [
      { l: 'N°', f: (r) => '<b>' + E(r.num) + '</b>', t: (r) => r.num }, { l: 'Type', k: 'type' }, { l: 'Date', f: (r) => GC.date(r.date), s: (r) => r.date, t: (r) => GC.date(r.date) }, { l: 'Tiers', k: 'tiers' },
      { l: 'Total', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.tot) + '</span>', s: (r) => r.tot, t: (r) => String(r.tot) }, { l: 'Statut', f: (r) => stBadge(r.d), t: (r) => r.d.statut },
      { l: 'Validé par', f: (r) => E(r.d.by || '—'), t: (r) => r.d.by || '' },
      { l: '', f: (r) => (r.d.statut === 'Brouillon' ? '' : '<button class="btn sm ic gh" title="Réimprimer à l’identique" data-act="aprint" data-id="' + r.id + '">' + ic('print') + '</button>'), t: () => '' }
    ];
    const bar = '<select class="inp" style="max-width:190px" data-chg="archf" data-n="type"><option value="">Tous les types</option>' + Object.keys(D.KIND).map((k) => '<option value="' + k + '"' + (f.type === k ? ' selected' : '') + '>' + D.KIND[k].n + '</option>').join('') + '</select><input class="inp" type="date" style="max-width:150px" data-chg="archf" data-n="from" value="' + f.from + '" title="Du"><input class="inp" type="date" style="max-width:150px" data-chg="archf" data-n="to" value="' + f.to + '" title="Au">';
    return '<div class="wrap">' + U.head('Archives', 'Documents validés et annulés, consultables et réimprimables à l’identique (prix, client et société figés à la validation).') +
      '<div class="tabs"><button class="' + (f.tab === 'arch' ? 'on' : '') + '" data-act="archtab" data-v="arch">Archivés</button><button class="' + (f.tab === 'cur' ? 'on' : '') + '" data-act="archtab" data-v="cur">En cours (brouillons)</button></div>' +
      U.table('arch', cols, rows, { row: 'opendoc', bar, empty: 'Aucun document.' }) + '</div>';
  };
  A.archtab = (el) => { GC.S.f.arch.tab = el.dataset.v; GC.app.render(); };
  A.archf = (el) => { GC.S.f.arch[el.dataset.n] = el.value; GC.app.render(); };
  A.aprint = (el) => { const d = GC.db.docs.find((x) => x.id === el.dataset.id); if (d.statut === 'Brouillon') return U.info('Valide d’abord le document : il recevra son numéro et pourra être imprimé.'); previewDoc(d); };

  /* ---------- Éditeur / visionneuse de document ---------- */
  const totHTML = (d) => {
    const ht = D.ht(d), tt = D.ttc(d), K = D.KIND[d.type], view = d.statut !== 'Brouillon';
    return (d.tva ? '<div><span>Total HT</span><b class="num">' + GC.fmt(ht) + '</b></div><div><span>TVA (' + d.tva + ' %)</span><b class="num">' + GC.fmt(tt - ht) + '</b></div>' : '') + '<div class="big"><span>Total' + (d.tva ? ' TTC' : '') + '</span><span class="num">' + GC.fmt(tt) + '</span></div>' +
      (d.type === 'FA' && view && D.avTotal(d) ? '<div><span>Avoirs déduits</span><b class="num">− ' + GC.fmt(D.avTotal(d)) + '</b></div>' : '') + (K.pay && view && d.statut === 'Validé' ? '<div><span>' + (K.acompte ? 'Acompte versé' : 'Réglé') + '</span><b class="num">' + GC.fmt(D.paid(d)) + '</b></div><div><span>' + (K.acompte ? 'Reste à payer' : D.reste(d) < -0.5 ? 'À rembourser au client' : 'Reste dû') + '</span><b class="num">' + GC.fmt(Math.abs(D.reste(d))) + '</b></div>' : '');
  };
  const upTot = () => { const d = GC.S.dr; d.lines.forEach((l, i) => { const e = document.getElementById('la' + i); if (e) e.textContent = GC.fmt(D.lineAmt(l)); }); const t = document.getElementById('tots'); if (t) t.innerHTML = totHTML(d); };

  V.docDialog = (id, type) => {
    const ex = id ? GC.db.docs.find((x) => x.id === id) : null;
    GC.S.dr = ex ? JSON.parse(JSON.stringify(ex)) : D.newDoc(type); GC.S.drNew = !ex; showDoc();
  };
  function showDoc() {
    const d = GC.S.dr, K = D.KIND[d.type], edit = d.statut === 'Brouillon', canW = D.canWrite(d.type), br = d.type === 'BR';
    const t = D.tiersOf(d), lock = !br && GC.S.user && D.CAP[GC.S.user.role] !== null && !d.fromDE && !d.fromBL ? ' disabled' : ''; let body, foot;
    const bar = d.statut === 'Annulé' ? '<div class="er" style="display:block">Document annulé le ' + GC.date(d.cancel.d) + ' par ' + E(d.cancel.by) + ' — motif : ' + E(d.cancel.motif) + '</div>' : '';
    if (edit && canW) {
      const ts = GC.db.tiers.filter((x) => x.type === (br ? 'fou' : 'cli'));
      body = '<div class="er" id="er"></div><div class="g3"><label class="fld"><span>' + (br ? 'Fournisseur' : 'Client') + '</span><select class="inp" data-d="tiers"><option value="">Choisir…</option>' + ts.map((x) => '<option value="' + x.id + '"' + (x.id === d.tiers ? ' selected' : '') + '>' + E(x.nom) + '</option>').join('') + '</select></label>' +
        '<label class="fld"><span>Date</span><input class="inp" type="date" data-d="date" value="' + d.date + '"></label><label class="fld"><span>TVA (%)</span><input class="inp" type="number" min="0" max="100" data-d="tva" value="' + (d.tva || 0) + '"></label></div>' +
        '<table class="lt"><thead><tr><th style="width:38%">Article</th><th>Qté</th><th>Prix unitaire</th><th>Remise %</th><th class="r">Montant</th><th></th></tr></thead><tbody>' +
        d.lines.map((l, i) => '<tr><td><select class="inp" data-d="art" data-i="' + i + '"><option value="">Choisir…</option>' + GC.db.articles.filter((a) => a.actif !== false || a.id === l.art).map((a) => '<option value="' + a.id + '"' + (a.id === l.art ? ' selected' : '') + '>' + E(a.nom) + ' (' + (D.stocks()[a.id] || 0) + ')</option>').join('') + '</select></td>' +
          '<td><input class="inp" type="number" min="0" data-d="q" data-i="' + i + '" value="' + l.q + '"></td><td><input class="inp" type="number" min="0" data-d="pu" data-i="' + i + '"' + lock + ' value="' + l.pu + '"></td><td><input class="inp" type="number" min="0" max="100" data-d="r" data-i="' + i + '" value="' + (l.r || 0) + '"></td><td class="r num b" id="la' + i + '">' + GC.fmt(D.lineAmt(l)) + '</td><td><button class="btn sm ic gh" data-act="drml" data-i="' + i + '">' + ic('x') + '</button></td></tr>').join('') + '</tbody></table>' +
        '<button class="btn sm" data-act="daddl">' + ic('plus') + 'Ajouter une ligne</button><div class="row" style="align-items:flex-start;margin-top:14px;gap:20px"><label class="fld" style="flex:1"><span>Note (visible sur le document)</span><textarea class="inp" rows="3" data-d="notes">' + E(d.notes) + '</textarea></label><div class="tot" id="tots">' + totHTML(d) + '</div></div>';
      foot = (!GC.S.drNew ? '<button class="btn dan" style="margin-right:auto" data-act="ddel">' + ic('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-act="mclose">Fermer</button><button class="btn" data-act="dsave">Enregistrer le brouillon</button><button class="btn" data-act="dval">' + ic('check') + 'Valider</button><button class="btn pri" data-act="dvalprint">' + ic('print') + 'Valider et imprimer</button>';
    } else {
      body = bar + '<div class="g3"><div class="fld"><span>' + (K.cli ? 'Client' : 'Fournisseur') + '</span><b>' + E(t.nom || '') + '</b><div class="mut">' + E(t.adr || '') + ' ' + E(t.tel || '') + '</div></div><div class="fld"><span>Date</span><b>' + GC.date(d.date) + '</b></div><div class="fld"><span>Statut</span>' + stBadge(d) + ' ' + payBadge(d) + (d.validated ? '<div class="mut" style="font-size:12px;margin-top:3px">Validé le ' + GC.dt(d.validated) + ' par ' + E(d.by) + '</div>' : '') + '</div></div>' +
        '<div class="tw"><table class="t"><thead><tr><th>Désignation</th><th class="r">Qté</th><th class="r">Prix unitaire (figé)</th><th class="r">Remise</th><th class="r">Montant</th></tr></thead><tbody>' + d.lines.map((l) => '<tr><td>' + E(l.nom) + ' <span class="mut">' + E(l.ref) + '</span></td><td class="r">' + l.q + ' ' + E(l.unite || '') + '</td><td class="r num">' + GC.fmt(l.pu) + '</td><td class="r">' + (l.r || 0) + ' %</td><td class="r num b">' + GC.fmt(D.lineAmt(l)) + '</td></tr>').join('') + '</tbody></table></div>' +
        (d.notes ? '<p class="mut" style="margin:10px 0 0">Note : ' + E(d.notes) + '</p>' : '') + (d.fromBL ? '<p class="mut" style="margin:6px 0 0">Stock déjà sorti par le bon de livraison ' + E(d.fromBL) + '.</p>' : '') + (d.conv ? '<p class="mut" style="margin:6px 0 0">Transformé en facture ' + E(d.conv) + '.</p>' : '') +
        '<div class="row" style="align-items:flex-start;margin-top:14px;gap:20px"><div style="flex:1">' + ((d.pay || []).length ? '<div class="b" style="margin-bottom:4px">Règlements</div>' + d.pay.map((p) => '<div class="li"><span>' + GC.dt(p.date) + ' · ' + E(p.mode) + ' <span class="mut">(' + E(p.by) + ')</span></span><b class="num">' + GC.fmt(p.m) + '</b></div>').join('') : '') + '</div><div class="tot" id="tots">' + totHTML(d) + '</div></div>';
      const due = K.pay && d.statut === 'Validé' && D.reste(d) > 0.5 && canW && !d.conv;
      foot = (d.statut === 'Validé' && D.has('void') && (d.type === 'DE' || d.type === 'BL' || d.type === 'BR') && !d.conv ? '<button class="btn dan" style="margin-right:auto" data-act="dcancel">Annuler le document</button>' : '') + (d.type === 'FA' && d.statut === 'Validé' && D.has('avoir') && D.avoirable(d).some((x) => x.left > 0) ? '<button class="btn dan" data-act="davoir">Créer un avoir</button>' : '') + (d.type === 'FA' && D.has('avoir') && D.reste(d) < -0.5 ? '<button class="btn pri" data-act="drefund">Rembourser le client</button>' : '') + '<button class="btn" data-act="mclose">Fermer</button>' + (d.pay && d.pay.some((p) => p.m > 0) ? '<button class="btn" data-act="drecu">Reçu</button>' : '') + (d.type === 'FA' ? '<button class="btn" data-act="dticket">Ticket</button>' : '') + '<button class="btn" data-act="dprint">' + ic('eye') + 'Aperçu / imprimer</button>' +
        (d.statut === 'Validé' && canW && (d.type === 'DE' || d.type === 'BL') && !d.conv && D.canWrite('FA') ? '<button class="btn pri" data-act="dconv">Transformer en facture</button>' : '') + (due ? '<button class="btn pri" data-act="dpay">' + (br ? 'Paiement fournisseur' : K.acompte ? 'Enregistrer un acompte' : 'Enregistrer un règlement') + '</button>' : '');
    }
    const o = { title: K.n + ' ' + (d.num || '(brouillon)'), size: 'w', cls: 'doc', body, foot }, top = GC.S.modals[GC.S.modals.length - 1];
    if (top && top.cls === 'doc') U.setModal(o); else U.modal(o);
  }
  A.dch = (el) => {
    const d = GC.S.dr, k = el.dataset.d, i = +el.dataset.i;
    if (k === 'tiers' || k === 'date' || k === 'notes') d[k] = el.value;
    else if (k === 'art') { const l = d.lines[i], a = D.art(el.value); l.art = el.value; if (a) { l.pu = d.type === 'BR' ? a.pa : a.pv; l.nom = a.nom; l.ref = a.ref; l.unite = a.unite; } showDoc(); }
    else { const v = Math.max(0, +el.value || 0); if (k === 'tva') d.tva = Math.min(100, v); else d.lines[i][k] = k === 'r' ? Math.min(100, v) : v; upTot(); }
  };
  A.daddl = () => { GC.S.dr.lines.push(D.blank()); showDoc(); };
  A.drml = (el) => { const d = GC.S.dr; d.lines.splice(+el.dataset.i, 1); if (!d.lines.length) d.lines = [D.blank()]; showDoc(); };
  A.dsave = () => { const e = D.saveDoc(GC.S.dr, false); if (e) return U.err(e); U.close(); done('Brouillon enregistré.'); };
  const validateFlow = (andPrint) => U.confirm('Valider ce document ? Il recevra son numéro définitif, ses prix seront figés et il ne pourra plus être modifié.' + (andPrint ? ' Il sera ensuite imprimé avec son numéro.' : ''), () => {
    const e = D.saveDoc(GC.S.dr, true); if (e) return U.err(e);
    const id = GC.S.dr.id, num = GC.S.dr.num; U.close(); GC.app.render(); U.toast('Document validé : ' + num); V.docDialog(id);
    if (andPrint) previewDoc(GC.db.docs.find((x) => x.id === id));
  }, { title: 'Validation', ok: andPrint ? 'Valider et imprimer' : 'Valider', danger: false });
  A.dval = () => validateFlow(false);
  A.dvalprint = () => validateFlow(true);
  A.ddel = () => U.confirm('Supprimer ce brouillon ? L’opération sera tracée dans le journal.', () => { const e = D.delDraft(GC.S.dr.id); if (e) return U.err(e); U.close(); done('Brouillon supprimé.'); });
  const previewDoc = (d) => GC.print.preview(GC.print.docHTML(d), (d.num || 'Brouillon') + '-' + (D.tiersOf(d).nom || 'client'), () => { if (d.statut !== 'Brouillon') GC.audit.log('doc.reimprimer', D.KIND[d.type].n, d.num, { txt: 'Impression / PDF du document' }); }, GC.shareMeta(d));
  V.previewDoc = previewDoc;
  A.dprint = () => { if (GC.S.dr.statut === 'Brouillon') return U.err('Valide d’abord le document : il recevra son numéro et pourra être imprimé.'); previewDoc(GC.S.dr); };
  A.dpdf = A.dprint;
  A.dconv = () => { if (GC.S.dr.conv) return U.err('Déjà transformé en facture ' + GC.S.dr.conv + '.'); GC.S.dr = D.convert(GC.S.dr); GC.S.drNew = true; showDoc(); };
  A.dpay = () => { const d = GC.S.dr; U.modal({ title: 'Règlement — ' + d.num, size: 'n', body: U.fld('p_m', 'Montant (reste dû : ' + GC.fmt(D.reste(d)) + ')', Math.round(D.reste(d)), { type: 'number', attr: 'min="0"', focus: 1 }) + U.sel('p_mo', 'Mode de paiement', ['Espèces', 'Mobile Money', 'Virement', 'Chèque']), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="dpaysave">Enregistrer</button>' }); };
  A.dpaysave = () => { const d = GC.S.dr, e = D.pay(d.id, +GC.val('p_m') || 0, GC.val('p_mo')); if (e) return U.err(e); U.close(); GC.S.dr = JSON.parse(JSON.stringify(GC.db.docs.find((x) => x.id === d.id))); showDoc(); GC.app.render(); U.toast('Règlement enregistré.'); };
  A.dcancel = () => U.modal({ title: 'Annuler ' + GC.S.dr.num, size: 'n', body: '<p class="mut" style="margin-top:0">Le document reste archivé (marqué « Annulé ») et le stock est remis à jour. Cette action est tracée.</p><label class="fld"><span>Motif (obligatoire)</span><textarea class="inp" id="c_motif" rows="3" data-focus></textarea></label>', foot: '<button class="btn" data-act="mclose">Retour</button><button class="btn dan" data-act="dcancelsave">Annuler le document</button>' });
  A.dcancelsave = () => { const d = GC.S.dr, e = D.cancel(d.id, GC.val('c_motif')); if (e) return U.err(e); U.close(); GC.S.dr = JSON.parse(JSON.stringify(GC.db.docs.find((x) => x.id === d.id))); showDoc(); GC.app.render(); U.toast('Document annulé.'); };
})();
