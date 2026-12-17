/* Démo en ligne de Gestion Commerce : boutique d'exemple créée dans le navigateur du visiteur. */
(function () {
  var KEY = 'gc3', LOGIN = 'demo', PW = 'demo123';
  var css = document.createElement('style');
  css.textContent = '.demobar{position:fixed;left:0;right:0;top:0;z-index:99999;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:8px 16px;background:#f28a1e;color:#1a0f00;font:600 14px "DM Sans",Arial,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.2)}' +
    '.demobar span{flex:1 1 200px}@media(max-width:600px){.demobar{gap:8px;padding:7px 10px;font-size:12.5px}.demobar a,.demobar button{padding:6px 9px;font-size:12px}}.demobar a,.demobar button{font:700 13px "DM Sans",Arial,sans-serif;border-radius:9px;padding:7px 12px;border:1px solid rgba(26,15,0,.35);background:#fff7ee;color:#1a0f00;text-decoration:none;cursor:pointer}' +
    '.demobar a.go{background:#0f1d45;color:#fff;border-color:#0f1d45}body{padding-top:var(--demoh,44px)!important}' +
    '.demohint{margin:0 0 14px;padding:10px 12px;border-radius:10px;background:#fff4e6;border:1px solid #f6c88f;color:#5a3300;font-size:14px;line-height:1.45}';
  document.head.appendChild(css);
  var bar = document.createElement('div'); bar.className = 'demobar';
  bar.innerHTML = '<span>Démo : boutique d’exemple. Vos essais restent dans ce navigateur.</span>' +
    '<button type="button" id="demo-reset">Recommencer</button><a class="go" href="/#telecharger">Télécharger</a>';
  document.addEventListener('DOMContentLoaded', function () {
    document.body.appendChild(bar);
    var fit = function () { document.documentElement.style.setProperty('--demoh', bar.offsetHeight + 'px'); };
    fit(); window.addEventListener('resize', fit);
    document.getElementById('demo-reset').addEventListener('click', function () {
      if (!confirm('Effacer vos essais et recommencer la démo depuis le début ?')) return;
      try { localStorage.removeItem(KEY); localStorage.removeItem('gc_nomask'); } catch (e) { }
      location.reload();
    });
  });

  var seeded = false;
  function seed() {
    var GC = window.GC, D = GC.dom;
    var u = { id: GC.uid(), nom: 'Mariama Diallo', login: LOGIN, role: 'Gérant' }; u.h = D.hashPw(u.id, PW); GC.db.users.push(u);
    GC.S.user = { id: u.id, nom: u.nom, role: 'Gérant' };
    try { D.newRecovery(u.id); } catch (e) { }
    D.saveSoc(Object.assign({}, GC.db.soc, { nom: 'Le Comptoir du Marché', adr: 'Marché central, Kaloum, Conakry', tel: '+224 620 00 00 00', email: 'contact@exemple.gn' }));
    var arts = [['A1', 'Riz parfumé 50 kg', 'sac', 255000, 272000], ['A2', 'Sucre 50 kg', 'sac', 318000, 335000], ['A3', 'Huile végétale 20 L', 'bidon', 268000, 285000], ['A4', 'Farine 50 kg', 'sac', 210000, 228000],
      ['A5', 'Lait en poudre 400 g', 'boîte', 27000, 32000], ['A6', 'Savon 72 % (carton)', 'carton', 88000, 98000], ['A7', 'Pâtes alimentaires (carton)', 'carton', 115000, 128000], ['A8', 'Tomate concentrée 70 g (carton)', 'carton', 96000, 108000]];
    arts.forEach(function (a, i) { D.saveArt({ ref: a[0], nom: a[1], unite: a[2], pa: a[3], pv: a[4], seuil: 3, actif: true, stock: i === 4 ? 4 : 60 }); });
    ['Mariama Camara', 'Alpha Sow', 'Boutique Bah & Frères', 'Kadiatou Keïta', 'Restaurant La Paillote'].forEach(function (n, i) {
      D.saveTie({ type: 'cli', code: 'C-' + (i + 1), nom: n, tel: '62' + (1000000 + i * 1111), adr: 'Conakry', email: '' });
    });
    var A = GC.db.articles, C = GC.db.tiers.filter(function (t) { return t.type === 'cli'; });
    for (var k = 0; k < 14; k++) {
      var a = A[k % A.length], a2 = A[(k + 3) % A.length];
      D.quickSale({ lines: [{ art: a.id, q: 1 + (k % 4), pu: a.pv, r: 0 }, { art: a2.id, q: 1 + (k % 3), pu: a2.pv, r: 0 }], client: C[k % C.length].id, mode: k % 5 === 0 ? 'credit' : 'comptant', pmode: 'Espèces' });
    }
    GC.S.user = null; GC.flush ? GC.flush() : GC.save();
  }

  function prefill() {
    var l = document.getElementById('l_log'), p = document.getElementById('l_pw');
    if (!l || !p || l.dataset.demo) return;
    l.value = LOGIN; p.value = PW; l.dataset.demo = '1';
    var box = l.closest('.lc') || l.parentNode;
    if (box && !box.querySelector('.demohint')) {
      var h = document.createElement('p'); h.className = 'demohint';
      h.innerHTML = 'Identifiant <b>demo</b>, mot de passe <b>demo123</b> : tout est déjà rempli, cliquez sur <b>Se connecter</b>.';
      var form = box.querySelector('label') || box.firstChild; box.insertBefore(h, form);
    }
  }

  /* Première visite : écran masqué, boutique d'exemple créée dès que l'application est chargée, puis rechargement
     (le visiteur ne voit jamais l'écran « Créer un compte »). */
  var fresh = false; try { fresh = !localStorage.getItem(KEY); } catch (e) { }
  if (fresh) {
    document.documentElement.style.visibility = 'hidden';
    var w = 0, wait = setInterval(function () {
      w++;
      var GC = window.GC;
      if (GC && GC.db && GC.dom && GC.db.users) {
        clearInterval(wait);
        if (!GC.db.users.length) { try { seed(); } catch (e) { } }
        location.reload();
      } else if (w > 100) { clearInterval(wait); document.documentElement.style.visibility = ''; }
    }, 30);
    return;
  }
  seeded = true;
  var tries = 0, iv = setInterval(function () { tries++; prefill(); if (tries > 600) clearInterval(iv); }, 100);
  new MutationObserver(function () { if (seeded) prefill(); }).observe(document.documentElement, { childList: true, subtree: true });
})();
