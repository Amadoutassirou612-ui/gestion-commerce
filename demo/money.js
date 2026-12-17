/* ===== money.js : montants EXACTS (entiers BigInt, aucun flottant) =====
   quantité en millièmes, prix en centièmes, remise/TVA en centièmes de %, arrondi « moitié vers le haut ».
   La TVA est calculée UNE SEULE fois sur le total HT (pas ligne par ligne). */
(function () {
  'use strict';
  const GC = window.GC, M = (GC.M = {});
  const dec = (x, d) => { const n = Number(x); if (!isFinite(n)) return 0n; const s = n.toFixed(d).replace('.', ''); return BigInt(s); };
  const div = (a, b) => { if (a < 0n) return -((-a * 2n + b) / (2n * b)); return (a * 2n + b) / (2n * b); }; // moitié vers le haut (en valeur absolue)
  /* montant d'une ligne = q × pu × (1 − remise %), arrondi à l'unité monétaire */
  M.line = (q, pu, r) => Number(div(dec(q, 3) * dec(pu, 2) * (10000n - dec(r || 0, 2)), 1000n * 100n * 10000n));
  M.vat = (ht, tva) => Number(div(BigInt(Math.round(ht)) * dec(tva || 0, 2), 10000n));
  M.sum = (a) => a.reduce((s, x) => s + BigInt(Math.round(x)), 0n);
  M.totals = (lines, tva) => { const ht = Number(M.sum(lines.map((l) => M.line(l.q, l.pu, l.r)))), t = M.vat(ht, tva); return { ht, tva: t, ttc: ht + t }; };
})();
