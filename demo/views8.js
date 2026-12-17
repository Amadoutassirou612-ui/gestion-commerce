/* Gestion Commerce — Écrans « Plusieurs boutiques » :
   sélecteur de boutique (gérant), page Paramètres › Boutiques, boutique de chaque employé,
   rentabilité par boutique sur le tableau de bord, transfert de stock entre boutiques. */
(function () {
  const GC = window.GC, D = GC.dom, U = GC.ui, V = GC.views, A = GC.act, app = GC.app, E = GC.esc, ic = U.ic;
  try { GC.S.shopSel = localStorage.getItem('gc_shop') || 'all'; } catch (e) { GC.S.shopSel = 'all'; }

  /* ---------- Affichage filtré sur la boutique choisie ---------- */
  const render0 = app.render;
  app.render = function () {
    const args = arguments;
    if (!D.multi()) return render0.apply(app, args);
    const r = D.withShop(D.viewShop(), () => { const r0 = GC.S._rend; GC.S._rend = true; try { return render0.apply(app, args); } finally { GC.S._rend = r0; } });
    shopBanner();
    return r;
  };

  /* Rappel, sur les pages où l'on enregistre, de la boutique concernée */
  const OP_PAGES = ['vente', 'jour', 'DE', 'BL', 'FA', 'AV', 'BR', 'inv', 'mv', 'tre'];
  const shopBanner = () => {
    if (!D.multi() || !GC.S.user || !OP_PAGES.includes(GC.S.page)) return;
    const w = document.querySelector('#view .wrap'); if (!w || w.querySelector('.shopbar')) return;
    const v = D.viewShop(), b = document.createElement('div'); b.className = 'shopbar';
    b.innerHTML = v === 'all'
      ? ic('building') + '<span>Toutes les boutiques sont affichées. Les nouvelles opérations sont enregistrées dans <b>' + E(D.shopName(D.mainShop())) + '</b> : choisissez une boutique en haut pour travailler dans une autre.</span>'
      : ic('building') + '<span>Boutique : <b>' + E(D.shopName(v)) + '</b></span>';
    w.insertBefore(b, w.firstChild);
  };

  /* ---------- Sélecteur dans la barre du haut ---------- */
  const shell0 = app.shell;
  app.shell = function () {
    const r = shell0.apply(app, arguments);
    try {
      const top = document.querySelector('header.top'), sp = top && top.querySelector('.sp');
      if (top && sp && D.multi() && GC.S.user && !top.querySelector('.shopsel')) {
        const us = D.userShop(), el = document.createElement('div'); el.className = 'shopsel';
        if (us) el.innerHTML = '<span class="shopchip" title="Votre boutique">' + ic('building') + E(D.shopName(us)) + '</span>';
        else {
          const v = D.viewShop();
          el.innerHTML = '<label class="shopchip sel" title="Boutique affichée">' + ic('building') + '<select class="nt" data-chg="shopsel" aria-label="Boutique affichée"><option value="all"' + (v === 'all' ? ' selected' : '') + '>Toutes les boutiques</option>' +
            D.shops().map((s) => '<option value="' + E(s.id) + '"' + (v === s.id ? ' selected' : '') + '>' + E(s.nom) + '</option>').join('') + '</select></label>';
        }
        top.insertBefore(el, sp.nextSibling);
      }
    } catch (e) { /* jamais bloquant */ }
    return r;
  };
  A.shopsel = (el) => { GC.S.shopSel = el.value; try { localStorage.setItem('gc_shop', el.value); } catch (e) { /* ignoré */ } app.shell(); };

  /* ---------- Page Paramètres › Boutiques ---------- */
  app.pages.push({ id: 'shops', label: 'Boutiques', ic: 'building', g: 'Paramètres' });
  V.shops = () => {
    if (!D.isG()) return '<div class="wrap"><div class="card"><div class="cb">Réservé au gérant.</div></div></div>';
    const L = D.shops(), users = GC.db.users;
    const intro = '<div class="card"><div class="cb"><b>Une boutique, ou plusieurs ?</b><p class="mut" style="margin:6px 0 0">Ajoutez une boutique pour chaque point de vente. Chacune a <b>son stock</b>, <b>sa caisse</b> et <b>sa clôture du soir</b>. Chaque employé est rattaché à sa boutique et ne voit qu’elle ; vous, gérant, voyez chaque boutique séparément et le total sur le tableau de bord. ' +
      (L.length ? '' : 'À la création de la deuxième boutique, tout ce qui existe déjà (ventes, stock, caisse) est rattaché à la <b>boutique principale</b>.') + '</p></div></div>';
    const rows = L.map((s, i) => {
      const n = users.filter((u) => (u.shop || (u.role !== 'Gérant' ? D.mainShop() : '')) === s.id).length;
      return '<tr><td><b>' + E(s.nom) + '</b>' + (i === 0 ? ' ' + U.badge('Principale', 'pri') : '') + '</td><td>' + n + ' employé(s)</td><td style="text-align:right"><button class="btn sm" data-act="shopren" data-id="' + E(s.id) + '">' + ic('edit') + 'Renommer</button></td></tr>';
    }).join('');
    const list = L.length ? '<div class="card shopcard"><div class="cb" style="padding:0"><table class="tbl"><thead><tr><th>Boutique</th><th>Employés</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' : '';
    const next = '<div class="card"><div class="cb"><b>Employés</b><p class="mut" style="margin:6px 0 0">Pour rattacher un employé à une boutique : <b>Paramètres › Utilisateurs</b>, ouvrez sa fiche et choisissez sa boutique.</p></div></div>';
    return '<div class="wrap">' + U.head('Boutiques', 'Vos points de vente : stock, caisse et rentabilité séparés.', '<button class="btn pri" data-act="shopnew">' + ic('plus') + (L.length ? 'Nouvelle boutique' : 'Ajouter une deuxième boutique') + '</button>') + intro + list + (L.length ? next : '') + '</div>';
  };
  const shopDialog = (id) => {
    const s = id ? D.shops().find((x) => x.id === id) : null, first = !D.shops().length;
    U.modal({ title: s ? 'Renommer la boutique' : 'Nouvelle boutique', size: 'n',
      body: (first ? '<p class="mut" style="margin-top:0">Votre boutique actuelle devient la <b>boutique principale</b> et garde tout son historique. Indiquez le nom de la nouvelle boutique.</p>' : '') + U.fld('sh_nom', 'Nom de la boutique', s ? s.nom : '', { focus: 1, attr: 'maxlength="60" placeholder="Ex. Boutique Madina"' }),
      foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="shopsave" data-id="' + (id || '') + '">Enregistrer</button>' });
  };
  A.shopnew = () => shopDialog(); A.shopren = (el) => shopDialog(el.dataset.id);
  A.shopsave = (el) => { const e = D.saveShop(GC.val('sh_nom'), el.dataset.id || ''); if (e) return U.err(e); U.close(); app.shell(); U.toast('Boutique enregistrée.'); };

  /* ---------- Utilisateurs : boutique de chaque employé ---------- */
  const usrShopName = (u) => (u.shop ? D.shopName(u.shop) : u.role === 'Gérant' ? 'Toutes' : D.shopName(D.mainShop()));
  const usr0 = V.usr;
  V.usr = function () {
    if (!D.multi()) return usr0.apply(V, arguments);
    const cols = [{ l: 'Nom', f: (u) => '<b>' + E(u.nom) + '</b>', t: (u) => u.nom }, { l: 'Identifiant', k: 'login' }, { l: 'Profil', f: (u) => U.badge(D.roleLabel(u.role), u.role === 'Gérant' ? 'pri' : ''), t: (u) => u.role }, { l: 'Boutique', f: (u) => E(usrShopName(u)), t: usrShopName }];
    return '<div class="wrap">' + U.head('Utilisateurs', 'Administrateur : accès complet · Comptable : caisse, avoirs, clôture · Commercial : ses ventes · Magasinier : stock.', (GC.remote ? '' : '<button class="btn" data-act="newrecov">Nouveau code de secours</button> ') + '<button class="btn pri" data-act="newusr">' + ic('plus') + 'Nouvel utilisateur</button>') + U.table('usr', cols, GC.db.users, { row: 'openusr', search: false }) + '</div>';
  };
  const dlg0 = V.usrDialog;
  V.usrDialog = function (id) {
    if (!D.multi()) return dlg0.apply(V, arguments);
    const u = id ? GC.db.users.find((x) => x.id === id) : { nom: '', login: '', role: 'Vendeur', shop: D.viewShop() === 'all' ? D.mainShop() : D.viewShop() };
    const shops = [['', 'Toutes les boutiques (gérant)']].concat(D.shops().map((s) => [s.id, s.nom]));
    U.modal({ title: id ? 'Modifier l’utilisateur' : 'Nouvel utilisateur',
      body: U.fld('u_nom', 'Nom complet', u.nom, { focus: 1 }) + '<div class="g2">' + U.fld('u_log', 'Identifiant', u.login) + U.sel('u_rol', 'Profil', ['Gérant', 'Comptable', 'Vendeur', 'Magasinier'].map((r) => [r, D.roleLabel(r)]), u.role) + '</div>' +
        U.sel('u_shop', 'Boutique', shops, u.shop || (u.role === 'Gérant' ? '' : D.mainShop())) + '<p class="mut" style="font-size:13px;margin:-4px 0 10px">L’employé ne voit que les ventes, le stock et la caisse de sa boutique.</p>' +
        U.fld('u_pw', id ? 'Nouveau mot de passe (vide = inchangé)' : 'Mot de passe (6 caractères minimum)', '', { type: 'password' }),
      foot: (id ? '<button class="btn dan" style="margin-right:auto" data-act="usrdel" data-id="' + id + '">' + ic('trash') + 'Supprimer</button>' : '') + '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="usrsave" data-id="' + (id || '') + '">Enregistrer</button>' });
  };
  const save0 = A.usrsave;
  A.usrsave = function (el) {
    const sh = document.getElementById('u_shop'); if (!sh) return save0.apply(A, arguments);
    const want = sh.value, login = GC.val('u_log').toLowerCase(), role = GC.val('u_rol');
    if (!want && role !== 'Gérant') return U.err('Choisissez la boutique de cet employé : seul un administrateur peut voir toutes les boutiques.');
    const e = D.saveUser({ nom: GC.val('u_nom'), login, role, pw: GC.raw('u_pw') }, el.dataset.id); if (e) return U.err(e);
    const u = GC.db.users.find((x) => x.login === login);
    const e2 = u ? D.setUserShop(u.id, want) : null;
    U.close(); app.shell(); U.toast(e2 || 'Utilisateur enregistré.', !!e2);
  };

  /* ---------- Tableau de bord : rentabilité par boutique (gérant, vue « Toutes ») ---------- */
  const dash0 = V.dash;
  V.dash = function () {
    const h = dash0.apply(V, arguments);
    if (!D.multi() || !D.isG() || D.viewShop() !== 'all' || D.userShop()) return h;
    const L = D.shops(), st = L.map((s) => ({ s, k: D.shopStats(s.id) })), tot = { ca: 0, mg: 0, enc: 0, cash: 0, cre: 0, vs: 0, nb: 0 };
    st.forEach((x) => Object.keys(tot).forEach((k) => { tot[k] += x.k[k]; }));
    const best = st.reduce((b, x) => (x.k.mg > (b ? b.k.mg : -Infinity) ? x : b), null);
    const hidden = h.indexOf('data-act="dshow"') >= 0;   // tableau de bord masqué : les montants par boutique le sont aussi
    const money = (v) => (hidden ? '•••••• ' + GC.db.soc.dev : GC.fmt(v));
    const td = (v) => '<td class="num" style="text-align:right">' + money(v) + '</td>';
    const row = (n, k, strong, sid) => '<tr' + (strong ? ' style="font-weight:700;border-top:2px solid hsl(var(--bd))"' : '') + '><td>' + n + '</td><td class="num" style="text-align:right">' + k.nb + '</td>' + td(k.ca) + td(k.mg) + td(k.enc) + td(k.cash) + td(k.vs) + '<td style="text-align:right">' + (sid ? '<button class="btn sm gh" data-act="shopgo" data-id="' + E(sid) + '">Voir</button>' : '') + '</td></tr>';
    const card = '<div class="card shopcard"><div class="cb"><div class="row" style="justify-content:space-between;align-items:baseline;margin-bottom:10px"><b>Rentabilité par boutique — ce mois-ci</b>' + (best && best.k.mg > 0 && !hidden ? '<span class="mut" style="font-size:13px">Meilleure marge : <b>' + E(best.s.nom) + '</b></span>' : '') + '</div>' +
      '<div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Boutique</th><th style="text-align:right">Factures</th><th style="text-align:right">Chiffre d’affaires</th><th style="text-align:right">Marge brute (HT)</th><th style="text-align:right">Encaissé</th><th style="text-align:right">Solde de caisse</th><th style="text-align:right">Valeur du stock</th><th></th></tr></thead><tbody>' +
      st.map((x) => row('<b>' + E(x.s.nom) + '</b>', x.k, false, x.s.id)).join('') + row('Total', tot, true) + '</tbody></table></div></div></div>';
    const at = h.indexOf('<div class="kpis'); return at > 0 ? h.slice(0, at) + card + h.slice(at) : h + card;
  };
  A.shopgo = (el) => { GC.S.shopSel = el.dataset.id; try { localStorage.setItem('gc_shop', el.dataset.id); } catch (e) { /* ignoré */ } app.shell(); };

  /* ---------- Flux de stock : transfert entre boutiques ---------- */
  const mv0 = V.mv;
  V.mv = function () {
    const h = mv0.apply(V, arguments); if (!D.multi() || !D.isG()) return h;
    const btn = '<button class="btn" data-act="trfopen">' + ic('swap') + 'Transfert entre boutiques</button> ';
    return h.replace('<div class="row">', '<div class="row">' + btn);
  };
  A.trfopen = () => {
    const arts = GC.db.articles.filter((a) => a.actif !== false).sort((a, b) => a.nom.localeCompare(b.nom));
    const sh = D.shops().map((s) => [s.id, s.nom]), v = D.viewShop(), from = v === 'all' ? D.mainShop() : v, to = (D.shops().find((s) => s.id !== from) || {}).id;
    U.modal({ title: 'Transfert entre boutiques', size: 'n',
      body: U.sel('tr_art', 'Article', [['', 'Choisir…']].concat(arts.map((a) => [a.id, a.nom + ' (' + a.ref + ')'])), '') +
        '<div class="g2">' + U.sel('tr_from', 'Depuis', sh, from) + U.sel('tr_to', 'Vers', sh, to) + '</div>' + U.fld('tr_q', 'Quantité', '', { type: 'number', attr: 'min="1" step="1" inputmode="numeric"' }) + U.fld('tr_note', 'Note (facultatif)', '', { attr: 'maxlength="200"' }) +
        '<p class="mut" style="font-size:13px;margin:0">Le stock sort de la première boutique et entre dans la seconde, au prix d’achat. La valeur totale du stock ne change pas.</p>',
      foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="trfsave">Transférer</button>' });
  };
  A.trfsave = () => { const e = D.transfer(GC.val('tr_art'), GC.val('tr_q'), GC.val('tr_from'), GC.val('tr_to'), GC.val('tr_note')); if (e) return U.err(e); U.close(); app.render(); U.toast('Transfert enregistré.'); };
})();
