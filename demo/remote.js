/* ===== remote.js : mode « en ligne » (PC + téléphones partagent les mêmes données) =====
   Actif seulement quand l'application est servie par le serveur Gestion Commerce (http/https).
   Toutes les opérations sont exécutées par le serveur (une seule source de vérité) ;
   l'écran reçoit en retour les données mises à jour. */
(function () {
  'use strict';
  const GC = window.GC;
  GC.remote = false; // démo en ligne : l'application fonctionne seule, dans le navigateur // l'application Android est autonome
  if (!GC.remote) return;
  const D = GC.dom, U = GC.ui, A = GC.act, app = GC.app, E = GC.esc;
  let token = ''; try { token = localStorage.getItem('gc_tok') || ''; } catch (e) { /* ignoré */ }
  const setTok = (t) => { token = t || ''; try { if (t) localStorage.setItem('gc_tok', t); else localStorage.removeItem('gc_tok'); } catch (e) { /* ignoré */ } };
  let ver = 0, setupNeeded = false;
  const NET = 'Connexion au serveur impossible : vérifiez internet. Rien n’a été enregistré.';

  /* requête HTTP (synchrone pour les opérations : l'écran attend la réponse du serveur) */
  const http = (method, url, body, sync) => {
    const run = (resolve) => {
      const x = new XMLHttpRequest(); x.open(method, url, !sync); x.setRequestHeader('Content-Type', 'application/json'); if (token) x.setRequestHeader('Authorization', 'Bearer ' + token);
      const done = () => { let j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* ignoré */ } resolve({ status: x.status, j }); };
      if (!sync) { x.onload = done; x.onerror = () => resolve({ status: 0, j: null }); }
      try { x.send(body ? JSON.stringify(body) : null); } catch (e) { return resolve({ status: 0, j: null }); }
      if (sync) done();
    };
    if (sync) { let out; run((r) => (out = r)); return out; }
    return new Promise(run);
  };
  /* undefined n'existe pas en JSON : on le marque pour que le serveur reçoive exactement les mêmes arguments */
  const enc = (a) => a.map((x) => (x === undefined ? { __u: 1 } : x));
  const apply = (set) => { if (!set) return; Object.keys(set).forEach((k) => (GC.db[k] = set[k])); };
  const expired = () => { setTok(''); GC.S.user = null; U.toast('Session expirée : reconnectez-vous.', true); app.login(); };

  /* Les opérations métier passent par le serveur */
  const OPS = ['saveDoc', 'delDraft', 'cancel', 'pay', 'saveTre', 'delTre', 'quickSale', 'cloturer', 'mvManual', 'saveArt', 'delArt', 'saveTie', 'delTie', 'saveSoc', 'saveUser', 'delUser', 'changeOwnPw', 'avoir', 'refund', 'inventory', 'importArts', 'saveShop', 'setUserShop', 'transfer'];
  OPS.forEach((fn) => {
    D[fn] = function () {
      const args = [].slice.call(arguments), r = http('POST', 'api/op', { fn, args: enc(args), shop: GC.S.shopSel || 'all' }, true);
      if (r.status === 401) { expired(); return fn === 'quickSale' ? { err: 'Session expirée.' } : 'Session expirée.'; }
      if (r.status !== 200 || !r.j) return fn === 'quickSale' ? { err: NET } : NET;
      apply(r.j.set); ver = r.j.ver || ver;
      (r.j.args || []).forEach((a, i) => { const o = args[i]; if (a && o && typeof a === 'object' && typeof o === 'object' && !Array.isArray(o)) { Object.keys(o).forEach((k) => { if (!(k in a)) delete o[k]; }); Object.assign(o, a); } });
      return r.j.r === undefined ? null : r.j.r;
    };
  });
  /* Traces d'impression / d'envoi : envoyées au serveur (le journal est tenu par le serveur) */
  GC.audit.log = function (act, obj, ref, o) { if (!GC.S.user) return; http('POST', 'api/audit', { act, obj, ref, txt: o && o.txt }).then((r) => { if (r.j && r.j.set) apply(r.j.set); }); };
  D.migrateSeals = () => 0;
  GC.save = () => {}; GC.flush = () => {};

  /* Démarrage : état du serveur, session mémorisée */
  GC.init = async () => {
    GC.db = GC.normalize(GC.defaults());
    const s = await http('GET', 'api/status');
    if (!s.j) { GC.S.offline = true; return; }
    setupNeeded = !!s.j.setup; if (s.j.soc) GC.db.soc = Object.assign(GC.db.soc, s.j.soc);
    if (!setupNeeded) GC.db.users = [{ id: '_', login: '', nom: '', role: 'Gérant' }]; // affiche le formulaire de connexion
    if (token) { const st = await http('GET', 'api/state'); if (st.status === 200 && st.j) { GC._resume = st.j; } else setTok(''); }
  };
  const enter = (j) => {
    GC.db = GC.normalize(j.db); ver = j.ver; GC.S.user = j.user; GC.S.modals = [];
    document.getElementById('login').innerHTML = ''; GC.S.page = 'dash'; U.applyTheme(); app.shell(); GC.i18n.apply();
  };
  const login0 = app.login;
  app.login = () => {
    if (GC._resume) { const j = GC._resume; GC._resume = null; return enter(j); }
    login0();
    if (GC.S.offline) { const er = document.getElementById('er'); if (er) { er.style.display = 'block'; er.textContent = NET; } }
  };
  A.loginsub = () => {
    const r = http('POST', 'api/login', { login: GC.val('l_log').toLowerCase(), pw: GC.raw('l_pw') }, true);
    if (r.status !== 200 || !r.j || !r.j.token) return U.err((r.j && r.j.err) || NET);
    setTok(r.j.token); enter(r.j);
  };
  A.setupsub = () => {
    const n = GC.val('l_nom'), l = GC.val('l_log').toLowerCase(), p = GC.raw('l_pw');
    if (!n || !l) return U.err('Saisis ton nom et un identifiant.'); if (p.length < 6) return U.err('Mot de passe trop court (6 caractères minimum).'); if (p !== GC.raw('l_pw2')) return U.err('Les deux mots de passe sont différents.');
    const r = http('POST', 'api/setup', { nom: n, login: l, pw: p }, true);
    if (r.status !== 200 || !r.j || !r.j.token) return U.err((r.j && r.j.err) || NET);
    setTok(r.j.token); enter(r.j);
  };
  app.logout = () => { http('POST', 'api/logout', {}); setTok(''); GC.db.users = [{ id: '_', login: '', nom: '', role: 'Gérant' }]; login0(); };
  A.logout = () => app.logout();
  /* La restauration et l'export de la base se font sur le serveur */
  A.bkrest = () => U.info('En mode en ligne, la restauration se fait sur le serveur (voir le guide de déploiement).');
  A.bkjson = async () => { const r = await fetch('api/export', { headers: { Authorization: 'Bearer ' + token } }); if (!r.ok) return U.toast('Export réservé à l’administrateur.', true); const a = document.createElement('a'); a.href = URL.createObjectURL(await r.blob()); a.download = 'gestion-commerce-' + GC.today() + '.json'; a.click(); };

  /* Synchronisation : toutes les 8 s, on récupère les changements faits sur les autres appareils */
  const busy = () => GC.S.modals.length || (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  setInterval(async () => {
    if (!GC.S.user || document.hidden) return;
    const v = await http('GET', 'api/ver'); if (v.status === 401) return expired(); if (!v.j || v.j.ver <= ver) return;
    const st = await http('GET', 'api/state'); if (!st.j) return; GC.db = GC.normalize(st.j.db); ver = st.j.ver;
    if (!busy()) GC.app.render(); else GC.S.pendingRender = true;
  }, 8000);
  document.addEventListener('focusout', () => { if (GC.S.pendingRender && !busy()) { GC.S.pendingRender = false; setTimeout(() => GC.app.render(), 50); } });
  /* indicateur de connexion dans la barre du haut */
  window.addEventListener('offline', () => U.toast('Pas de connexion internet : les opérations seront refusées jusqu’au retour du réseau.', true));
  window.addEventListener('online', () => U.toast('Connexion rétablie.'));
})();
