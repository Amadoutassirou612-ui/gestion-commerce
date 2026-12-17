/* ===== ui.js : composants (icônes, modales, toasts, tableaux, champs, palette, thème) ===== */
(function () {
  'use strict';
  const GC = window.GC, U = GC.ui, E = GC.esc;

  const P = { send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z', mail: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6', grid: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z', file: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8', box: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8', users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8', truck: 'M1 3h15v13H1zM16 8h4l3 3v5h-7M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5', swap: 'M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3', wallet: 'M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5M18 12a2 2 0 0 0 0 4h4v-4z', archive: 'M21 8v13H3V8M1 3h22v5H1zM10 12h4', shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', building: 'M3 21h18M5 21V7l8-4v18M19 21V11l-6-4M9 9v.01M9 12v.01M9 15v.01M9 18v.01', sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6', db: 'M12 8c4.4 0 8-1.3 8-3s-3.6-3-8-3-8 1.3-8 3 3.6 3 8 3zM4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', sun: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4', moon: 'M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z', plus: 'M12 5v14M5 12h14', edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z', trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6', print: 'M6 9V2h12v7M6 18H4v-7h16v7h-2M6 14h12v8H6z', dl: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3', ul: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12', x: 'M18 6L6 18M6 6l12 12', check: 'M20 6L9 17l-5-5', alert: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17v.01', cr: 'M9 18l6-6-6-6', cl: 'M15 18l-6-6 6-6', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', menu: 'M3 12h18M3 6h18M3 18h18', bars: 'M18 20V10M12 20V4M6 20v-6', eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', hist: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2', lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', img: 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21' };
  U.ic = (n, s) => '<svg class="i" viewBox="0 0 24 24"' + (s ? ' style="width:' + s + 'px;height:' + s + 'px"' : '') + '><path d="' + P[n] + '"/></svg>';

  /* Toasts */
  U.toast = (m, err) => {
    const r = document.getElementById('toasts'), t = document.createElement('div');
    t.className = 'toast' + (err ? ' err' : ''); t.textContent = m; r.appendChild(t);
    setTimeout(() => { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3500);
  };

  /* Modales empilables */
  U.modal = (o) => { GC.S.modals.push(o); U.paint(); setTimeout(() => { const f = document.querySelector('#modal-root .md [data-focus]'), ae = document.activeElement; if (f && !(ae && ae.closest && ae.closest('#modal-root') && /INPUT|SELECT|TEXTAREA/.test(ae.tagName))) f.focus(); }, 30); };
  U.setModal = (o) => { GC.S.modals[GC.S.modals.length - 1] = o; U.paint(); };
  U.close = () => { const m = GC.S.modals.pop(); U.paint(); if (m && m.onclose) m.onclose(); };
  U.closeAll = () => { GC.S.modals = []; U.paint(); };
  U.paint = () => {
    document.getElementById('modal-root').innerHTML = GC.S.modals.map((m, i) => '<div class="ov" data-act="ovclose" data-i="' + i + '"' + (i < GC.S.modals.length - 1 ? ' style="background:transparent"' : '') + '><div class="md ' + (m.size || '') + '" ' + (m.cls ? 'data-m="' + m.cls + '"' : '') + '>' + (m.raw ? m.raw : '<div class="mh"><h3>' + m.title + '</h3><button class="btn ic gh sm" data-act="mclose">' + U.ic('x') + '</button></div><div class="mb"><div class="er" id="er"></div>' + m.body + '</div>' + (m.foot ? '<div class="mf">' + m.foot + '</div>' : '')) + '</div></div>').join('');
  };
  U.err = (m) => { const e = document.getElementById('er'); if (e) { e.textContent = m; e.style.display = 'block'; e.scrollIntoView({ block: 'nearest' }); } return false; };
  U.confirm = (msg, fn, o) => {
    o = o || {}; GC.act._yes = fn;
    U.modal({ title: o.title || 'Confirmation', size: 'n', body: '<p style="margin:0">' + msg + '</p>', foot: '<button class="btn" data-act="mclose">Annuler</button><button class="btn ' + (o.danger === false ? 'pri' : 'dan') + '" data-act="yes" data-focus>' + (o.ok || 'Confirmer') + '</button>' });
  };
  U.info = (msg, title) => U.modal({ title: title || 'Information', size: 'n', body: '<p style="margin:0">' + msg + '</p>', foot: '<button class="btn pri" data-act="mclose" data-focus>OK</button>' });

  /* Champs */
  U.fld = (id, label, v, o) => { o = o || {}; return '<label class="fld"' + (o.style ? ' style="' + o.style + '"' : '') + '><span>' + label + '</span><input class="inp" id="' + id + '" type="' + (o.type || 'text') + '" value="' + E(v) + '" ' + (o.attr || '') + (o.focus ? ' data-focus' : '') + (o.ph ? ' placeholder="' + E(o.ph) + '"' : '') + '></label>'; };
  U.sel = (id, label, opts, s, attr) => '<label class="fld"><span>' + label + '</span><select class="inp" id="' + id + '" ' + (attr || '') + '>' + opts.map((x) => { const v = Array.isArray(x) ? x[0] : x, n = Array.isArray(x) ? x[1] : x; return '<option value="' + E(v) + '"' + (v === s ? ' selected' : '') + '>' + E(n) + '</option>'; }).join('') + '</select></label>';
  U.badge = (t, v) => '<span class="badge ' + (v || '') + '">' + E(t) + '</span>';
  U.head = (title, sub, actions) => '<div class="head"><div><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><div class="sp"></div><div class="row">' + (actions || '') + '</div></div>';

  /* Tableau : recherche, tri, pagination — colonnes {l, f(r)=>html, t(r)=>texte, al:'r', s(r)=>valeur de tri} */
  U.reg = {};
  U.table = (id, cols, rows, o) => {
    o = o || {}; const st = (GC.S.tb[id] = GC.S.tb[id] || { q: '', s: null, d: 1, p: 0 }); U.reg[id] = { cols, rows, o };
    return '<div class="tbar">' + (o.search === false ? '' : '<input class="inp" data-tq="' + id + '" placeholder="Rechercher…" value="' + E(st.q) + '">') + (o.bar || '') + '</div><div id="tb-' + id + '">' + U.tbody(id) + '</div>';
  };
  U.tbody = (id) => {
    const R = U.reg[id], st = GC.S.tb[id], cols = R.cols, o = R.o; let rows = R.rows.slice();
    const tx = (c, r) => String(c.t ? c.t(r) : c.f ? '' : r[c.k] == null ? '' : r[c.k]).toLowerCase();
    if (st.q) { const q = st.q.toLowerCase(); rows = rows.filter((r) => cols.some((c) => tx(c, r).includes(q))); }
    if (st.s != null) { const c = cols[st.s], v = (r) => (c.s ? c.s(r) : tx(c, r)); rows.sort((a, b) => (v(a) > v(b) ? 1 : v(a) < v(b) ? -1 : 0) * st.d); }
    const ps = o.page || 25, pages = Math.max(1, Math.ceil(rows.length / ps)); if (st.p >= pages) st.p = pages - 1;
    const vis = rows.slice(st.p * ps, st.p * ps + ps);
    return '<div class="tw"><table class="t"><thead><tr>' + cols.map((c, i) => '<th class="' + (c.al || '') + '" data-act="tsort" data-t="' + id + '" data-c="' + i + '">' + c.l + (st.s === i ? (st.d > 0 ? ' ↑' : ' ↓') : '') + '</th>').join('') + '</tr></thead><tbody>' +
      (vis.length ? vis.map((r) => '<tr' + (o.row ? ' data-act="' + o.row + '" data-id="' + E(r.id) + '"' : '') + '>' + cols.map((c) => '<td class="' + (c.al || '') + ' ' + (c.cls || '') + '">' + (c.f ? c.f(r) : E(r[c.k] == null ? '' : r[c.k])) + '</td>').join('') + '</tr>').join('') : '<tr><td colspan="' + cols.length + '"><div class="empty">' + (o.empty || 'Aucun résultat.') + '</div></td></tr>') + '</tbody></table></div>' +
      '<div class="tf"><span>' + rows.length + ' ligne(s)</span><span class="row">' + (pages > 1 ? '<button class="btn sm ic" data-act="tpage" data-t="' + id + '" data-d="-1"' + (st.p === 0 ? ' disabled' : '') + '>' + U.ic('cl') + '</button> Page ' + (st.p + 1) + ' / ' + pages + ' <button class="btn sm ic" data-act="tpage" data-t="' + id + '" data-d="1"' + (st.p >= pages - 1 ? ' disabled' : '') + '>' + U.ic('cr') + '</button>' : '') + '</span></div>';
  };

  /* Graphique en barres (info-bulle au survol) */
  U.bars = (data, fmt) => {
    const mx = Math.max.apply(null, data.map((x) => x.v).concat([1])), W = 600, H = 190, bw = W / data.length;
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + (H + 26) + '" style="width:100%;height:auto"><defs><linearGradient id="gcg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(var(--pri))"/><stop offset="1" stop-color="hsl(var(--pri))" stop-opacity=".55"/></linearGradient></defs>' + [0.25, 0.5, 0.75, 1].map((f) => '<line x1="0" x2="' + W + '" y1="' + (H - H * f) + '" y2="' + (H - H * f) + '" stroke="hsl(var(--bd))" stroke-dasharray="3 4"/>').join('') +
      data.map((x, i) => { const h = Math.max(x.v ? 3 : 0, Math.round((x.v / mx) * (H - 14))), X = i * bw + bw * 0.18; return '<rect x="' + X + '" y="' + (H - h) + '" width="' + bw * 0.64 + '" height="' + h + '" rx="5" fill="hsl(var(--pri))"><title>' + x.l + ' : ' + fmt(x.v) + '</title></rect><text x="' + (X + bw * 0.32) + '" y="' + (H + 17) + '" text-anchor="middle" font-size="11" fill="hsl(var(--mfg))">' + x.l + '</text>'; }).join('') + '</svg>';
  };

  /* Thème */
  U.applyTheme = () => {
    const p = (GC.db && GC.db.prefs && GC.db.prefs.theme) || 'auto', dark = p === 'dark' || (p === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  };
  U.toggleTheme = () => { const cur = document.documentElement.getAttribute('data-theme'); GC.db.prefs.theme = cur === 'dark' ? 'light' : 'dark'; U.applyTheme(); GC.save(); GC.app.shell(); };

  /* Palette de commandes (Ctrl+K) */
  U.palette = () => {
    const items = GC.app.pages.filter((p) => GC.dom.can(p.id)).map((p) => ({ l: 'Aller à : ' + p.label, ic: p.ic, run: () => GC.app.go(p.id) }));
    [['FA', 'Nouvelle facture'], ['DE', 'Nouveau devis'], ['BL', 'Nouveau bon de livraison'], ['BR', 'Nouvelle réception']].forEach(([k, l]) => { if (GC.dom.can(k) && GC.dom.canWrite(k)) items.push({ l, ic: 'plus', run: () => GC.views.docDialog(null, k) }); });
    if (GC.dom.canWrite('art')) items.push({ l: 'Nouvel article', ic: 'plus', run: () => GC.views.artDialog() });
    items.push({ l: 'Changer de thème', ic: 'sun', run: U.toggleTheme });
    if (GC.dom.can('vente')) items.unshift({ l: 'Nouvelle vente rapide', ic: 'plus', run: () => GC.app.go('vente') });
    U._pal = { items, i: 0, q: '' };
    U.modal({ raw: '<div class="pal"><input class="inp" id="pq" placeholder="Rechercher une page ou une action…" data-focus autocomplete="off"><div id="pl" style="max-height:50vh;overflow:auto;padding:6px 0"></div></div>', size: 'pal' }); U.palList();
  };
  U.palList = () => {
    const p = U._pal, q = p.q.toLowerCase(); p.vis = p.items.filter((x) => x.l.toLowerCase().includes(q)); if (p.i >= p.vis.length) p.i = 0;
    document.getElementById('pl').innerHTML = p.vis.map((x, i) => '<div class="it ' + (i === p.i ? 'on' : '') + '" data-act="palrun" data-i="' + i + '">' + U.ic(x.ic) + x.l + '</div>').join('') || '<div class="empty">Aucun résultat</div>';
  };
})();
