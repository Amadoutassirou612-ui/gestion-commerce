/* ===== views4.js : avoirs, remboursements, contrôle d'intégrité, filigrane ===== */
(function () {
  'use strict';
  const GC = window.GC, D = GC.dom, U = GC.ui, E = GC.esc, V = GC.views, A = GC.act;
  const reopen = (id) => { GC.app.render(); V.docDialog(id); };
  A.davoir = () => {
    const d = GC.S.dr, av = D.avoirable(d);
    U.modal({ title: 'Avoir sur la facture ' + d.num, size: 'w', body: '<div class="er" id="er"></div><p class="mut" style="margin-top:0">Une facture validée ne s’annule pas : on émet un avoir, qui reste lié à la facture et conserve son historique.</p>' +
      '<div class="tw"><table class="t"><thead><tr><th>Désignation</th><th class="r">Facturé</th><th class="r">Déjà crédité</th><th style="width:130px">Qté à créditer</th></tr></thead><tbody>' +
      av.map((o) => '<tr><td>' + E(o.l.nom) + '</td><td class="r">' + o.l.q + '</td><td class="r">' + (Math.round((o.l.q - o.left) * 1000) / 1000) + '</td><td><input class="inp" type="number" min="0" max="' + o.left + '" step="any" id="av_' + o.i + '" value="' + o.left + '"' + (o.left > 0 ? '' : ' disabled') + '></td></tr>').join('') + '</tbody></table></div>' +
      '<label class="fld" style="margin-top:12px"><span>Motif (obligatoire)</span><textarea class="inp" id="av_motif" rows="2" data-focus></textarea></label>' +
      '<label class="fld"><span><input type="checkbox" id="av_rs" checked> Remettre les articles en stock (retour de marchandise)</span></label>',
      foot: '<button class="btn" data-act="mclose">Retour</button><button class="btn dan" data-act="davoirsave">Émettre l’avoir</button>' });
  };
  A.davoirsave = () => {
    const d = GC.S.dr, sel = D.avoirable(d).map((o) => ({ i: o.i, q: +GC.val('av_' + o.i) || 0 })).filter((s) => s.q > 0);
    const e = D.avoir(d.id, sel, GC.val('av_motif'), document.getElementById('av_rs').checked); if (e) return U.err(e);
    U.close(); U.toast('Avoir émis.'); GC.app.render(); V.docDialog(d.id);
  };
  A.drefund = () => {
    const d = GC.S.dr;
    U.modal({ title: 'Remboursement — ' + d.num, size: 'n', body: '<div class="er" id="er"></div>' + U.fld('rf_m', 'Montant (trop-perçu : ' + GC.fmt(-D.reste(d)) + ')', Math.round(-D.reste(d)), { type: 'number', attr: 'min="0"', focus: 1 }) + U.sel('rf_mo', 'Mode de paiement', ['Espèces', 'Mobile Money', 'Virement', 'Chèque']), foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn pri" data-act="drefundsave">Rembourser</button>' });
  };
  A.drefundsave = () => { const d = GC.S.dr, e = D.refund(d.id, +GC.val('rf_m') || 0, GC.val('rf_mo')); if (e) return U.err(e); U.close(); U.toast('Remboursement enregistré.'); GC.app.render(); V.docDialog(d.id); };
  A.chkrun = () => { const c = D.check(); U.info(c.ok ? U.badge('Documents intacts', 'ok') + ' ' + c.count + ' document(s) scellé(s) vérifié(s). Aucune altération détectée.' : U.badge('Altération détectée', 'dan') + ' Documents concernés : ' + E(c.bad.join(', ')), 'Contrôle d’intégrité'); };

  /* Filigrane à l'écran */
  U.applyWatermark = () => {
    const s = GC.db && GC.db.soc, b = document.body; if (!s || s.wmui === false) { b.classList.remove('wm-on'); return; }
    const lg = s.logoId && GC.db.assets[s.logoId], txt = E(s.nom || '');
    const svg = s.wm === 'logo' && lg ? '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220"><image href="' + lg + '" x="60" y="40" width="200" height="120" opacity=".05" transform="rotate(-20 160 110)"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220"><text x="180" y="120" text-anchor="middle" font-family="Arial" font-size="26" font-weight="700" fill="#808080" fill-opacity=".07" transform="rotate(-20 180 110)">' + txt + '</text></svg>';
    b.style.setProperty('--wm', 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")'); b.classList.add('wm-on');
  };
})();
