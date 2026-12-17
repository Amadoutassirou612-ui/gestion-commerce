/* ===== views2.js (2/2) : catalogue, stock, caisse, audit, société, utilisateurs, sauvegardes ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, ic = U.ic, V = GC.views, A = GC.act;
  GC.S.f = GC.S.f || {};
  const done = (m) => { U.toast(m); GC.app.render(); };
  const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  function download(name, text, mime) {
    if (window.api && window.api.saveFile) return window.api.saveFile(name, text);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' })); a.download = name; a.click(); return Promise.resolve(true);
  }
  function pick(accept) {
    return new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res({ name: f.name, text: String(r.result) }); r.readAsText(f); }; i.click(); });
  }

  /* ---------- Articles ---------- */
  V.art = () => {
    const ST = D.stocks(), showArch = GC.S.f.artArch, w = D.canWrite('art');
    const rows = GC.db.articles.filter((a) => showArch || a.actif !== false).map((a) => Object.assign({}, a, { stock: ST[a.id] || 0 }));
    const cols = [
      { l: 'Réf.', k: 'ref' }, { l: 'Désignation', f: (r) => '<b>' + E(r.nom) + '</b>' + (r.actif === false ? ' ' + U.badge('Archivé') : ''), t: (r) => r.nom }, { l: 'Unité', k: 'unite' },
      { l: 'Prix d’achat', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.pa) + '</span>', s: (r) => r.pa, t: (r) => String(r.pa) }, { l: 'Prix de vente', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.pv) + '</span>', s: (r) => r.pv, t: (r) => String(r.pv) },
      { l: 'Marge', al: 'r', f: (r) => (r.pa ? Math.round(((r.pv - r.pa) / r.pa) * 100) + ' %' : '—'), s: (r) => (r.pa ? (r.pv - r.pa) / r.pa : 0), t: () => '' },
      { l: 'Stock', al: 'r', f: (r) => '<b class="num">' + r.stock + '</b>', s: (r) => r.stock, t: (r) => String(r.stock) },
      { l: 'État', f: (r) => (r.stock <= 0 ? U.badge('Rupture', 'dan') : r.stock <= r.seuil ? U.badge('Stock bas', 'war') : U.badge('En stock', 'ok')), t: (r) => (r.stock <= 0 ? 'rupture' : r.stock <= r.seuil ? 'bas' : 'stock') }
    ];
    return '<div class="wrap">' + U.head('Articles', 'Les modifications de prix sont tracées ; les documents déjà validés gardent leurs prix d’origine.', (w ? '<button class="btn" data-act="artimp">' + ic('ul') + 'Importer CSV</button>' : '') + '<button class="btn" data-act="csvexp" data-t="art">' + ic('dl') + 'Exporter CSV</button>' + (w ? '<button class="btn pri" data-act="newart">' + ic('plus') + 'Nouvel article</button>' : '')) +
      U.table('art', cols, rows, { row: w ? 'openart' : '', empty: 'Aucun article. Crée le premier ou importe un fichier CSV.', bar: '<label class="row" style="gap:6px"><input type="checkbox" data-chg="artarch"' + (showArch ? ' checked' : '') + '> Afficher les archivés</label>' }) + '</div>';
  };
  A.artarch = (el) => { GC.S.f.artArch = el.checked; GC.app.render(); };
  A.newart = () => V.artDialog(); A.openart = (el) => V.artDialog(el.dataset.id);
  V.artDialog = (id) => {
    const a = id ? D.art(id) : { ref: 'A-' + GC.pad(GC.db.seq.A), nom: '', unite: 'pièce', pa: 0, pv: 0, seuil: 5, actif: true };
    U.modal({ title: id ? 'Fiche article' : 'Nouvel article', body: '<div class="g2">' + U.fld('a_ref', 'Référence', a.ref) + U.sel('a_un', 'Unité', ['pièce', 'carton', 'sac', 'kg', 'litre', 'boîte', 'paquet'], a.unite) + '</div>' + U.fld('a_nom', 'Désignation', a.nom, { focus: 1 }) +
      '<div class="g2">' + U.fld('a_pa', 'Prix d’achat', a.pa, { type: 'number', attr: 'min="0"' }) + U.fld('a_pv', 'Prix de vente', a.pv, { type: 'number', attr: 'min="0"' }) + U.fld('a_se', 'Seuil d’alerte', a.seuil, { type: 'number', attr: 'min="0"' }) + U.fld('a_pg', 'Prix de gros (facultatif)', a.pg || 0, { type: 'number', attr: 'min="0"' }) + U.fld('a_cb', 'Code-barres (facultatif)', a.cb || '') + (id ? U.sel('a_ac', 'Statut', [['1', 'Actif'], ['0', 'Archivé']], a.actif === false ? '0' : '1') : U.fld('a_st', 'Stock de départ', 0, { type: 'number', attr: 'min="0"' })) + '</div>',
      foot: (id && D.isG() ? '<button class="btn dan" style="margin-right:auto" data-act="artdel" data-id="' + id + '">' + ic('trash') + 'Supprimer / archiver</button>' : '') + '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="artsave" data-id="' + (id || '') + '">Enregistrer</button>' });
  };
  A.artsave = (el) => {
    const id = el.dataset.id, f = { ref: GC.val('a_ref'), nom: GC.val('a_nom'), unite: GC.val('a_un'), pa: Math.max(0, +GC.val('a_pa') || 0), pv: Math.max(0, +GC.val('a_pv') || 0), seuil: Math.max(0, +GC.val('a_se') || 0), pg: Math.max(0, +GC.val('a_pg') || 0), cb: GC.val('a_cb'), actif: id ? GC.val('a_ac') !== '0' : true, stock: Math.max(0, +GC.val('a_st') || 0) };
    const e = D.saveArt(f, id); if (e) return U.err(e); U.close(); done('Article enregistré.');
  };
  A.artdel = (el) => { const id = el.dataset.id, a = D.art(id); U.confirm('Supprimer « ' + E(a.nom) + ' » ? S’il a un historique (mouvements ou documents), il sera archivé au lieu d’être supprimé.', () => { const r = D.delArt(id); U.close(); done('Article ' + r + '.'); }); };
  A.artimp = async () => {
    const f = await pick('.csv,.txt'); if (!f) return;
    const ls = f.text.replace(/^\ufeff/, '').split(/\r?\n/).filter((x) => x.trim()); if (!ls.length) return U.info('Fichier vide.');
    const r = D.importArts(f.text, f.name); if (typeof r === 'string') return U.toast(r, true); const n = r.n, sk = r.sk;
    U.info(n + ' article(s) importé(s)' + (sk ? ' ; ' + sk + ' ligne(s) ignorée(s) (désignation vide ou référence existante).' : '.')); GC.app.render();
  };
  A.csvexp = (el) => {
    const R = U.reg[el.dataset.t]; if (!R) return; const q = (GC.S.tb[el.dataset.t].q || '').toLowerCase();
    const cell = (c, r) => String(c.t ? c.t(r) : c.k ? (r[c.k] == null ? '' : r[c.k]) : '');
    const cols = R.cols.filter((c) => c.l); let rows = R.rows; if (q) rows = rows.filter((r) => cols.some((c) => cell(c, r).toLowerCase().includes(q)));
    const t = [cols.map((c) => c.l)].concat(rows.map((r) => cols.map((c) => cell(c, r)))).map((l) => l.map((x) => '"' + (typeof x !== 'number' && isNaN(+x) && /^[=+\-@\t\r]/.test(String(x)) ? "'" : '') + String(x).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    download(el.dataset.t + '-' + GC.today() + '.csv', '\ufeff' + t, 'text/csv'); U.toast('Export CSV créé.');
  };

  /* ---------- Clients & fournisseurs ---------- */
  const tiersPage = (type) => () => {
    const cli = type === 'cli', w = D.canWrite(type), bal = {};
    GC.db.docs.filter((d) => d.statut === 'Validé' && D.KIND[d.type].pay && d.type === (cli ? 'FA' : 'BR')).forEach((d) => (bal[d.tiers] = (bal[d.tiers] || 0) + D.reste(d)));
    const st = {}; GC.db.docs.filter((d) => d.type === 'FA' && d.statut === 'Validé').forEach((d) => { const o = (st[d.tiers] = st[d.tiers] || { n: 0, v: 0 }); o.n++; o.v += D.ttc(d); });
    const rows = GC.db.tiers.filter((t) => t.type === type).map((t) => Object.assign({}, t, { solde: bal[t.id] || 0, nb: st[t.id] ? st[t.id].n : 0, tot: st[t.id] ? st[t.id].v : 0 }));
    const cols = [{ l: 'Code', k: 'code' }, { l: 'Nom', f: (r) => '<b>' + E(r.nom) + '</b>' + (cli && r.nb >= 5 ? ' ' + U.badge('Fidèle', 'pri') : ''), t: (r) => r.nom }, { l: 'Téléphone', k: 'tel' }, { l: 'Adresse', k: 'adr' }, { l: cli ? 'Créances' : 'Dettes', al: 'r', f: (r) => (r.solde > 0.5 ? U.badge(GC.fmt(r.solde), cli ? 'war' : 'dan') : '<span class="mut">—</span>'), s: (r) => r.solde, t: (r) => String(r.solde) }].concat(cli ? [{ l: 'Achats', al: 'r', f: (r) => r.nb, s: (r) => r.nb, t: (r) => String(r.nb) }, { l: 'Total acheté', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.tot) + '</span>', s: (r) => r.tot, t: (r) => String(r.tot) }] : []);
    return '<div class="wrap">' + U.head(cli ? 'Clients' : 'Fournisseurs', '', '<button class="btn" data-act="csvexp" data-t="' + type + '">' + ic('dl') + 'Exporter CSV</button>' + (w ? '<button class="btn pri" data-act="newtie" data-k="' + type + '">' + ic('plus') + (cli ? 'Nouveau client' : 'Nouveau fournisseur') + '</button>' : '')) + U.table(type, cols, rows, { row: w ? 'opentie' : '', empty: 'Aucune fiche.' }) + '</div>';
  };
  V.cli = tiersPage('cli'); V.fou = tiersPage('fou');
  A.newtie = (el) => V.tieDialog(null, el.dataset.k); A.opentie = (el) => V.tieDialog(el.dataset.id);
  V.tieDialog = (id, type) => {
    const t = id ? D.tie(id) : { type, code: (type === 'cli' ? 'C-' : 'F-') + GC.pad(GC.db.seq[type === 'cli' ? 'C' : 'F']), nom: '', tel: '', adr: '', email: '' };
    U.modal({ title: (t.type === 'cli' ? 'Client' : 'Fournisseur') + (id ? '' : ' (nouveau)'), body: '<div class="g2">' + U.fld('t_code', 'Code', t.code) + U.fld('t_tel', 'Téléphone', t.tel) + '</div>' + U.fld('t_nom', 'Nom / raison sociale', t.nom, { focus: 1 }) + '<div class="g2">' + U.fld('t_adr', 'Adresse', t.adr) + U.fld('t_em', 'Email', t.email || '') + '</div>',
      foot: (id && D.isG() ? '<button class="btn dan" style="margin-right:auto" data-act="tiedel" data-id="' + id + '">' + ic('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="tiesave" data-id="' + (id || '') + '" data-k="' + t.type + '">Enregistrer</button>' });
  };
  A.tiesave = (el) => { const e = D.saveTie({ type: el.dataset.k, code: GC.val('t_code'), nom: GC.val('t_nom'), tel: GC.val('t_tel'), adr: GC.val('t_adr'), email: GC.val('t_em') }, el.dataset.id); if (e) return U.err(e); U.close(); done('Fiche enregistrée.'); };
  A.tiedel = (el) => U.confirm('Supprimer cette fiche ?', () => { const e = D.delTie(el.dataset.id); if (e) { U.close(); return U.info(e); } U.close(); done('Fiche supprimée.'); });

  /* ---------- Flux de stock ---------- */
  V.mv = () => {
    const f = (GC.S.f.mv = GC.S.f.mv || { from: '', to: '', type: '' }), w = D.canWrite('mv');
    const list = GC.db.mouv.filter((m) => (!f.from || m.date.slice(0, 10) >= f.from) && (!f.to || m.date.slice(0, 10) <= f.to) && (!f.type || (f.type === 'in' ? m.q > 0 : m.q < 0))).slice().reverse();
    let vin = 0, vout = 0; list.forEach((m) => (m.q > 0 ? (vin += m.q * m.pu) : (vout += -m.q * m.pu)));
    const cols = [
      { l: 'Date', f: (r) => GC.dt(r.date), s: (r) => r.date, t: (r) => GC.dt(r.date) }, { l: 'Opération', f: (r) => U.badge(r.type, r.q > 0 ? 'ok' : 'war'), t: (r) => r.type },
      { l: 'Article', f: (r) => '<b>' + E(r.nom) + '</b> <span class="mut">' + E(r.ref) + '</span>', t: (r) => r.nom + ' ' + r.ref }, { l: 'Qté', al: 'r', f: (r) => '<b class="num">' + (r.q > 0 ? '+' : '') + r.q + '</b>', s: (r) => r.q, t: (r) => String(r.q) },
      { l: 'Prix unitaire (figé)', al: 'r', f: (r) => '<span class="num">' + GC.fmt(r.pu) + '</span>', s: (r) => r.pu, t: (r) => String(r.pu) }, { l: 'Valeur', al: 'r', f: (r) => '<span class="num">' + GC.fmt(Math.abs(r.q) * r.pu) + '</span>', s: (r) => Math.abs(r.q) * r.pu, t: (r) => String(Math.abs(r.q) * r.pu) },
      { l: 'Par', f: (r) => E(r.by || ''), t: (r) => r.by || '' }, { l: 'Note', f: (r) => E(r.note || ''), t: (r) => r.note || '' }
    ];
    const bar = '<input class="inp" type="date" style="max-width:150px" data-chg="mvf" data-n="from" value="' + f.from + '" title="Du"><input class="inp" type="date" style="max-width:150px" data-chg="mvf" data-n="to" value="' + f.to + '" title="Au"><select class="inp" style="max-width:150px" data-chg="mvf" data-n="type"><option value="">Entrées et sorties</option><option value="in"' + (f.type === 'in' ? ' selected' : '') + '>Entrées</option><option value="out"' + (f.type === 'out' ? ' selected' : '') + '>Sorties</option></select>';
    return '<div class="wrap">' + U.head('Flux de stock', 'Chaque entrée et sortie conserve le prix d’origine, même si l’article évolue ensuite.', '<button class="btn" data-act="csvexp" data-t="mv">' + ic('dl') + 'Exporter CSV</button>' + (w ? '<button class="btn pri" data-act="newmv">' + ic('plus') + 'Mouvement manuel</button>' : '')) +
      '<div class="kpis" style="grid-template-columns:repeat(2,minmax(0,1fr))"><div class="card kpi"><span>Valeur des entrées (période)</span><b class="num">' + GC.fmt(vin) + '</b></div><div class="card kpi"><span>Valeur des sorties (période)</span><b class="num">' + GC.fmt(vout) + '</b></div></div>' +
      U.table('mv', cols, list, { bar, empty: 'Aucun mouvement.' }) + '</div>';
  };
  A.mvf = (el) => { GC.S.f.mv[el.dataset.n] = el.value; GC.app.render(); };
  A.newmv = () => U.modal({ title: 'Mouvement de stock manuel', body: U.sel('m_a', 'Article', [['', 'Choisir…']].concat(GC.db.articles.filter((a) => a.actif !== false).map((a) => [a.id, a.nom + ' (' + (D.stocks()[a.id] || 0) + ')']))) + '<div class="g2">' + U.sel('m_t', 'Type', ['Entrée', 'Sortie', 'Ajustement']) + U.fld('m_q', 'Quantité', '', { type: 'number' }) + '</div><p class="mut" style="margin:-4px 0 10px;font-size:12.5px">Pour un ajustement, saisis un nombre positif (ajout) ou négatif (retrait).</p>' + U.fld('m_n', 'Motif / note', ''), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="mvsave">Enregistrer</button>' });
  A.mvsave = () => { const e = D.mvManual(GC.val('m_a'), GC.val('m_t'), +GC.val('m_q'), GC.val('m_n')); if (e) return U.err(e); U.close(); done('Mouvement enregistré.'); };

  /* ---------- Journal de caisse ---------- */
  V.tre = () => {
    const ev = D.cash(); let ent = 0, sor = 0; ev.forEach((x) => (x.m > 0 ? (ent += x.m) : (sor -= x.m)));
    const cols = [
      { l: 'Date', f: (r) => GC.dt(r.t), s: (r) => r.t, t: (r) => GC.dt(r.t) }, { l: 'Libellé', k: 'l' }, { l: 'Mode', k: 'mo' },
      { l: 'Entrée', al: 'r', f: (r) => (r.m > 0 ? '<span class="num" style="color:hsl(var(--ok))">' + GC.fmt(r.m) + '</span>' : ''), s: (r) => r.m, t: (r) => (r.m > 0 ? String(r.m) : '') },
      { l: 'Sortie', al: 'r', f: (r) => (r.m < 0 ? '<span class="num" style="color:hsl(var(--dan))">' + GC.fmt(-r.m) + '</span>' : ''), s: (r) => -r.m, t: (r) => (r.m < 0 ? String(-r.m) : '') },
      { l: 'Solde', al: 'r', f: (r) => '<b class="num">' + GC.fmt(r.solde) + '</b>', s: (r) => r.solde, t: (r) => String(r.solde) }, { l: 'Par', f: (r) => E(r.by || ''), t: (r) => r.by || '' },
      { l: '', f: (r) => (r.auto ? '<span class="mut" title="Généré par un document">auto</span>' : '<button class="btn sm ic gh" data-act="tredel" data-id="' + r.id + '">' + ic('trash') + '</button>'), t: () => '' }
    ];
    return '<div class="wrap">' + U.head('Journal de caisse', 'Règlements clients, paiements fournisseurs et opérations saisies à la main.', '<button class="btn" data-act="csvexp" data-t="tre">' + ic('dl') + 'Exporter CSV</button><button class="btn pri" data-act="newtre">' + ic('plus') + 'Nouvelle opération</button>') +
      '<div class="kpis" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="card kpi"><span>Total des entrées</span><b class="num">' + GC.fmt(ent) + '</b></div><div class="card kpi"><span>Total des sorties</span><b class="num">' + GC.fmt(sor) + '</b></div><div class="card kpi"><span>Solde</span><b class="num">' + GC.fmt(ent - sor) + '</b></div></div>' + U.table('tre', cols, ev.slice().reverse(), { empty: 'Aucune opération de caisse.' }) + '</div>';
  };
  A.newtre = () => U.modal({ title: 'Opération de caisse', body: '<div class="g2">' + U.sel('c_s', 'Sens', ['Sortie', 'Entrée']) + U.fld('c_d', 'Date', GC.today(), { type: 'date' }) + '</div>' + U.fld('c_l', 'Libellé', '', { focus: 1 }) + '<div class="g3">' + U.sel('c_c', 'Catégorie', ['Vente comptoir', 'Apport', 'Loyer', 'Transport', 'Salaire', 'Électricité / Eau', 'Fournitures', 'Autre'], 'Autre') + U.sel('c_mo', 'Mode', ['Espèces', 'Mobile Money', 'Virement', 'Chèque']) + U.fld('c_m', 'Montant', '', { type: 'number', attr: 'min="0"' }) + '</div>', foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="tresave">Enregistrer</button>' });
  A.tresave = () => { const e = D.saveTre({ sens: GC.val('c_s'), date: GC.val('c_d') || GC.today(), lib: GC.val('c_l'), cat: GC.val('c_c'), mode: GC.val('c_mo'), m: +GC.val('c_m') || 0 }); if (e) return U.err(e); U.close(); done('Opération enregistrée.'); };
  A.tredel = (el) => U.confirm('Supprimer cette opération de caisse ? Elle restera tracée dans le journal d’audit.', () => { const e = D.delTre(el.dataset.id); U.close(); if (e) return U.info(e); done('Opération supprimée.'); });

  /* ---------- Journal d'audit ---------- */
  const fv = (v) => (v === true ? 'oui' : v === false ? 'non' : v && typeof v === 'object' ? JSON.stringify(v) : v === '' || v == null ? '(vide)' : String(v));
  V.audit = () => {
    const f = (GC.S.f.au = GC.S.f.au || { u: '', a: '', from: '', to: '' }), LAB = GC.audit.LAB;
    const list = GC.db.audit.filter((e) => (!f.u || e.u === f.u) && (!f.a || e.act.split('.')[0] === f.a) && (!f.from || e.d.slice(0, 10) >= f.from) && (!f.to || e.d.slice(0, 10) <= f.to)).slice().reverse();
    const users = Array.from(new Set(GC.db.audit.map((e) => e.u))), groups = Array.from(new Set(GC.db.audit.map((e) => e.act.split('.')[0])));
    const cols = [
      { l: 'N°', f: (e) => '<span class="mut num">' + e.n + '</span>', s: (e) => e.n, t: (e) => String(e.n) }, { l: 'Date et heure', f: (e) => GC.dt(e.d), s: (e) => e.d, t: (e) => GC.dt(e.d) }, { l: 'Utilisateur', f: (e) => '<b>' + E(e.u) + '</b> <span class="mut">' + E(e.r) + '</span>', t: (e) => e.u + ' ' + e.r },
      { l: 'Action', f: (e) => U.badge(LAB[e.act] || e.act, /annuler|supprimer|echec/.test(e.act) ? 'dan' : /valider|creer/.test(e.act) ? 'ok' : /modifier|mouvement|reglement/.test(e.act) ? 'war' : ''), t: (e) => LAB[e.act] || e.act },
      { l: 'Objet', f: (e) => E(e.ent) + ' <span class="mut">' + E(e.ref) + '</span>', t: (e) => e.ent + ' ' + e.ref },
      { l: 'Détail (ancienne → nouvelle valeur)', cls: 'wrap', t: (e) => e.txt + ' ' + (e.chg || []).map((c) => c.k + fv(c.o) + fv(c.n)).join(' '), f: (e) => '<div>' + E(e.txt) + '</div>' + (e.chg || []).map((c) => '<div class="diff">' + E(c.k) + ' : <s>' + E(fv(c.o)) + '</s> → <b>' + E(fv(c.n)) + '</b></div>').join('') + (e.snap ? '<div class="diff mut">' + E(Object.keys(e.snap).slice(0, 8).map((k) => k + ' : ' + fv(e.snap[k])).join(' · ').slice(0, 260)) + '</div>' : '') }
    ];
    const bar = '<select class="inp" style="max-width:170px" data-chg="auf" data-n="u"><option value="">Tous les utilisateurs</option>' + users.map((u) => '<option' + (f.u === u ? ' selected' : '') + '>' + E(u) + '</option>').join('') + '</select><select class="inp" style="max-width:170px" data-chg="auf" data-n="a"><option value="">Toutes les actions</option>' + groups.map((g) => '<option value="' + g + '"' + (f.a === g ? ' selected' : '') + '>' + g + '</option>').join('') + '</select><input class="inp" type="date" style="max-width:150px" data-chg="auf" data-n="from" value="' + f.from + '"><input class="inp" type="date" style="max-width:150px" data-chg="auf" data-n="to" value="' + f.to + '">';
    return '<div class="wrap">' + U.head('Journal d’audit', 'Historique infalsifiable : chaque entrée est chaînée à la précédente par une empreinte SHA-256.', '<button class="btn" data-act="csvexp" data-t="audit">' + ic('dl') + 'Exporter CSV</button><button class="btn pri" data-act="auverify">' + ic('shield') + 'Vérifier l’intégrité</button>') + U.table('audit', cols, list, { bar, page: 30, empty: 'Aucune entrée.' }) + '</div>';
  };
  A.auf = (el) => { GC.S.f.au[el.dataset.n] = el.value; GC.app.render(); };
  A.auverify = () => { const r = GC.audit.verify(); U.modal({ title: 'Vérification d’intégrité', size: 'n', body: r.ok ? '<div class="row" style="gap:12px"><span class="badge ok" style="height:34px;width:34px;justify-content:center">' + ic('check', 18) + '</span><div><b>Journal intact</b><div class="mut">' + r.count + ' entrée(s) vérifiée(s). Aucune modification ni suppression détectée.</div></div></div><p class="mut" style="font-size:12px;word-break:break-all;margin-bottom:0">Empreinte de tête : ' + (r.head || '—') + '</p>' : '<div class="er" style="display:block"><b>Anomalie détectée</b> à l’entrée n° ' + r.at + ' : le journal a été modifié ou une entrée a été supprimée.</div>', foot: '<button class="btn pri" data-act="mclose">OK</button>' }); };

  /* ---------- Ma Société ---------- */
  const socForm = () => ({ nom: GC.val('s_nom'), gerant: GC.val('s_ger'), adr: GC.val('s_adr'), tel: GC.val('s_tel'), email: GC.val('s_em'), nif: GC.val('s_nif'), dev: GC.val('s_dev') || 'GNF', tva: Math.min(100, Math.max(0, +GC.val('s_tva') || 0)), mentions: GC.val('s_men'), activite: GC.val('s_act'), ville: GC.val('s_vil'), nextFA: Math.floor(+GC.val('s_next') || 0), remiseMax: Math.min(100, Math.max(0, +GC.val('s_rm') || 0)), wm: GC.val('s_wm') || 'nom', wmui: GC.raw('s_wui') === '1', wmdoc: GC.raw('s_wdo') === '1' });
  V.soc = () => {
    const s = GC.db.soc; GC.S.logoTmp = undefined; const lg = s.logoId && GC.db.assets[s.logoId];
    return '<div class="wrap">' + U.head('Ma Société', 'Ces informations apparaissent sur tous les documents imprimés.', '<button class="btn pri" data-act="socsave">' + ic('check') + 'Enregistrer</button>') + '<div class="cols"><div class="card"><div class="cb" data-soc="1">' +
      '<div class="row" style="gap:16px;margin-bottom:14px"><div class="logo-box" id="logo-box">' + (lg ? '<img src="' + lg + '">' : 'Aucun logo') + '</div><div><button class="btn sm" data-act="logopick">' + ic('img') + 'Choisir un logo</button> <button class="btn sm gh" data-act="logoclear">Retirer</button><p class="mut" style="margin:8px 0 0;font-size:12.5px">PNG ou JPG, redimensionné automatiquement et stocké localement.</p></div></div>' +
      U.fld('s_nom', 'Raison sociale (en-tête, ligne 1)', s.nom) + U.fld('s_act', 'Activité (en-tête, ligne 2)', s.activite, { ph: 'Ex. COMMERCE GENERAL' }) + '<div class="g2">' + U.fld('s_ger', 'Gérant (nom et prénom)', s.gerant) + U.fld('s_nif', 'NIF / RCCM', s.nif) + U.fld('s_tel', 'Téléphone(s)', s.tel, { ph: '(+224) 622 24 10 10 / 622 24 09 09' }) + U.fld('s_em', 'Email', s.email) + '</div>' + U.fld('s_adr', 'Adresse (en-tête, ligne 3)', s.adr, { ph: 'Commune de Matam Conakry Rép. de Guinée' }) +
      '<div class="g2"><label class="fld"><span>Devise par défaut</span><input class="inp" id="s_dev" list="devs" value="' + E(s.dev) + '"><datalist id="devs"><option>GNF</option><option>XOF</option><option>USD</option><option>EUR</option></datalist></label>' + U.fld('s_tva', 'TVA par défaut (%) — 0 si non applicable', s.tva, { type: 'number', attr: 'min="0" max="100"' }) + '</div>' +
      '<div class="g2">' + U.fld('s_vil', 'Ville (pour « Conakry, le … »)', s.ville) + U.fld('s_next', 'Prochain numéro de facture', GC.db.seq.FA, { type: 'number', attr: 'min="1"' }) + '</div><p class="mut" style="margin:-6px 0 12px;font-size:12.5px">Tape 901 pour obtenir 000901. Le numéro doit être supérieur au dernier numéro utilisé.</p><label class="fld"><span>NB — mention en bas des documents</span><textarea class="inp" id="s_men" rows="2" placeholder="Les marchandises vendues ne sont ni échangé, ni retourné">' + E(s.mentions) + '</textarea></label>' + '<div class="g2" style="margin-top:12px">' + U.fld('s_rm', 'Remise maximale autorisée aux commerciaux (%)', s.remiseMax || 0, { type: 'number', attr: 'min="0" max="100"' }) + U.sel('s_wm', 'Filigrane', [['nom', 'Nom de la société'], ['logo', 'Logo']], s.wm || 'nom') + '</div><div class="g2">' + U.sel('s_wui', 'Filigrane à l’écran', [['1', 'Oui'], ['0', 'Non']], s.wmui === false ? '0' : '1') + U.sel('s_wdo', 'Filigrane sur les documents', [['1', 'Oui'], ['0', 'Non']], s.wmdoc === false ? '0' : '1') + '</div></div></div>' +
      '<div class="card"><h3>Aperçu de l’en-tête</h3><div class="cb"><div style="background:#fff;padding:14px;border-radius:8px;border:1px solid hsl(var(--bd));overflow:hidden;color:#111" id="soc-prev">' + '</div><p class="mut" style="font-size:12.5px">Le modèle A4 (en-tête, encadré client, tableau, totaux, signature et cachet) s’applique à toutes les factures, devis, bons de livraison et réceptions.</p></div></div></div></div>';
  };
  V.socPreview = () => {
    const el = document.getElementById('soc-prev'); if (!el) return; const f = socForm(), tmp = GC.S.logoTmp, id = GC.db.soc.logoId, soc = Object.assign({}, GC.db.soc, f);
    const logo = tmp !== undefined ? tmp : id ? GC.db.assets[id] : '';
    const fake = soc.logoId; soc.logoId = '__tmp'; const old = GC.db.assets.__tmp; GC.db.assets.__tmp = logo; if (!logo) soc.logoId = '';
    el.innerHTML = '<div style="transform:scale(.78);transform-origin:top left;width:128%">' + GC.print.header(soc, { type: 'FA', num: D.fmtNum('FA', f.nextFA || GC.db.seq.FA), date: GC.today() }) + '</div>'; delete GC.db.assets.__tmp; if (old) GC.db.assets.__tmp = old;
  };
  A.logopick = () => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => {
    const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, 520 / im.width, 260 / im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      GC.S.logoTmp = c.toDataURL(/jpe?g/i.test(f.type) ? 'image/jpeg' : 'image/png', 0.9); document.getElementById('logo-box').innerHTML = '<img src="' + GC.S.logoTmp + '">'; V.socPreview(); }; im.src = r.result; }; r.readAsDataURL(f); }; i.click(); };
  A.logoclear = () => { GC.S.logoTmp = ''; document.getElementById('logo-box').textContent = 'Aucun logo'; V.socPreview(); };
  A.socsave = () => { const e = D.saveSoc(socForm(), GC.S.logoTmp); if (e) return U.err ? U.toast(e, true) : 0; GC.app.shell(); U.toast('Informations de la société enregistrées.'); };

  /* ---------- Utilisateurs ---------- */
  V.usr = () => {
    const cols = [{ l: 'Nom', f: (u) => '<b>' + E(u.nom) + '</b>', t: (u) => u.nom }, { l: 'Identifiant', k: 'login' }, { l: 'Profil', f: (u) => U.badge(u.role, u.role === 'Gérant' ? 'pri' : ''), t: (u) => u.role }];
    return '<div class="wrap">' + U.head('Utilisateurs', 'Administrateur : accès complet · Comptable : caisse, avoirs, clôture · Commercial : ses ventes · Magasinier : stock.', (GC.remote ? '' : '<button class="btn" data-act="newrecov">Nouveau code de secours</button> ') + '<button class="btn pri" data-act="newusr">' + ic('plus') + 'Nouvel utilisateur</button>') + U.table('usr', cols, GC.db.users, { row: 'openusr', search: false }) + '</div>';
  };
  A.newusr = () => V.usrDialog(); A.openusr = (el) => V.usrDialog(el.dataset.id);
  V.usrDialog = (id) => {
    const u = id ? GC.db.users.find((x) => x.id === id) : { nom: '', login: '', role: 'Vendeur' };
    U.modal({ title: id ? 'Modifier l’utilisateur' : 'Nouvel utilisateur', body: U.fld('u_nom', 'Nom complet', u.nom, { focus: 1 }) + '<div class="g2">' + U.fld('u_log', 'Identifiant', u.login) + U.sel('u_rol', 'Profil', ['Gérant', 'Comptable', 'Vendeur', 'Magasinier'].map((r) => [r, D.roleLabel(r)]), u.role) + '</div>' + U.fld('u_pw', id ? 'Nouveau mot de passe (vide = inchangé)' : 'Mot de passe (6 caractères minimum)', '', { type: 'password' }),
      foot: (id ? '<button class="btn dan" style="margin-right:auto" data-act="usrdel" data-id="' + id + '">' + ic('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="usrsave" data-id="' + (id || '') + '">Enregistrer</button>' });
  };
  A.usrsave = (el) => { const e = D.saveUser({ nom: GC.val('u_nom'), login: GC.val('u_log').toLowerCase(), role: GC.val('u_rol'), pw: GC.raw('u_pw') }, el.dataset.id); if (e) return U.err(e); U.close(); GC.app.shell(); U.toast('Utilisateur enregistré.'); };
  A.usrdel = (el) => U.confirm('Supprimer ce compte ?', () => { const e = D.delUser(el.dataset.id); U.close(); if (e) return U.info(e); done('Utilisateur supprimé.'); });

  /* ---------- Sauvegardes ---------- */
  V.bak = () => {
    const v = GC.audit.verify(), kb = Math.round(JSON.stringify(GC.db).length / 1024), db = GC.db;
    const card = (t, d, b) => '<div class="card"><div class="cb"><b>' + t + '</b><p class="mut" style="margin:4px 0 12px">' + d + '</p>' + b + '</div></div>';
    return '<div class="wrap">' + U.head('Sauvegardes & sécurité', 'Données stockées localement sur ce poste. Garde toujours une copie hors de l’ordinateur.') + '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' +
      card('Sauvegarde chiffrée (recommandée)', 'Fichier .gcbak protégé par mot de passe (AES-256-GCM). Sans le mot de passe, il est illisible.', '<button class="btn pri" data-act="bkenc">' + ic('lock') + 'Créer une sauvegarde chiffrée</button>') +
      card('Export JSON', 'Copie lisible et non chiffrée de toute la base — à conserver en lieu sûr.', '<button class="btn" data-act="bkjson">' + ic('dl') + 'Exporter en JSON</button>') +
      card('Restaurer', 'Remplace toutes les données actuelles par celles d’une sauvegarde (.gcbak ou .json). Une trace est ajoutée au journal.', '<button class="btn" data-act="bkrest">' + ic('ul') + 'Restaurer un fichier</button>') +
      card('Sauvegardes automatiques', 'Une copie par jour est conservée (30 jours) dans Documents\\GestionCommerce\\sauvegardes.', '<button class="btn" data-act="bkopen">Ouvrir le dossier</button>') +
      card('Intégrité du journal d’audit', v.ok ? U.badge('Intact — ' + v.count + ' entrée(s)', 'ok') + ' <span class="mut" style="font-size:12px">tête : ' + (v.head || '').slice(0, 16) + '…</span>' : U.badge('Anomalie à l’entrée ' + v.at, 'dan'), '<button class="btn" data-act="auverify">' + ic('shield') + 'Vérifier maintenant</button>') +
      card('Contrôle d’intégrité des documents', (() => { const c = D.check(); return c.ok ? U.badge('Intacts — ' + c.count + ' document(s) scellé(s)', 'ok') : U.badge('Altération : ' + c.bad.join(', '), 'dan'); })(), '<button class="btn" data-act="chkrun">' + ic('shield') + 'Contrôler maintenant</button>') +
      card('Contenu de la base', db.articles.length + ' articles · ' + db.tiers.length + ' tiers · ' + db.docs.length + ' documents · ' + db.mouv.length + ' mouvements · ' + db.audit.length + ' entrées d’audit · ' + kb + ' Ko', '') + '</div></div>';
  };
  async function derive(pw, salt) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 200000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
  GC.encrypt = async (text, pw) => { const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), key = await derive(pw, salt); const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text)); return JSON.stringify({ app: 'gestion-commerce', v: 1, kdf: 'PBKDF2-SHA256', it: 200000, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(ct)) }); };
  GC.decrypt = async (json, pw) => { const o = JSON.parse(json), key = await derive(pw, unb64(o.salt)); const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.data)); return new TextDecoder().decode(pt); };
  A.bkenc = () => U.modal({ title: 'Sauvegarde chiffrée', size: 'n', body: '<p class="mut" style="margin-top:0">Choisis un mot de passe d’au moins 8 caractères. <b>Il n’existe aucun moyen de le récupérer.</b></p>' + U.fld('b_pw', 'Mot de passe', '', { type: 'password', focus: 1 }) + U.fld('b_pw2', 'Confirmer', '', { type: 'password' }), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="bkencgo">Créer la sauvegarde</button>' });
  A.bkencgo = async () => {
    const p = GC.raw('b_pw'); if (p.length < 8) return U.err('Mot de passe trop court (8 caractères minimum).'); if (p !== GC.raw('b_pw2')) return U.err('Les deux mots de passe sont différents.');
    GC.audit.log('systeme.sauvegarde', 'Système', 'chiffrée', { txt: 'Sauvegarde chiffrée exportée' }); GC.flush();
    const txt = await GC.encrypt(JSON.stringify(GC.db), p); U.close(); const ok = await download('sauvegarde-' + GC.today() + '.gcbak', txt); if (ok !== false) U.toast('Sauvegarde chiffrée créée.'); GC.app.render();
  };
  A.bkjson = () => { GC.audit.log('systeme.sauvegarde', 'Système', 'JSON', { txt: 'Export JSON non chiffré' }); GC.flush(); download('export-' + GC.today() + '.json', JSON.stringify(GC.db, null, 1), 'application/json').then(() => U.toast('Export JSON créé.')); GC.app.render(); };
  A.bkopen = () => { if (window.api && window.api.folder) window.api.folder(); else U.info('Disponible dans l’application installée.'); };
  A.bkrest = async () => {
    const f = await pick('.gcbak,.json,.txt'); if (!f) return;
    let enc = false; try { enc = !!JSON.parse(f.text).salt; } catch (e) { return U.info('Fichier illisible : ce n’est pas une sauvegarde valide.'); }
    GC._rest = f; if (enc) U.modal({ title: 'Sauvegarde chiffrée', size: 'n', body: U.fld('r_pw', 'Mot de passe de la sauvegarde', '', { type: 'password', focus: 1 }), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="bkrestgo">Déchiffrer</button>' }); else restoreText(f.text);
  };
  A.bkrestgo = async () => { try { const t = await GC.decrypt(GC._rest.text, GC.raw('r_pw')); U.close(); restoreText(t); } catch (e) { U.err('Mot de passe incorrect ou fichier corrompu.'); } };
  function restoreText(t) {
    let o; try { o = JSON.parse(t); } catch (e) { return U.info('Fichier illisible.'); }
    if (!(o && o.soc && o.articles && o.docs && o.mouv && o.users)) return U.info('Ce fichier n’est pas une sauvegarde de Gestion Commerce.');
    U.confirm('Remplacer TOUTES les données actuelles par cette sauvegarde (' + o.articles.length + ' articles, ' + o.docs.length + ' documents) ? Tu devras te reconnecter.', () => {
      const who = GC.S.user.nom; GC.db = GC.normalize(o.v >= 3 ? o : GC.migrate(o)); GC.S.user = { nom: who, role: 'Gérant' }; GC.audit.log('systeme.restauration', 'Système', '', { txt: 'Base restaurée depuis une sauvegarde par ' + who }); GC.flush(); U.closeAll(); GC.app.logout(); U.toast('Sauvegarde restaurée. Reconnecte-toi.');
    }, { title: 'Restauration', ok: 'Restaurer' });
  }
})();
