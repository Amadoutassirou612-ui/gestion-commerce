/* ===== audit.js : journal d'activité chaîné (chaque entrée porte l'empreinte de la précédente) ===== */
(function () {
  'use strict';
  const GC = window.GC, ZERO = '0'.repeat(64);

  /* act: code d'action, ent: type d'objet, ref: référence, o: {txt, chg:[{k,o,n}], snap} */
  GC.audit.log = (act, ent, ref, o) => {
    const a = GC.db.audit, last = a[a.length - 1], u = GC.S.user;
    const e = { n: last ? last.n + 1 : 1, d: new Date().toISOString(), u: u ? u.nom : '—', r: u ? u.role : '—', act, ent, ref: ref || '', txt: (o && o.txt) || '', chg: (o && o.chg) || [], snap: (o && o.snap) || null, prev: last ? last.h : ZERO };
    e.h = GC.sha256(JSON.stringify(e));
    a.push(e); GC.save();
    return e;
  };

  /* Recalcule toute la chaîne : toute modification ou suppression d'une entrée est détectée */
  GC.audit.verify = () => {
    const a = GC.db.audit; let prev = ZERO;
    for (let i = 0; i < a.length; i++) {
      const e = a[i], c = Object.assign({}, e); delete c.h;
      if (e.n !== i + 1 || e.prev !== prev || GC.sha256(JSON.stringify(c)) !== e.h) return { ok: false, at: i + 1, count: a.length };
      prev = e.h;
    }
    return { ok: true, count: a.length, head: prev };
  };

  GC.audit.LAB = {
    'doc.creer': 'Document créé', 'doc.modifier': 'Document modifié', 'doc.valider': 'Document validé', 'doc.annuler': 'Document annulé', 'doc.supprimer': 'Brouillon supprimé', 'doc.reimprimer': 'Impression',
    'reglement': 'Règlement', 'stock.mouvement': 'Mouvement de stock', 'caisse.ajouter': 'Caisse : opération', 'caisse.supprimer': 'Caisse : suppression', 'caisse.cloture': 'Clôture de caisse', 'etat.imprimer': 'Impression d’état',
    'article.creer': 'Article créé', 'article.modifier': 'Article modifié', 'article.supprimer': 'Article supprimé', 'article.archiver': 'Article archivé', 'article.import': 'Import d’articles',
    'tiers.creer': 'Tiers créé', 'tiers.modifier': 'Tiers modifié', 'tiers.supprimer': 'Tiers supprimé', 'societe.modifier': 'Société modifiée',
    'user.creer': 'Utilisateur créé', 'user.modifier': 'Utilisateur modifié', 'user.supprimer': 'Utilisateur supprimé', 'auth.connexion': 'Connexion', 'auth.echec': 'Échec de connexion', 'auth.deconnexion': 'Déconnexion',
    'systeme.sauvegarde': 'Sauvegarde exportée', 'systeme.restauration': 'Restauration', 'systeme.migration': 'Migration', 'legacy': 'Historique v2'
  };
})();
