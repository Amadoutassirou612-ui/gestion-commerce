/* ===== android.js : pont avec l'application Android (autonome, données dans le téléphone) =====
   Actif seulement dans l'application Android (objet AndroidBridge fourni par le téléphone). */
(function () {
  'use strict';
  var B = window.AndroidBridge; if (!B) return;
  var ok = function (v) { return Promise.resolve(v); };
  window.api = {
    load: function () { return ok(B.load() || null); },
    loadBak: function () { return ok(B.loadBak() || null); },
    save: function (t) { return ok(B.save(t)); },
    saveSync: function (t) { return B.save(t); },
    saveFile: function (name, text) { var p = B.saveFile(String(name), String(text)); if (p && window.GC && GC.ui) GC.ui.toast('Fichier enregistré dans ' + p); return ok(!!p); },
    pdf: function (name) { B.print(String(name || 'Document'), ''); return ok(true); },
    share: function (name, kind, link) { B.print(String(name || 'Document'), String(link || '')); return ok(String(name)); },
    archive: function () { return ok(B.archive() || ''); },
    logError: function (m) { try { B.logError(String(m)); } catch (e) { /* ignoré */ } }
  };
  window.print = function () { B.print(document.title || 'Document', ''); };
  document.documentElement.classList.add('android');
})();
