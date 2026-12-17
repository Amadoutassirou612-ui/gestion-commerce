/* ===== i18n.js : français / English / العربية (RTL) =====
   Le code source reste en français ; les textes affichés sont traduits à l'écran
   via le dictionnaire GC.I18N (phrase française -> [anglais, arabe]).
   Les documents imprimés / archivés restent en français (version officielle). */
(function () {
  'use strict';
  const GC = window.GC, I = (GC.i18n = {});
  const LANGS = { fr: 'Français', en: 'English', ar: 'العربية' };
  I.LANGS = LANGS; I.lang = 'fr';
  try { const s = localStorage.getItem('gc_lang'); if (LANGS[s]) I.lang = s; } catch (e) { /* ignoré */ }
  const IDX = { en: 0, ar: 1 };
  let phrases = null, exact = null, rx = null;
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const build = () => {
    exact = new Map(); phrases = [];
    Object.keys(GC.I18N || {}).forEach((k) => { exact.set(k, GC.I18N[k]); phrases.push(k); });
    phrases.sort((a, b) => b.length - a.length);
    const L = '[A-Za-zÀ-ÿ0-9]';
    rx = phrases.length ? new RegExp(phrases.map((p) => (new RegExp('^' + L).test(p) ? '(?<!' + L + ')' : '') + esc(p) + (new RegExp(L + '$').test(p) ? '(?!' + L + ')' : '')).join('|'), 'g') : null;
  };
  /* t : traduit une chaîne française (exacte, puis par fragments) */
  I.t = (s) => {
    if (I.lang === 'fr' || !s || typeof s !== 'string') return s;
    if (!exact) build();
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
    if (!core) return s;
    const hit = exact.get(core); if (hit && hit[IDX[I.lang]]) return lead + hit[IDX[I.lang]] + trail;
    if (!rx) return s;
    return s.replace(rx, (m) => { const v = exact.get(m); return v && v[IDX[I.lang]] ? v[IDX[I.lang]] : m; });
  };
  const skip = (n) => { const e = n.nodeType === 1 ? n : n.parentElement; return !e || e.closest('#print-root,.pv-sheet,script,style,.nt,[data-notr]'); };
  const ATTR = ['placeholder', 'title', 'aria-label'];
  const doNode = (n) => {
    if (n.nodeType === 3) { if (skip(n)) return; const v = I.t(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; return; }
    if (n.nodeType !== 1 || skip(n)) return;
    ATTR.forEach((a) => { if (n.hasAttribute(a)) { const o = n.getAttribute(a), v = I.t(o); if (v !== o) n.setAttribute(a, v); } });
    if (n.tagName === 'INPUT' && n.type === 'button' && n.value) n.value = I.t(n.value);
    for (let c = n.firstChild; c; c = c.nextSibling) doNode(c);
  };
  let busy = false;
  const obs = new MutationObserver((ms) => {
    if (I.lang === 'fr' || busy) return; busy = true;
    try { ms.forEach((m) => { if (m.type === 'characterData') doNode(m.target); else if (m.type === 'attributes') doNode(m.target); else m.addedNodes.forEach(doNode); }); } finally { busy = false; }
  });
  I.apply = () => {
    const h = document.documentElement; h.lang = I.lang; h.dir = I.lang === 'ar' ? 'rtl' : 'ltr';
    document.body.classList.toggle('rtl', I.lang === 'ar');
    obs.disconnect();
    if (I.lang !== 'fr') { busy = true; try { doNode(document.body); document.title = I.t('Gestion Commerce'); } finally { busy = false; } obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR }); }
  };
  I.set = (l) => {
    if (!LANGS[l]) return; I.lang = l;
    try { localStorage.setItem('gc_lang', l); } catch (e) { /* ignoré */ }
    if (GC.S && GC.S.user && GC.app) GC.app.shell(); else if (GC.app && GC.app.login) GC.app.login();
    I.apply();
  };
  /* formats de nombres / dates selon la langue (chiffres occidentaux conservés en arabe) */
  I.loc = () => (I.lang === 'en' ? 'en-GB' : I.lang === 'ar' ? 'ar-u-nu-latn' : 'fr-FR');
  I.picker = () => '<select class="inp nt" data-chg="setlang" style="width:auto;padding:4px 8px" aria-label="Langue / Language / اللغة">' + Object.keys(LANGS).map((k) => '<option value="' + k + '"' + (k === I.lang ? ' selected' : '') + '>' + LANGS[k] + '</option>').join('') + '</select>';
  GC.act = GC.act || {};
  I.ready = () => I.apply();
})();
