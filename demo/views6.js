/* ===== views6.js : envoi d'un document par WhatsApp ou e-mail ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, A = GC.act;
  const TITRE = { FA: 'votre facture', DE: 'votre devis', BL: 'votre bon de livraison', AV: 'votre avoir', BR: 'le bon de réception' };
  /* Informations d'envoi d'un document : téléphone, e-mail, phrase du message */
  GC.shareMeta = (d, what) => {
    const t = D.tiersOf(d) || {};
    return { tel: t.tel || '', email: t.email || '', nom: t.nom || '', what: what || ((TITRE[d.type] || 'votre document') + ' N° ' + d.num + ' d’un montant de ' + GC.fmt(D.ttc(d))) };
  };
  /* Numéro WhatsApp : chiffres seulement ; un numéro guinéen à 9 chiffres reçoit l'indicatif 224 */
  GC.waNum = (tel) => { let n = String(tel || '').replace(/\D/g, ''); if (n.startsWith('00')) n = n.slice(2); if (/^6\d{8}$/.test(n)) n = '224' + n; return n.length >= 8 ? n : ''; };
  const message = (m) => { const soc = GC.db.soc; return 'Bonjour' + (m.nom ? ' ' + m.nom : '') + ',\n\nVeuillez trouver ci-joint ' + (m.what || 'votre document') + '.\n\nCordialement,\n' + (soc.nom || '') + (soc.tel ? '\nTél : ' + soc.tel : ''); };
  const send = async (kind) => {
    const p = GC.S.pv; if (!p) return; const m = p.meta || {}, txt = message(m);
    const link = kind === 'wa' ? 'https://wa.me/' + GC.waNum(m.tel) + '?text=' + encodeURIComponent(txt)
      : 'mailto:' + encodeURIComponent(m.email || '') + '?subject=' + encodeURIComponent((m.what || 'Document').replace(/^votre /, '').replace(/^./, (c) => c.toUpperCase()) + ' — ' + (GC.db.soc.nom || '')) + '&body=' + encodeURIComponent(txt);
    if (!window.api || !window.api.share) return U.info('Disponible dans l’application installée : le PDF est créé, son dossier s’ouvre, puis ' + (kind === 'wa' ? 'WhatsApp' : 'la messagerie') + ' s’ouvre avec le message prêt.');
    if (p.log) p.log(true);
    document.getElementById('print-root').innerHTML = p.html;
    const f = await window.api.share(p.name, kind, link);
    if (!f) return U.toast('Le PDF n’a pas pu être créé. Réessaie ou utilise « Enregistrer en PDF ».', true);
    GC.audit.log('document.envoyer', 'Envoi', p.name, { txt: 'Document préparé pour envoi par ' + (kind === 'wa' ? 'WhatsApp' : 'e-mail') + (m.nom ? ' à ' + m.nom : '') });
    U.toast(window.AndroidBridge ? 'Choisissez « Enregistrer au format PDF », puis joignez ce fichier dans ' + (kind === 'wa' ? 'WhatsApp.' : 'le message.') : kind === 'wa' ? 'PDF prêt : glisse le fichier dans la conversation WhatsApp.' : 'PDF prêt : joins le fichier au message.');
    if (kind === 'wa' && !GC.waNum(m.tel)) U.toast('Ce client n’a pas de numéro : choisis le contact dans WhatsApp.', false);
    if (kind === 'mail' && !m.email) U.toast('Ce client n’a pas d’e-mail : saisis l’adresse dans le message.', false);
  };
  A.pvwa = () => send('wa');
  A.pvmail = () => send('mail');
  GC.audit.LAB['document.envoyer'] = 'Document envoyé';

  /* ---------- Mode en ligne : carte dans « Sauvegardes » ---------- */
  const vb = GC.views.bak;
  GC.views.bak = () => {
    const E = GC.esc, on = GC.remote;
    const sh = GC.S.share;
    const shareCard = (window.api && window.api.shareSet) ? '<div class="card"><div class="cb"><b>Partager avec mes téléphones (même Wi-Fi)</b>' +
      (sh && sh.on ? '<p class="mut" style="margin:4px 0 8px">Partage <b>actif</b>. Sur chaque téléphone : Gestion Commerce → <b>Se connecter au PC</b>, puis tapez ce lien :</p>' + (sh.links.length ? sh.links.map((l) => '<p style="margin:0 0 6px;font-size:18px;font-weight:700">' + E(l) + '</p>').join('') : '<p class="mut">Ce PC n’est connecté à aucun Wi-Fi.</p>') + '<p class="mut" style="font-size:13px;margin:6px 0 12px">Gardez ce PC allumé avec Gestion Commerce ouvert. Mêmes comptes, mêmes ventes, même stock sur le PC et les téléphones.</p><button class="btn" data-act="shareoff">Arrêter le partage</button>'
        : '<p class="mut" style="margin:4px 0 12px">Les téléphones de la boutique (même Wi-Fi) travaillent sur <b>les mêmes données</b> que ce PC : ventes, stock, clients. Le PC doit rester allumé.</p><button class="btn pri" data-act="shareon">Activer le partage</button>') + '</div></div>' : '';
    const card = '<div class="card"><div class="cb"><b>Mode en ligne (PC + téléphones)</b><p class="mut" style="margin:4px 0 12px">' +
      (on ? 'Connecté au serveur : <b>' + E(location.origin) + '</b>. Les données sont partagées avec les téléphones et les autres PC.' : 'Les données sont sur ce PC uniquement. Pour les partager avec vos téléphones, indiquez l’adresse de votre serveur.') + '</p>' +
      (window.api && window.api.serverSet ? (on ? '<button class="btn" data-act="srvoff">Revenir au mode local</button>' : '<div class="row"><input class="inp" id="srv_url" placeholder="https://mon-commerce.exemple.com"><button class="btn pri" data-act="srvon">Se connecter</button></div>') : (on ? '' : '<span class="mut">Disponible dans l’application installée.</span>')) + '</div></div>';
    if (window.AndroidBridge) {   // téléphone autonome : proposer de se connecter au PC de la boutique
      const tel = '<div class="card"><div class="cb"><b>Se connecter au PC de la boutique</b><p class="mut" style="margin:4px 0 12px">Pour voir et saisir les <b>mêmes ventes, stocks et clients</b> que sur le PC. Sur le PC : Sauvegardes → « Partager avec mes téléphones » affiche l’adresse à taper ici. Le téléphone doit être sur le <b>même Wi-Fi</b>.</p><div class="row"><input class="inp" id="srv_tel" inputmode="url" placeholder="http://192.168.1.20:8080"><button class="btn pri" data-act="srvtel">Se connecter</button></div><p class="mut" style="font-size:13px;margin:8px 0 0">Les données propres à ce téléphone restent dedans ; vous pourrez y revenir à tout moment.</p></div></div>';
      return vb().replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + tel);
    }
    if (window.AndroidLink) {   // téléphone connecté au PC
      const lk = '<div class="card"><div class="cb"><b>Connecté au PC de la boutique</b><p class="mut" style="margin:4px 0 12px">Ce téléphone travaille sur les données du PC (<b>' + E(location.host) + '</b>).</p><button class="btn" data-act="srvtelback">Revenir au mode téléphone</button></div></div>';
      return vb().replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + lk);
    }
    return vb().replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + shareCard + (sh && sh.on ? '' : card));
  };
  GC.S.share = null;
  if (window.api && window.api.shareGet) window.api.shareGet().then((s) => { GC.S.share = s; if (GC.S.page === 'bak' && GC.S.user) GC.app.render(); }).catch(() => {});
  A.shareon = () => U.confirm('Le PC va redémarrer l’application en mode partage. Si Windows demande l’autorisation réseau pour Gestion Commerce, cochez « Réseaux privés » puis Autoriser. Continuer ?', () => { GC.flush(); window.api.shareSet(true); }, { danger: false, ok: 'Activer' });
  A.shareoff = () => U.confirm('Arrêter le partage ? Les téléphones ne verront plus les données de ce PC. L’application va redémarrer.', () => window.api.shareSet(false), { danger: false });
  A.srvon = () => { const u = GC.val('srv_url'); if (!/^https?:\/\/\S+$/.test(u)) return U.toast('Adresse invalide : elle doit commencer par https://', true); U.confirm('L’application va redémarrer et se connecter à ' + u + '. Les données de ce PC restent dans le fichier local (non envoyées). Continuer ?', () => window.api.serverSet(u)); };
  A.srvtel = () => {
    let u = GC.val('srv_tel').trim(); if (u && !/^https?:\/\//.test(u)) u = 'http://' + u;
    if (!/^https?:\/\/[A-Za-z0-9.-]+(:\d+)?\/?$/.test(u)) return U.toast('Adresse invalide, par exemple : http://192.168.1.20:8080', true);
    if (!GC.S.user) { if (!window.AndroidBridge.setServer(u)) U.toast('Adresse refusée.', true); return; }   // écran d'accueil : connexion directe
    U.confirm('Le téléphone va se connecter au PC (' + u + '). Les données de ce téléphone restent dedans. Continuer ?', () => { if (!window.AndroidBridge.setServer(u)) U.toast('Adresse refusée.', true); }, { danger: false, ok: 'Se connecter' });
  };
  A.srvtelback = () => U.confirm('Revenir au mode téléphone (données propres à ce téléphone) ?', () => window.AndroidLink.deconnecter(), { danger: false });
  if (window.AndroidLink) { window.print = function () { window.AndroidLink.imprimer(document.title || 'Document', ''); }; document.documentElement.classList.add('android-link'); }
  A.srvoff = () => U.confirm('Revenir au mode local ? L’application va redémarrer sur les données de ce PC.', () => window.api.serverSet(''));

  /* ---------- Repartir de zéro (après une période d'essai) ---------- */
  const vb2 = GC.views.bak;
  GC.views.bak = () => {
    const h = vb2(); if (GC.remote || !D.isG()) return h;
    const card = '<div class="card" style="border-color:hsl(var(--dan)/.5)"><div class="cb"><b>Repartir de zéro</b><p class="mut" style="margin:4px 0 12px">Efface toutes les données (ventes, articles, clients, comptes…) pour commencer l’utilisation réelle après un essai. Une copie de sécurité est faite avant.</p><button class="btn dan" data-act="razopen">Effacer toutes les données</button></div></div>';
    return h.replace('<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">', '<div class="kpis" style="grid-template-columns:repeat(auto-fit,minmax(300px,1fr))">' + card);
  };
  A.razopen = () => U.modal({ title: 'Repartir de zéro', size: 'n', body: '<div class="er" id="er"></div><p style="margin-top:0">Toutes les données de cette application seront effacées : documents, articles, clients, fournisseurs, caisse, utilisateurs, réglages de la société. L’application redémarrera sur l’écran « Bienvenue ».</p><p class="mut">Une copie de sécurité est enregistrée avant, dans Documents\\GestionCommerce\\sauvegardes.</p>' + U.fld('raz_pw', 'Votre mot de passe (administrateur)', '', { type: 'password', focus: 1 }) + U.fld('raz_ok', 'Tapez EFFACER pour confirmer', ''), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn dan" data-act="razgo">Effacer définitivement</button>' });
  A.razgo = async () => {
    const me = GC.db.users.find((u) => u.id === (GC.S.user && GC.S.user.id));
    if (!me || !D.isG()) return U.err('Réservé à l’administrateur.');
    if (GC.val('raz_ok').toUpperCase() !== 'EFFACER') return U.err('Tapez EFFACER pour confirmer.');
    if (!D.checkPw(me, GC.raw('raz_pw'))) return U.err('Mot de passe incorrect.');
    let copie = '';
    if (window.api && window.api.archive) { GC.flush(); copie = await window.api.archive(); if (!copie) return U.err('La copie de sécurité n’a pas pu être faite : rien n’a été effacé.'); }
    else { try { localStorage.setItem('gc3-avant-remise-a-zero', JSON.stringify(GC.db)); } catch (e) { return U.err('La copie de sécurité n’a pas pu être faite : rien n’a été effacé.'); } }
    GC.db = GC.normalize(GC.defaults()); GC.flush(); U.close(); GC.S.user = null; GC.app.login();
    U.toast('Données effacées. Copie de sécurité : ' + (copie || 'navigateur') + '.');
  };
})();
