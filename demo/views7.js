/* ===== views7.js : confidentialité du tableau de bord =====
   Les montants sont masqués à l'ouverture ; on les affiche d'un clic (l'œil), pour une minute,
   puis ils se masquent tout seuls. Le gérant peut choisir de ne jamais masquer sur cet appareil. */
(function () {
  'use strict';
  const GC = window.GC, U = GC.ui, A = GC.act, V = GC.views, ic = U.ic;
  const KEY = 'gc_nomask', DUREE = 60000;
  let until = 0, timer = 0;
  const never = () => { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } };
  const masked = () => !never() && Date.now() > until;
  const BULLETS = '••••••';
  const base = V.dash;
  V.dash = () => {
    if (!masked()) {
      const h = base();
      const btn = never() ? '<button class="btn sm" data-act="dmaskon">' + ic('eye') + 'Masquer à l’ouverture</button>' : '<button class="btn sm" data-act="dhide">' + ic('eye') + 'Masquer les montants</button><span class="mut" style="font-size:13px">Masqués à nouveau dans une minute</span>';
      return h.replace('<div class="kpis">', '<div class="row" style="gap:10px;align-items:center;margin:0 0 10px">' + btn + '</div><div class="kpis">');
    }
    // montants remplacés pendant le dessin de la page : rien de chiffré n'arrive à l'écran
    const f = GC.fmt; GC.fmt = () => BULLETS + ' ' + GC.db.soc.dev;
    let h; try { h = base(); } finally { GC.fmt = f; }
    const dev = String(GC.db.soc.dev || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (dev) h = h.replace(new RegExp('\\d[\\d\\s\\u00a0\\u202f.,]*\\s?' + dev, 'g'), BULLETS + ' ' + GC.db.soc.dev);   // montants écrits dans l'activité récente
    h = h.replace(/(<div class="dl (?:up|dn)">)[^<]*(<\/div>)/, '$1' + BULLETS + '$2');                               // évolution en %
    h = h.replace('<svg class="chart"', '<svg class="chart" style="filter:blur(7px);pointer-events:none" aria-hidden="true"');   // graphique flouté (les hauteurs révèleraient l'évolution)
    return h.replace('<div class="kpis">', '<div class="row" style="gap:10px;align-items:center;margin:0 0 10px"><button class="btn pri sm" data-act="dshow">' + ic('eye') + 'Afficher les montants</button>' +
      (GC.dom.isG() ? '<a href="#" data-act="dmaskoff" class="mut" style="font-size:13px">Ne jamais masquer sur cet appareil</a>' : '') + '</div><div class="kpis">');
  };
  const redraw = () => { if (GC.S.user && GC.S.page === 'dash') GC.app.render(); };
  A.dshow = () => { until = Date.now() + DUREE; clearTimeout(timer); timer = setTimeout(redraw, DUREE + 50); redraw(); };
  A.dhide = () => { until = 0; clearTimeout(timer); redraw(); };
  A.dmaskoff = () => U.confirm('Ne plus masquer les montants du tableau de bord sur cet appareil ? Toute personne qui voit l’écran verra les chiffres.', () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* ignoré */ } U.closeAll(); redraw(); }, { danger: false, ok: 'Ne plus masquer' });
  A.dmaskon = () => { try { localStorage.removeItem(KEY); } catch (e) { /* ignoré */ } until = 0; redraw(); };
  // nouvelle connexion ou retour sur le tableau de bord : tout est masqué de nouveau
  const hook = () => { if (!GC.app || !GC.app.login || GC.app.login._mask) return; const lg = GC.app.login; GC.app.login = function () { until = 0; clearTimeout(timer); return lg.apply(this, arguments); }; GC.app.login._mask = 1; };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else setTimeout(hook, 0);
})();

/* ===== Filigrane élégant, Ma Société en sections, page « Mon profil » ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, A = GC.act, V = GC.views, E = GC.esc, ic = U.ic;

  /* Filigrane : motif discret façon papier de sécurité (nom en capitales espacées, sur deux rangées décalées) */
  U.applyWatermark = () => {
    const s = GC.db && GC.db.soc, b = document.body; if (!s || s.wmui === false) { b.classList.remove('wm-on'); return; }
    const lg = s.logoId && GC.db.assets[s.logoId], nom = E(String(s.nom || '').toUpperCase());
    const t = (x, y) => '<g transform="rotate(-18 ' + x + ' ' + y + ')"><text x="' + x + '" y="' + y + '" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="15" font-weight="600" letter-spacing="5" fill="#6f7fa6" fill-opacity=".09">' + nom + '</text><line x1="' + (x - 40) + '" x2="' + (x + 40) + '" y1="' + (y + 12) + '" y2="' + (y + 12) + '" stroke="#e8933a" stroke-opacity=".12" stroke-width="1.5"/></g>';
    const svg = s.wm === 'logo' && lg
      ? '<svg xmlns="http://www.w3.org/2000/svg" width="440" height="300"><image href="' + lg + '" x="150" y="70" width="140" height="90" opacity=".06" transform="rotate(-18 220 115)" preserveAspectRatio="xMidYMid meet"/><text x="220" y="200" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="12" font-weight="600" letter-spacing="5" fill="#6f7fa6" fill-opacity=".08" transform="rotate(-18 220 200)">' + nom + '</text></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" width="520" height="300">' + t(130, 90) + t(390, 240) + '</svg>';
    b.style.setProperty('--wm', 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")'); b.classList.add('wm-on');
  };

  /* Ma Société : mêmes champs, rangés en sections claires */
  const vs = V.soc;
  V.soc = () => {
    const sec = (t, sub) => '<div class="sec"><b>' + t + '</b>' + (sub ? '<span class="mut">' + sub + '</span>' : '') + '</div>';
    return vs()
      .replace('<div class="row" style="gap:16px;margin-bottom:14px">', sec('Identité', 'Logo et nom qui apparaissent sur vos documents') + '<div class="row" style="gap:16px;margin-bottom:14px">')
      .replace('<div class="g2"><label class="fld"><span>Gérant', sec('Coordonnées', 'Comment vos clients vous joignent') + '<div class="g2"><label class="fld"><span>Gérant')
      .replace('<div class="g2"><label class="fld"><span>Devise par défaut', sec('Facturation', 'Monnaie, TVA, numérotation et mentions') + '<div class="g2"><label class="fld"><span>Devise par défaut')
      .replace('<div class="g2" style="margin-top:12px"><label class="fld"><span>Remise maximale', sec('Ventes et affichage', 'Remises des commerciaux et filigrane') + '<div class="g2" style="margin-top:12px"><label class="fld"><span>Remise maximale');
  };

  /* Mon profil : accessible à tous les utilisateurs */
  ['Vendeur', 'Magasinier', 'Comptable'].forEach((r) => { if (D.ROLES[r] && !D.ROLES[r].includes('prof')) D.ROLES[r].push('prof'); });
  const initials = (n) => E(String(n || '?').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase());
  V.prof = () => {
    const me = GC.S.user, u = GC.db.users.find((x) => x.id === me.id) || me, dark = document.documentElement.getAttribute('data-theme') === 'dark';
    let never = false; try { never = localStorage.getItem('gc_nomask') === '1'; } catch (e) { /* ignoré */ }
    const cnx = (GC.db.audit || []).filter((e) => e.act === 'auth.connexion' && e.ref === u.login).slice(-5).reverse();
    const card = (t, body) => '<div class="card"><h3>' + t + '</h3><div class="cb">' + body + '</div></div>';
    return '<div class="wrap">' + U.head('Mon profil', 'Vos informations, votre sécurité et vos préférences.') +
      '<div class="card prof-hero"><div class="cb"><div class="av xl">' + initials(u.nom) + '</div><div><h2>' + E(u.nom) + '</h2><p>' + E(D.roleLabel(u.role)) + ' · identifiant <b>' + E(u.login || '') + '</b></p><p class="mut">' + E(GC.db.soc.nom || '') + '</p></div></div></div>' +
      '<div class="cols">' +
        card('Changer mon mot de passe', '<div class="er" id="er"></div>' + U.fld('p_old', 'Mot de passe actuel', '', { type: 'password' }) + '<div class="g2">' + U.fld('p_new', 'Nouveau mot de passe (6 caractères minimum)', '', { type: 'password' }) + U.fld('p_new2', 'Confirmer le nouveau mot de passe', '', { type: 'password' }) + '</div><button class="btn pri" data-act="profpw">' + ic('check') + 'Changer mon mot de passe</button>') +
        card('Préférences', '<div class="pref"><span>Langue</span>' + GC.i18n.picker() + '</div><div class="pref"><span>Apparence</span><div class="seg"><button class="' + (dark ? '' : 'on') + '" data-act="proftheme" data-v="light">Clair</button><button class="' + (dark ? 'on' : '') + '" data-act="proftheme" data-v="dark">Sombre</button></div></div>' +
          (D.isG() ? '<div class="pref"><span>Montants du tableau de bord</span><div class="seg"><button class="' + (never ? '' : 'on') + '" data-act="profmask" data-v="1">Masqués à l’ouverture</button><button class="' + (never ? 'on' : '') + '" data-act="profmask" data-v="0">Toujours visibles</button></div></div>' : '')) +
      '</div><div class="cols" style="margin-top:16px">' +
        card('Sécurité', (u.role === 'Gérant' && !GC.remote ? '<p class="mut" style="margin:0 0 10px">Le <b>code de secours</b> vous permet de remplacer un mot de passe oublié depuis l’écran de connexion.</p><button class="btn" data-act="newrecov">' + ic('shield') + 'Nouveau code de secours</button>' : '<p class="mut" style="margin:0">Mot de passe oublié ? Le gérant peut le remplacer dans Paramètres → Utilisateurs.</p>')) +
        card('Mes dernières connexions', cnx.length ? cnx.map((e) => '<div class="li"><span>' + GC.dt(e.d) + '</span><span class="mut">' + E(e.u || '') + '</span></div>').join('') : '<p class="mut" style="margin:0">Aucune connexion enregistrée.</p>') +
      '</div></div>';
  };
  A.profpw = () => {
    if (GC.raw('p_new') !== GC.raw('p_new2')) return U.err('Les deux mots de passe sont différents.');
    const e = D.changeOwnPw(GC.raw('p_old'), GC.raw('p_new')); if (e) return U.err(e);
    GC.flush(); GC.app.render(); U.toast('Mot de passe changé.');
  };
  A.proftheme = (el) => { const cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; if (cur !== el.dataset.v) U.toggleTheme(); };
  A.profmask = (el) => { try { if (el.dataset.v === '0') localStorage.setItem('gc_nomask', '1'); else localStorage.removeItem('gc_nomask'); } catch (e) { /* ignoré */ } GC.app.render(); U.toast('Préférence enregistrée sur cet appareil.'); };

  /* entrée « Mon profil » : dans le menu (Paramètres) et en cliquant sur son nom en bas à gauche */
  const hook = () => {
    if (!GC.app || !GC.app.pages || GC.app._prof) return; GC.app._prof = 1;
    GC.app.pages.push({ id: 'prof', label: 'Mon profil', ic: 'users', g: 'Paramètres' });
    const sh = GC.app.shell;
    GC.app.shell = function () {
      const r = sh.apply(this, arguments);
      const me = document.querySelector('.me'); if (me && !me.dataset.prof) { me.dataset.prof = 1; [me.querySelector('.av'), me.children[1]].forEach((x) => { if (x) { x.setAttribute('data-act', 'nav'); x.setAttribute('data-p', 'prof'); x.style.cursor = 'pointer'; x.title = 'Mon profil'; } }); }
      return r;
    };
    Object.keys(GC.app.shell).length || ['_cloud', '_upd'].forEach((k) => { if (sh[k]) GC.app.shell[k] = sh[k]; });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(hook, 0)); else setTimeout(hook, 0);
})();
