/* ===== app.js : shell (sidebar + header), routage, connexion, événements ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, ic = U.ic, A = GC.act, V = GC.views, app = (GC.app = {});

  app.pages = [
    { id: 'dash', label: 'Tableau de bord', ic: 'grid', g: 'Pilotage' },
    { id: 'vente', label: 'Vente rapide', ic: 'plus', g: 'Ventes' }, { id: 'jour', label: 'Ventes du jour', ic: 'bars', g: 'Ventes' }, { id: 'DE', label: 'Devis / commandes', ic: 'file', g: 'Ventes' }, { id: 'BL', label: 'Bons de livraison', ic: 'truck', g: 'Ventes' }, { id: 'FA', label: 'Factures', ic: 'file', g: 'Ventes' }, { id: 'AV', label: 'Avoirs', ic: 'file', g: 'Ventes' }, { id: 'rel', label: 'Relevés & impayés', ic: 'users', g: 'Ventes' },
    { id: 'BR', label: 'Réceptions', ic: 'truck', g: 'Achats' },
    { id: 'art', label: 'Articles', ic: 'box', g: 'Catalogue' }, { id: 'cli', label: 'Clients', ic: 'users', g: 'Catalogue' }, { id: 'fou', label: 'Fournisseurs', ic: 'truck', g: 'Catalogue' },
    { id: 'mv', label: 'Flux de stock', ic: 'swap', g: 'Stock & caisse' }, { id: 'inv', label: 'Inventaire', ic: 'box', g: 'Stock & caisse' }, { id: 'rap', label: 'Rapports', ic: 'bars', g: 'Contrôle' }, { id: 'tre', label: 'Journal de caisse', ic: 'wallet', g: 'Stock & caisse' },
    { id: 'arch', label: 'Archives', ic: 'archive', g: 'Documents' },
    { id: 'audit', label: 'Journal d’audit', ic: 'shield', g: 'Contrôle' },
    { id: 'soc', label: 'Ma Société', ic: 'building', g: 'Paramètres' }, { id: 'usr', label: 'Utilisateurs', ic: 'users', g: 'Paramètres' }, { id: 'bak', label: 'Sauvegardes', ic: 'db', g: 'Paramètres' }
  ];
  ['DE', 'BL', 'FA', 'AV', 'BR'].forEach((k) => (V[k] = () => V.docs(k)));

  app.shell = () => {
    const u = GC.S.user, soc = GC.db.soc, lg = soc.logoId && GC.db.assets[soc.logoId], dark = document.documentElement.getAttribute('data-theme') === 'dark';
    let nav = '', g = '';
    app.pages.filter((p) => D.can(p.id)).forEach((p) => { if (p.g !== g) { g = p.g; nav += '<h6>' + g + '</h6>'; } nav += '<a class="' + (GC.S.page === p.id ? 'on' : '') + '" data-act="nav" data-p="' + p.id + '" title="' + E(p.label) + '">' + ic(p.ic) + p.label + '</a>'; });
    document.getElementById('app').innerHTML = '<div class="app"><aside class="side" id="side"><div class="brand"><div class="lg">' + (lg ? '<img src="' + lg + '" alt="">' : E((soc.nom || 'G').charAt(0).toUpperCase())) + '</div><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + E(soc.nom) + '</span></div><nav class="nav">' + nav + '</nav>' +
      '<div class="me"><div class="av">' + E(u.nom.split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase()) + '</div><div style="flex:1;min-width:0"><div class="b" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + E(u.nom) + '</div><div class="mut" style="font-size:12px">' + E(D.roleLabel(u.role)) + '</div></div><button class="btn ic gh sm" title="Se déconnecter" data-act="logout">' + ic('out') + '</button></div></aside>' +
      '<div class="main"><header class="top"><button class="btn ic gh" data-act="menu" title="Menu">' + ic('menu') + '</button><div class="srch" data-act="palette">' + ic('search') + '<span>Rechercher une page ou une action…</span><span class="kbd">Ctrl K</span></div><div class="sp"></div>' + GC.i18n.picker() + '<button class="btn ic gh" data-act="theme" title="Changer de thème">' + ic(dark ? 'sun' : 'moon') + '</button></header><main id="view"></main></div></div>';
    app.applyMini && app.applyMini();
    app.render(true); U.applyWatermark();
  };
  app.render = (top) => {
    const v = document.getElementById('view'); if (!v) return; if (!D.can(GC.S.page)) GC.S.page = 'dash';
    const sc = v.scrollTop; try { v.innerHTML = (V[GC.S.page] || V.dash)(); } catch (x) { const c = GC.fail(x, 'page ' + GC.S.page); v.innerHTML = '<div class="wrap"><div class="card"><div class="cb"><b>Cette page n’a pas pu s’afficher.</b><p class="mut">Vos données sont intactes. Code incident : ' + c + '</p></div></div></div>'; } v.scrollTop = top ? 0 : sc;
    if (GC.S.page === 'soc') V.socPreview();
  };
  app.go = (p) => { GC.S.page = p; GC.S.f.afterGo && GC.S.f.afterGo(); document.getElementById('side') && document.getElementById('side').classList.remove('open'); app.shell(); };

  /* ----- Connexion ----- */
  let fails = 0, lockUntil = 0;
  app.login = () => {
    GC.S.user = null; GC.S.modals = []; U.paint(); document.getElementById('app').innerHTML = '';
    const first = !GC.db.users.length, soc = GC.db.soc, lg = soc.logoId && GC.db.assets[soc.logoId];
    const have = first && !GC.remote && GC.S.lmode === 'have';
    const tabs = first && !GC.remote ? '<div class="row ltabs" style="gap:6px;margin:0 0 14px"><button class="btn' + (have ? '' : ' pri') + '" style="flex:1;justify-content:center" data-act="lnew">Créer un compte</button><button class="btn' + (have ? ' pri' : '') + '" style="flex:1;justify-content:center" data-act="lhave">J’ai déjà un compte</button></div>' : '';
    const pcLink = window.AndroidBridge ? '<div class="row"><input class="inp" id="srv_tel" inputmode="url" placeholder="http://192.168.1.20:8080"><button class="btn" data-act="srvtel">Se connecter</button></div>'
      : (window.api && window.api.serverSet && !GC.remote ? '<div class="row"><input class="inp" id="srv_pc" inputmode="url" placeholder="http://192.168.1.20:8080"><button class="btn" data-act="srvpc">Se connecter</button></div>' : '');
    const haveBox = '<p class="mut" style="margin:0 0 12px">Votre compte existe déjà ailleurs ? Retrouvez-le de l’une de ces deux façons :</p>' +
      (pcLink ? '<div style="border:1px solid var(--line,#d9e0ea);border-radius:10px;padding:12px;margin-bottom:12px"><b>1. Le PC de la boutique est allumé (même Wi-Fi)</b><p class="mut" style="margin:4px 0 8px;font-size:14px">Tapez le lien affiché sur le PC (Sauvegardes → Partager avec mes téléphones).</p>' + pcLink + '</div>' : '') +
      '<div style="border:1px solid var(--line,#d9e0ea);border-radius:10px;padding:12px"><b>' + (pcLink ? '2. ' : '') + 'J’ai une sauvegarde</b><p class="mut" style="margin:4px 0 8px;font-size:14px">Fichier .gcbak de votre Google Drive, OneDrive, iCloud, Gmail ou clé USB, et son mot de passe de sauvegarde.</p>' +
      '<input type="file" id="l_file" accept=".gcbak,.json,.txt,application/octet-stream,application/json" style="margin-bottom:8px;max-width:100%">' + U.fld('l_bpw', 'Mot de passe de la sauvegarde', '', { type: 'password' }) + '<button class="btn pri" style="width:100%;justify-content:center" data-act="lrest">Récupérer mes données</button></div>';
    document.getElementById('login').innerHTML = '<div class="card lc"><div class="brand" style="padding:0"><div class="lg">' + (lg ? '<img src="' + lg + '">' : E((soc.nom || 'G').charAt(0).toUpperCase())) + '</div><span>' + E(soc.nom) + '</span></div><h2>' + (first ? 'Bienvenue' : 'Connexion') + '</h2><p class="mut" style="margin:0 0 16px">' + (first ? (have ? 'Retrouvez votre compte et vos données.' : 'Première utilisation : crée le compte du gérant.') : 'Entre tes identifiants pour accéder à la gestion.') + '</p><div class="er" id="er"></div><div style="position:absolute;top:12px;right:12px">' + GC.i18n.picker() + '</div>' + tabs +
      (first ? (have ? haveBox : U.fld('l_nom', 'Nom complet', '', { focus: 1 }) + U.fld('l_log', 'Identifiant', '') + U.fld('l_pw', 'Mot de passe (6 caractères minimum)', '', { type: 'password' }) + U.fld('l_pw2', 'Confirmer le mot de passe', '', { type: 'password' }) + '<button class="btn pri" style="width:100%;justify-content:center" data-act="setupsub">Créer le compte et entrer</button>')
        : U.fld('l_log', 'Identifiant', '', { focus: 1 }) + U.fld('l_pw', 'Mot de passe', '', { type: 'password' }) + '<button class="btn pri" style="width:100%;justify-content:center" data-act="loginsub">Se connecter</button>' + (GC.remote ? '' : '<p style="margin:12px 0 0;text-align:center"><a href="#" data-act="lforgot">Mot de passe oublié ?</a></p>') + '<p class="mut" style="font-size:13px;margin:8px 0 0;text-align:center">Pas encore de compte ? Le gérant le crée dans Paramètres → Utilisateurs.</p>') + '</div>';
    if (!first && GC.S.lmode === 'forgot' && !GC.remote) {
      document.querySelector('#login .lc').innerHTML = '<h2>Mot de passe oublié</h2><p class="mut" style="margin:0 0 14px">Gérant : utilisez le <b>code de secours</b> noté à la création de votre compte. Employé : demandez au gérant de changer votre mot de passe (Paramètres → Utilisateurs).</p><div class="er" id="er"></div>' +
        U.fld('r_log', 'Identifiant', '', { focus: 1 }) + U.fld('r_code', 'Code de secours (ex. K7QM-4XPA-93TD)', '', { attr: 'autocapitalize="characters" autocomplete="off"' }) + U.fld('r_pw', 'Nouveau mot de passe (6 caractères minimum)', '', { type: 'password' }) + U.fld('r_pw2', 'Confirmer le nouveau mot de passe', '', { type: 'password' }) +
        '<button class="btn pri" style="width:100%;justify-content:center" data-act="lreset">Changer mon mot de passe</button><p style="margin:12px 0 0;text-align:center"><a href="#" data-act="lback">Retour à la connexion</a></p>';
    }
    const f = document.querySelector('#login [data-focus]'); if (f) f.focus();
  };
  A.lforgot = () => { GC.S.lmode = 'forgot'; app.login(); };
  A.lback = () => { GC.S.lmode = ''; app.login(); };
  A.lreset = () => {
    if (Date.now() < lockUntil) return U.err('Trop de tentatives. Réessaie dans ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' s.');
    if (GC.raw('r_pw') !== GC.raw('r_pw2')) return U.err('Les deux mots de passe sont différents.');
    const e = D.useRecovery(GC.val('r_log'), GC.raw('r_code'), GC.raw('r_pw'));
    if (e) { if (/code de secours/.test(e)) { fails++; GC.audit.log('auth.echec', 'Session', GC.val('r_log'), { txt: 'Code de secours refusé' }); if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; } } return U.err(e); }
    GC.flush(); GC.S.lmode = ''; app.login(); U.toast('Mot de passe changé. Connectez-vous avec le nouveau.');
  };
  /* Affiche le code de secours une seule fois : le gérant doit le noter */
  const showRecovery = (code, again) => U.modal({ title: 'Votre code de secours', size: 'n', body: '<p style="margin:0 0 10px">' + (again ? 'Voici votre <b>nouveau</b> code de secours (l’ancien a été utilisé ou n’existait pas encore).' : 'Si vous oubliez votre mot de passe, ce code vous permettra d’en choisir un nouveau.') + '</p><p style="font-size:26px;font-weight:800;letter-spacing:2px;text-align:center;margin:10px 0;font-family:monospace">' + E(code) + '</p><p class="mut" style="margin:0">Notez-le <b>sur papier</b> et gardez-le en lieu sûr. Il ne sera plus jamais affiché. Ne le donnez à personne.</p>', foot: '<button class="btn pri" data-act="mclose" data-focus>J’ai noté mon code</button>' });
  app.recoveryCheck = () => {
    if (GC.remote || !GC.S.user || GC.S.user.role !== 'Gérant') return;
    const u = GC.db.users.find((x) => x.id === GC.S.user.id); if (!u || u.rh) return;
    const c = D.newRecovery(u.id); if (c) { GC.flush(); const again = !GC.S.justCreated; setTimeout(() => showRecovery(c, again), 300); }
    GC.S.justCreated = false;
  };
  A.newrecov = () => U.confirm('Créer un nouveau code de secours ? L’ancien ne marchera plus.', () => { const c = D.newRecovery(GC.S.user.id); GC.flush(); U.closeAll(); if (c) setTimeout(() => showRecovery(c, false), 200); }, { danger: false, ok: 'Créer' });
  A.lnew = () => { GC.S.lmode = 'new'; app.login(); };
  A.lhave = () => { GC.S.lmode = 'have'; app.login(); };
  A.srvpc = () => { let u = GC.val('srv_pc').trim(); if (u && !/^https?:\/\//.test(u)) u = 'http://' + u; if (!/^https?:\/\/[A-Za-z0-9.-]+(:\d+)?\/?$/.test(u)) return U.err('Lien invalide, par exemple : http://192.168.1.20:8080'); window.api.serverSet(u); };
  A.lrest = () => {
    const inp = document.getElementById('l_file'), file = inp && inp.files && inp.files[0];
    if (!file) return U.err('Choisissez d’abord le fichier de sauvegarde.');
    const rd = new FileReader();
    rd.onload = async () => {
      let txt = String(rd.result), enc = false;
      try { enc = !!JSON.parse(txt).salt; } catch (e) { return U.err('Ce fichier n’est pas une sauvegarde de Gestion Commerce.'); }
      if (enc) { try { txt = await GC.decrypt(txt, GC.raw('l_bpw')); } catch (e) { return U.err('Mot de passe de sauvegarde incorrect, ou fichier abîmé.'); } }
      let o; try { o = JSON.parse(txt); } catch (e) { return U.err('Fichier illisible.'); }
      if (!(o && o.soc && o.articles && o.docs && o.mouv && o.users && o.users.length)) return U.err('Ce fichier n’est pas une sauvegarde de Gestion Commerce.');
      GC.db = GC.normalize(o.v >= 3 ? o : GC.migrate(o)); GC.S.user = { nom: 'Restauration', role: 'Gérant' };
      GC.audit.log('systeme.restauration', 'Système', '', { txt: 'Données récupérées depuis une sauvegarde à l’ouverture de l’application' });
      GC.S.user = null; GC.S.lmode = 'new'; GC.flush(); app.login(); U.toast('Données récupérées : connectez-vous avec votre compte habituel.');
    };
    rd.onerror = () => U.err('Lecture du fichier impossible.');
    rd.readAsText(file);
  };
  const enter = (u) => { GC.S.user = { id: u.id, nom: u.nom, role: u.role }; GC.audit.log('auth.connexion', 'Session', u.login, { txt: 'Connexion de ' + u.nom }); fails = 0; document.getElementById('login').innerHTML = ''; GC.S.page = 'dash'; U.applyTheme(); app.shell(); app.recoveryCheck(); };
  A.setupsub = () => {
    const n = GC.val('l_nom'), l = GC.val('l_log').toLowerCase(), p = GC.raw('l_pw');
    if (!n || !l) return U.err('Saisis ton nom et un identifiant.'); if (p.length < 6) return U.err('Mot de passe trop court (6 caractères minimum).'); if (p !== GC.raw('l_pw2')) return U.err('Les deux mots de passe sont différents.');
    const u = { id: GC.uid(), nom: n, login: l, role: 'Gérant' }; u.h = D.hashPw(u.id, p); GC.db.users.push(u); GC.S.user = { id: u.id, nom: n, role: 'Gérant' };
    GC.audit.log('user.creer', 'Utilisateur', l, { txt: 'Compte gérant créé : ' + n }); GC.S.justCreated = true; enter(u);
  };
  A.loginsub = () => {
    if (Date.now() < lockUntil) return U.err('Trop de tentatives. Réessaie dans ' + Math.ceil((lockUntil - Date.now()) / 1000) + ' s.');
    const l = GC.val('l_log').toLowerCase(), p = GC.raw('l_pw'), u = GC.db.users.find((x) => x.login === l);
    if (!u || !D.checkPw(u, p)) { fails++; GC.audit.log('auth.echec', 'Session', l, { txt: 'Échec de connexion (identifiant : ' + l + ')' }); if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; } return U.err('Identifiant ou mot de passe incorrect.'); }
    enter(u);
  };
  app.logout = () => { if (GC.S.user) GC.audit.log('auth.deconnexion', 'Session', '', { txt: 'Déconnexion de ' + GC.S.user.nom }); GC.flush(); app.login(); };
  A.logout = () => app.logout();

  /* ----- Actions globales ----- */
  A.nav = (el) => app.go(el.dataset.p);
  A.theme = () => U.toggleTheme(); A.setlang = (t) => GC.i18n.set(t.value); A.palette = () => U.palette();
  /* Bouton « trois barres » : sur grand écran, réduit / déplie le menu (icônes seules) ; sur petit écran, ouvre / ferme le menu */
  const large = () => window.matchMedia('(min-width:1001px)').matches;
  app.applyMini = () => { const el = document.querySelector('.app'); if (!el) return; let m = false; try { m = localStorage.getItem('gc_mini') === '1'; } catch (e) {} el.classList.toggle('mini', m && large()); };
  A.menu = () => {
    const s = document.getElementById('side'); if (!s) return;
    if (large()) { let m = false; try { m = localStorage.getItem('gc_mini') === '1'; localStorage.setItem('gc_mini', m ? '0' : '1'); } catch (e) {} document.querySelector('.app').classList.toggle('mini', !m); return; }
    s.classList.toggle('open');
  };
  document.addEventListener('click', (e) => { const s = document.getElementById('side'); if (s && s.classList.contains('open') && !s.contains(e.target) && !e.target.closest('[data-act=menu]')) s.classList.remove('open'); }, true);
  window.addEventListener('resize', () => app.applyMini && app.applyMini());
  A.mclose = () => U.close();
  A.yes = () => { const f = A._yes; U.close(); if (f) f(); };
  A.ovclose = (el) => { const top = GC.S.modals[GC.S.modals.length - 1]; if (+el.dataset.i === GC.S.modals.length - 1 && top && top.cls !== 'doc') U.close(); };
  A.palrun = (el) => { const it = U._pal.vis[+el.dataset.i]; U.close(); if (it) it.run(); };
  A.tsort = (el) => { const id = el.dataset.t, c = +el.dataset.c, st = GC.S.tb[id]; if (st.s === c) st.d = -st.d; else { st.s = c; st.d = 1; } document.getElementById('tb-' + id).innerHTML = U.tbody(id); };
  A.tpage = (el) => { const id = el.dataset.t, st = GC.S.tb[id]; st.p = Math.max(0, st.p + +el.dataset.d); document.getElementById('tb-' + id).innerHTML = U.tbody(id); };

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    if (t.classList.contains('ov') && e.target !== t) return;
    const fn = A[t.dataset.act]; if (fn) { try { fn(t, e); } catch (x) { const c = GC.fail(x, 'clic ' + t.dataset.act); U.toast('Une erreur est survenue. Vos données sont intactes. (code ' + c + ')', true); } }
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.tq) { const st = GC.S.tb[t.dataset.tq]; st.q = t.value; st.p = 0; document.getElementById('tb-' + t.dataset.tq).innerHTML = U.tbody(t.dataset.tq); }
    else if (t.id === 'pq') { U._pal.q = t.value; U._pal.i = 0; U.palList(); }
    else if (t.closest && t.closest('[data-soc]')) V.socPreview();
  });
  document.addEventListener('change', (e) => { const t = e.target; if (t.dataset.d) A.dch(t); else if (t.dataset.chg && A[t.dataset.chg]) A[t.dataset.chg](t); });
  const NEW = { DE: ['newdoc', 'DE'], BL: ['newdoc', 'BL'], FA: ['newdoc', 'FA'], BR: ['newdoc', 'BR'], art: ['newart'], cli: ['newtie', 'cli'], fou: ['newtie', 'fou'], mv: ['newmv'], tre: ['newtre'], usr: ['newusr'] };
  document.addEventListener('keydown', (e) => {
    if (document.getElementById('login').innerHTML) { if (e.key === 'Enter') { const b = document.querySelector('#login button[data-act]'); if (b) b.click(); } return; }
    if (!GC.S.user) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); U.palette(); return; }
    const pq = document.getElementById('pq');
    if (pq && U._pal) { const p = U._pal;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); p.i = (p.i + (e.key === 'ArrowDown' ? 1 : -1) + Math.max(1, p.vis.length)) % Math.max(1, p.vis.length); U.palList(); return; }
      if (e.key === 'Enter') { e.preventDefault(); const it = p.vis[p.i]; U.close(); if (it) it.run(); return; } }
    if (e.key === 'Escape' && GC.S.modals.length) { U.close(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n' && !GC.S.modals.length) { e.preventDefault(); const n = NEW[GC.S.page]; if (n && D.canWrite(n[1] || GC.S.page)) A[n[0]]({ dataset: { k: n[1] } }); }
  });

  /* ----- Démarrage ----- */
  window.addEventListener('error', (e) => { GC.fail(e.error || e.message, 'global'); }); window.addEventListener('unhandledrejection', (e) => { GC.fail(e.reason, 'promesse'); });
  GC.start = async () => { await GC.init(); try { D.migrateSeals(); } catch (x) { GC.fail(x, 'migration'); } U.applyTheme(); app.login(); GC.i18n.apply(); };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (GC.db && GC.db.prefs.theme === 'auto') U.applyTheme(); });
  window.addEventListener('DOMContentLoaded', GC.start);
})();
