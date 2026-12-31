/* CalTracker — Journal de trading : feuilles (ajout/modification d'un trade, ajout rapide, plan, bilan, semaine, objectif, filtres, fusion, analyse) */
(function () {
  'use strict';
  var App = window.App, Tx = App && App.Trade; if (!Tx) return;
  var C = Tx.C, D = C.D, DB = Tx.DB, tx = Tx.tx, A = App.A, I = App.I, esc = App.esc, Ic = window.Icons, $ = App.$, Img = Tx.Img;
  var money = Tx.money, cls = Tx.cls, rfmt = Tx.rfmt, pct = Tx.pct, nfmt = Tx.nfmt, dShort = Tx.dShort, dLong = Tx.dLong, cap = Tx.cap;
  var attr = esc;
  var pm = C.parseMoney, S_ = function (v) { return v == null ? '' : String(v); };

  /* ---------- socle des feuilles ---------- */
  var host = null, sheetTop = 0;
  function hostEl() { if (!host || !host.isConnected) { host = document.getElementById('txs'); if (!host) { host = document.createElement('div'); host.id = 'txs'; document.body.appendChild(host); } } return host; }
  var RENDER = {};
  Tx.RENDER = RENDER;
  function paint(keep) {
    var h = hostEl(), sh = tx.sh; if (!sh) { h.innerHTML = ''; return; }
    var old = h.querySelector('.sheet'), top = old ? old.scrollTop : 0, still = !!old && sh.k === sh._pk;
    var fn = RENDER[sh.k]; var body = fn ? fn(sh) : '';
    h.innerHTML = '<div class="sheet-bg tx-sbg' + (still ? ' still' : '') + '" data-a="trShBg"><div class="sheet tx-sheet' + (still ? ' still' : '') + '" role="dialog" aria-modal="true"><div class="grab" data-grab></div>' + body + '</div></div>';
    sh._pk = sh.k;
    var sheet = h.querySelector('.sheet'); if (sheet && keep) sheet.scrollTop = top;
    Img.hydrate(h);
  }
  Tx.paintSheet = paint;
  Tx.openSheet = function (sh) { tx.sh = sh; sh._pk = null; paint(false); var f = hostEl().querySelector('[data-autofocus]'); if (f && window.innerWidth >= 700) try { f.focus(); } catch (e) {} };
  Tx.closeSheet = function (silent) {
    var sh = tx.sh; if (!sh) return;
    (sh.added || []).forEach(function (r) { if (!sh.saved) Img.del(r); });
    tx.sh = null; if (host) host.innerHTML = '';
    if (!silent) App.render();
  };
  /* le fond ne ferme pas les formulaires longs (évite de perdre une saisie) ; il ferme les feuilles de lecture */
  A.trShBg = function (el, e) { if (e.target === el && tx.sh && tx.sh.bg) Tx.closeSheet(); };
  A.trShClose = function () { Tx.closeSheet(); };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && tx.sh) { e.preventDefault(); Tx.closeSheet(); }
    else if (e.key === 'Enter' && e.target && e.target.classList && e.target.classList.contains('tx-addin')) { e.preventDefault(); var b = e.target.parentNode.querySelector('button[data-a]'); if (b) b.click(); }
  });
  /* balayage vers le bas depuis la poignée */
  (function () {
    var st = null;
    document.addEventListener('pointerdown', function (e) {
      var g = e.target.closest && e.target.closest('[data-grab]'); if (!g || !tx.sh) return;
      var sheet = g.closest('.sheet'); st = { y: e.clientY, sheet: sheet, id: e.pointerId }; try { g.setPointerCapture(e.pointerId); } catch (x) {}
      sheet.style.transition = 'none';
    });
    document.addEventListener('pointermove', function (e) { if (!st || e.pointerId !== st.id) return; var dy = Math.max(0, e.clientY - st.y); st.dy = dy; st.sheet.style.transform = 'translateY(' + dy + 'px)'; });
    var end = function (e) {
      if (!st || e.pointerId !== st.id) return; var s = st; st = null; s.sheet.style.transition = '';
      if ((s.dy || 0) > 90) Tx.closeSheet(); else s.sheet.style.transform = '';
    };
    document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  })();

  var fld = function (label, inner, cl) { return '<label class="field' + (cl ? ' ' + cl : '') + '"><span>' + label + '</span>' + inner + '</label>'; };
  var inp = function (f, v, o) {
    o = o || {};
    return '<input type="' + (o.type || 'text') + '"' + (o.step ? ' step="' + o.step + '"' : '') + ' data-i="trf" data-c="trf" data-f="' + f + '" value="' + attr(v) + '"' + (o.ph ? ' placeholder="' + attr(o.ph) + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + (o.id ? ' id="' + o.id + '"' : '') + (o.cap ? ' autocapitalize="' + o.cap + '"' : '') + ' autocomplete="off"' + (o.af ? ' data-autofocus' : '') + (o.list ? ' list="' + o.list + '"' : '') + '>';
  };
  var area = function (f, v, ph, rows) { return '<textarea data-i="trf" data-f="' + f + '" placeholder="' + attr(ph || '') + '" rows="' + (rows || 3) + '">' + esc(v || '') + '</textarea>'; };
  var one = function (f, items, cur, o) {
    o = o || {};
    return '<div class="' + (o.seg ? 'seg' : 'tx-chips tx-grp') + '" role="group">' + items.map(function (it) {
      return '<button type="button" class="' + (o.seg ? '' : 'chip tx-c ' + (o.c || '')) + (String(cur) === String(it[0]) ? ' on' : '') + '" data-a="trOne" data-f="' + f + '" data-v="' + attr(it[0]) + '"' + (o.no ? ' data-no="1"' : '') + '>' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  };
  var secHd = function (t, extra) { return '<div class="tx-sh-sec"><h3>' + t + '</h3>' + (extra || '') + '</div>'; };
  var head = function (cap_, title, extra) { return '<div class="tx-sh-hd"><div class="grow"><span class="tx-cap">' + cap_ + '</span><h2>' + title + '</h2></div>' + (extra || '') + '<button class="iconbtn" data-a="trShClose" aria-label="Fermer">' + Ic('x') + '</button></div>'; };

  /* ---------- réglages communs aux champs ---------- */
  I.trf = function (el) {
    var sh = tx.sh; if (!sh || !sh.d) return;
    var f = el.dataset.f; sh.d[f] = el.type === 'checkbox' ? el.checked : el.value;
    if (sh.k === 'trade') {
      if (f === 'time' || f === 'date') sessSuggest();
      if (f === 'entry' || f === 'exit' || f === 'sl') rrHint();
    }
  };
  A.trOne = function (el) {
    var sh = tx.sh; if (!sh || !sh.d) return;
    var f = el.dataset.f, v = el.dataset.v;
    sh.d[f] = (el.dataset.no && sh.d[f] === v) ? '' : v;
    if (f === 'session') sh.d.sessAuto = false;
    [].forEach.call(el.parentNode.querySelectorAll('[data-f="' + f + '"]'), function (b) { b.classList.toggle('on', b.dataset.v === sh.d[f]); });
    if (sh.k === 'trade') { if (f === 'dir') rrHint(); if (f === 'session') sessNote(); }
    if (f === 'period' && sh.k === 'goal') paint(true);
  };
  A.trChip = function (el) {
    var sh = tx.sh; if (!sh || !sh.d) return;
    var f = el.dataset.f, v = el.dataset.v, a = sh.d[f] || (sh.d[f] = []), i = a.indexOf(v);
    if (i >= 0) a.splice(i, 1); else a.push(v);
    el.classList.toggle('on', i < 0);
  };
  A.trSign = function (el) {
    var sh = tx.sh; if (!sh || !sh.d) return; var f = el.dataset.f, inpEl = el.parentNode.querySelector('input'), v = String(sh.d[f] || '').trim();
    v = v ? (/^[-−–]/.test(v) ? v.replace(/^[-−–]\s*/, '') : '-' + v) : '-';
    sh.d[f] = v; if (inpEl) { inpEl.value = v; inpEl.focus(); }
    if (f === 'rr') rrHint();
  };
  var sgnField = function (label, f, v, ph) { return fld(label, '<span class="tx-sgn">' + inp(f, v, { mode: 'decimal', ph: ph }) + '<button type="button" class="chip" data-a="trSign" data-f="' + f + '" aria-label="Changer le signe">±</button></span>'); };

  /* ---------- listes de choix modifiables ---------- */
  var LBL = { playbook: 'Playbook', liq: 'Cible de liquidité', conf: 'Confluences', confirm: 'Confirmations', bonus: 'Bonus', exit: 'Raison de sortie', pos: 'Ce qui vous a gardé discipliné', neg: 'Ce qui a pesé sur ce trade' };
  var COL = { playbook: '', liq: 'o', conf: 'p', confirm: 'b', bonus: 'o', exit: '', pos: 'g', neg: 'r' };
  function listItems(k, sel) {
    var base = (DB.lists[k] || []).slice();
    (sel || []).forEach(function (x) { if (base.indexOf(x) < 0) base.push(x); });
    return base;
  }
  function listBlock(k, title, opts) {
    var sh = tx.sh, sel = sh.d[k] || [], ed = sh.ed && sh.ed[k], ad = sh.add && sh.add[k];
    var chips = listItems(k, sel).map(function (x) {
      return ed ? '<button type="button" class="chip tx-c ' + COL[k] + ' edit" data-a="trLDel" data-k="' + k + '" data-v="' + attr(x) + '">' + esc(x) + Ic('x') + '</button>' :
        '<button type="button" class="chip tx-c ' + COL[k] + (sel.indexOf(x) >= 0 ? ' on' : '') + '" data-a="trChip" data-f="' + k + '" data-v="' + attr(x) + '">' + esc(x) + '</button>';
    }).join('');
    var add = ad ? '<span class="tx-addrow"><input class="tx-addin" type="text" maxlength="40" placeholder="Nouvel élément" enterkeyhint="done" data-k="' + k + '" autocomplete="off"><button type="button" class="btn small primary" data-a="trLAddOk" data-k="' + k + '">OK</button></span>' : '<button type="button" class="chip tx-add" data-a="trLAdd" data-k="' + k + '">' + Ic('plus') + 'Ajouter</button>';
    return '<div class="tx-lb" id="trl-' + k + '"><div class="tx-lbh"><b>' + (title || LBL[k]) + '</b><button type="button" class="tx-link" data-a="trLEdit" data-k="' + k + '">' + (ed ? 'Terminer' : 'Modifier') + '</button></div><div class="tx-chips tx-grp">' + chips + add + '</div></div>';
  }
  function repaintList(k) { var el = $('trl-' + k); if (el) { el.outerHTML = listBlock(k); var n = $('trl-' + k); if (n) { var i = n.querySelector('.tx-addin'); if (i) i.focus(); } } }
  A.trLEdit = function (el) { var sh = tx.sh, k = el.dataset.k; sh.ed = sh.ed || {}; sh.ed[k] = !sh.ed[k]; if (sh.add) sh.add[k] = false; repaintList(k); };
  A.trLAdd = function (el) { var sh = tx.sh, k = el.dataset.k; sh.add = sh.add || {}; sh.add[k] = true; if (sh.ed) sh.ed[k] = false; repaintList(k); };
  A.trLAddOk = function (el) {
    var sh = tx.sh, k = el.dataset.k, i = el.parentNode.querySelector('input'), v = (i.value || '').trim().slice(0, 40);
    sh.add[k] = false;
    if (v) {
      var ex = listItems(k, sh.d[k]).filter(function (x) { return x.toLowerCase() === v.toLowerCase(); })[0];
      if (!ex) { DB.lists[k].push(v); Tx.save(); ex = v; }
      sh.d[k] = sh.d[k] || []; if (sh.d[k].indexOf(ex) < 0) sh.d[k].push(ex);
    }
    repaintList(k);
  };
  A.trLDel = function (el) {
    var sh = tx.sh, k = el.dataset.k, v = el.dataset.v, a = DB.lists[k], i = a.indexOf(v);
    if (i >= 0) { a.splice(i, 1); Tx.save(); }
    if (sh.d[k]) sh.d[k] = sh.d[k].filter(function (x) { return x !== v; });
    repaintList(k);
  };

  /* ---------- comptes ---------- */
  function accBlock() {
    var sh = tx.sh, ed = sh.ed && sh.ed.account, ad = sh.add && sh.add.account;
    var chips = '<button type="button" class="chip tx-c' + (!sh.d.account ? ' on' : '') + '" data-a="trOne" data-f="account" data-v="">Aucun</button>' + DB.accounts.map(function (a) {
      return ed ? '<button type="button" class="chip tx-c b edit" data-a="trAccDel" data-id="' + a.id + '">' + esc(a.name) + Ic('x') + '</button>' : '<button type="button" class="chip tx-c b' + (sh.d.account === a.id ? ' on' : '') + '" data-a="trOne" data-f="account" data-v="' + a.id + '">' + esc(a.name) + '</button>';
    }).join('');
    var add = ad ? '<span class="tx-addrow"><input class="tx-addin" type="text" maxlength="30" placeholder="Nom du compte" enterkeyhint="done" autocomplete="off"><button type="button" class="btn small primary" data-a="trAccAddOk">OK</button></span>' : '<button type="button" class="chip tx-add" data-a="trAccAdd">' + Ic('plus') + 'Ajouter</button>';
    return '<div class="tx-lb" id="tracc"><div class="tx-lbh"><b>Compte</b><button type="button" class="tx-link" data-a="trAccEdit">' + (ed ? 'Terminer' : 'Gérer') + '</button></div><div class="tx-chips tx-grp">' + chips + add + '</div></div>';
  }
  function repaintAcc() { var el = $('tracc'); if (el) { el.outerHTML = accBlock(); var i = document.querySelector('#tracc .tx-addin'); if (i) i.focus(); } }
  A.trAccEdit = function () { var sh = tx.sh; sh.ed = sh.ed || {}; sh.ed.account = !sh.ed.account; if (sh.add) sh.add.account = false; repaintAcc(); };
  A.trAccAdd = function () { var sh = tx.sh; sh.add = sh.add || {}; sh.add.account = true; if (sh.ed) sh.ed.account = false; repaintAcc(); };
  A.trAccAddOk = function (el) {
    var sh = tx.sh, v = (el.parentNode.querySelector('input').value || '').trim().slice(0, 30); sh.add.account = false;
    if (v) { var ex = DB.accounts.filter(function (a) { return a.name.toLowerCase() === v.toLowerCase(); })[0]; if (!ex) { ex = { id: C.uid(), name: v }; DB.accounts.push(ex); Tx.save(); } sh.d.account = ex.id; }
    repaintAcc();
  };
  A.trAccDel = function (el) {
    var sh = tx.sh, id = el.dataset.id, a = DB.accounts.filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var idx = DB.accounts.indexOf(a); DB.accounts.splice(idx, 1); var linked = DB.trades.filter(function (t) { return t.account === id; }); linked.forEach(function (t) { t.account = ''; }); Tx.save();
    if (sh.d.account === id) sh.d.account = '';
    repaintAcc();
    App.toast('Compte « ' + a.name + ' » supprimé', function () { DB.accounts.splice(Math.min(idx, DB.accounts.length), 0, a); linked.forEach(function (t) { t.account = id; }); Tx.save(); if (tx.sh && tx.sh.k === 'trade') repaintAcc(); else App.render(); });
  };

  /* ---------- feuille « trade » ---------- */
  var NUMF = ['entry', 'exit', 'sl', 'tp', 'size', 'pnl', 'plannedRR', 'rr', 'mae', 'mfe'];
  var SECS = [['playbook', 'Playbook'], ['liq', 'Cible de liquidité'], ['breakdown', 'Détail du setup'], ['postloss', 'Entrée après une perte'], ['emotions', 'Émotions et psychologie'], ['perf', 'Performance'], ['notes', 'Notes']];
  Tx.SECS = SECS;
  function draftOf(t, date) {
    var L = DB.settings.last || {}, d = { name: t.name || '', pics: (t.pics || []).slice(), sym: t.sym || '', date: t.date || date || D.today(), asset: t.asset || L.asset || C.ASSETS[0], type: t.type || L.type || 'day', dir: t.dir || 'long', session: t.session || '', sessAuto: !t.id && !t.session,
      time: t.time || '', exitTime: t.exitTime || '', closeDate: t.closeDate || '', cl: !!t.closeDate, followed: t.followed === true ? 'yes' : t.followed === false ? 'no' : '', account: t.id ? (t.account || '') : (DB.accounts.some(function (a) { return a.id === L.account; }) ? L.account : ''),
      partials: (t.partials || []).map(function (p) { return { price: S_(p.price), size: S_(p.size), pnl: S_(p.pnl) }; }), addons: (t.addons || []).map(function (p) { return { price: S_(p.price), size: S_(p.size) }; }),
      exitReason: (t.exitReason || []).slice(), playbook: (t.playbook || []).slice(), liq: (t.liq || []).slice(), conf: (t.conf || []).slice(), confirm: (t.confirm || []).slice(), bonus: (t.bonus || []).slice(), pos: (t.pos || []).slice(), neg: (t.neg || []).slice(),
      postLoss: t.postLoss || '', grade: t.grade || '', notes: t.notes || '' };
    NUMF.forEach(function (k) { d[k] = S_(t[k]); });
    return d;
  }
  Tx.openTrade = function (id, o) {
    o = o || {};
    var t = id ? Tx.tr(id) : null; if (id && !t) return;
    Tx.openSheet({ k: 'trade', id: id || null, mode: t ? 'adv' : (o.mode || 'basic'), d: draftOf(t || {}, o.date), pt: 'up', ed: {}, add: {}, nd: { date: o.date || D.today(), note: '', reasons: [] }, added: [], removed: [] });
    if (!t && o.mode === 'nod') { var nt = DB.days[o.date || D.today()]; if (nt && nt.noTrade) { tx.sh.nd = { date: o.date || D.today(), note: nt.noTrade.note || '', reasons: (nt.noTrade.reasons || []).slice() }; } }
  };
  var NODR = ['Pas de setup', 'Plan respecté', 'Marché trop agité', 'Événement majeur', 'Indisponible', 'Trop fatigué'];
  function sessNoteText(d) {
    var nm = d.session ? Tx.sessName(d.session) : '', dt = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? Tx.dMid(d.date) : '';
    return 'Sera classé le ' + dt + (nm ? ' sous ' + nm : ' sans session') + '. Compte dans le P&L du jour.';
  }
  function sessNote() { var n = $('trsn'), sh = tx.sh; if (n && sh) n.textContent = sessNoteText(sh.d); }
  function sessSuggest() {
    var sh = tx.sh, d = sh.d; if (!d.sessAuto || !d.time || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) { sessNote(); return; }
    var s = C.sessionOf(d.date, d.time); if (s) { d.session = s; [].forEach.call(document.querySelectorAll('#trsess [data-f="session"]'), function (b) { b.classList.toggle('on', b.dataset.v === s); }); }
    sessNote();
  }
  function rrHint() {
    var sh = tx.sh, d = sh.d, el = $('trrr'); if (!el) return;
    var r = C.R({ entry: pm(d.entry), exit: pm(d.exit), sl: pm(d.sl), dir: d.dir });
    el.placeholder = r == null ? 'Ex. 2,5' : 'Auto : ' + nfmt(r, 2) + 'R';
  }
  function picsHtml() {
    var sh = tx.sh, d = sh.d;
    var grid = d.pics.length ? '<div class="tx-pg">' + d.pics.map(function (p, i) { return '<div class="tx-pt"><img alt="Capture ' + (i + 1) + '" ' + (String(p).indexOf('idb:') === 0 ? 'data-img="' + attr(p) + '"' : 'src="' + attr(p) + '"') + '><button type="button" class="iconbtn" data-a="trPicDel" data-n="' + i + '" aria-label="Retirer la capture">' + Ic('x') + '</button></div>'; }).join('') + '</div>' : '';
    return '<div id="trpics">' + grid + '<div class="seg tx-pseg"><button type="button" class="' + (sh.pt !== 'link' ? 'on' : '') + '" data-a="trPicTab" data-v="up">Téléverser</button><button type="button" class="' + (sh.pt === 'link' ? 'on' : '') + '" data-a="trPicTab" data-v="link">Coller un lien</button></div>' +
      (sh.pt === 'link' ? '<span class="tx-addrow"><input class="tx-addin" id="trlink" type="url" placeholder="https://…" autocomplete="off" inputmode="url"><button type="button" class="btn small primary" data-a="trPicLink">Ajouter</button></span>' : '<label class="tx-drop"><input type="file" accept="image/*" multiple hidden data-c="trPic">' + Ic('image') + '<span>Choisir des captures</span></label>') + '</div>';
  }
  function repaintPics() { var el = $('trpics'); if (el) { el.outerHTML = picsHtml(); Img.hydrate($('trpics')); } }
  A.trPicTab = function (el) { tx.sh.pt = el.dataset.v; repaintPics(); };
  A.trPicDel = function (el) { var sh = tx.sh, i = +el.dataset.n, r = sh.d.pics.splice(i, 1)[0]; if (r) { if (sh.added.indexOf(r) >= 0) { Img.del(r); sh.added.splice(sh.added.indexOf(r), 1); } else sh.removed.push(r); } repaintPics(); };
  A.trPicLink = function () {
    var i = $('trlink'), v = (i && i.value || '').trim();
    if (!/^https?:\/\/\S+$/i.test(v)) { App.toast('Lien invalide (http ou https)'); return; }
    tx.sh.d.pics.push(v); repaintPics();
  };
  I.trPic = function (el) {
    var sh = tx.sh, files = [].slice.call(el.files || []); el.value = ''; if (!sh || !files.length) return;
    var n = 0, fail = 0;
    files.slice(0, 6).reduce(function (p, f) {
      return p.then(function () { return Img.fromFile(f).then(function (ref) { n++; if (tx.sh === sh) { sh.d.pics.push(ref); sh.added.push(ref); } else Img.del(ref); }).catch(function () { fail++; }); });
    }, Promise.resolve()).then(function () { if (tx.sh === sh) repaintPics(); if (fail) App.toast(fail + ' image' + (fail > 1 ? 's' : '') + ' impossible' + (fail > 1 ? 's' : '') + ' à ajouter'); });
  };
  function rowsHtml(key, label, cols) {
    var a = tx.sh.d[key];
    return '<div class="tx-rows" id="trw-' + key + '"><div class="tx-lbh"><b>' + label + '</b></div>' + a.map(function (r, i) {
      return '<div class="tx-row">' + cols.map(function (c) { return '<input type="text" inputmode="decimal" placeholder="' + c[1] + '" value="' + attr(r[c[0]]) + '" data-i="trrow" data-k="' + key + '" data-n="' + i + '" data-f="' + c[0] + '" aria-label="' + c[1] + '" autocomplete="off">'; }).join('') + '<button type="button" class="iconbtn" data-a="trRowDel" data-k="' + key + '" data-n="' + i + '" aria-label="Retirer">' + Ic('x') + '</button></div>';
    }).join('') + '<button type="button" class="chip tx-add" data-a="trRowAdd" data-k="' + key + '">' + Ic('plus') + (key === 'partials' ? 'Ajouter un partiel' : 'Ajouter un ajout') + '</button></div>';
  }
  var ROWC = { partials: [['price', 'Prix'], ['size', 'Taille'], ['pnl', 'P&L']], addons: [['price', 'Prix'], ['size', 'Taille']] };
  function repaintRows(k) { var el = $('trw-' + k); if (el) el.outerHTML = rowsHtml(k, k === 'partials' ? 'Sorties partielles' : 'Ajouts à la position', ROWC[k]); }
  I.trrow = function (el) { var sh = tx.sh; if (!sh) return; var r = sh.d[el.dataset.k][+el.dataset.n]; if (r) r[el.dataset.f] = el.value; };
  A.trRowAdd = function (el) { var k = el.dataset.k, o = {}; ROWC[k].forEach(function (c) { o[c[0]] = ''; }); tx.sh.d[k].push(o); repaintRows(k); };
  A.trRowDel = function (el) { var k = el.dataset.k; tx.sh.d[k].splice(+el.dataset.n, 1); repaintRows(k); };
  A.trMode2 = function (el) { var sh = tx.sh; sh.mode = el.dataset.v; paint(true); };
  A.trSections = function () { tx.sh.cust = !tx.sh.cust; paint(true); };
  A.trSecTog = function (el) { var k = el.dataset.k; DB.settings.sections[k] = DB.settings.sections[k] ? 0 : 1; Tx.save(); paint(true); };
  var sw = function (on, a, extra) { return '<button type="button" class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-a="' + a + '" ' + (extra || '') + '><i></i></button>'; };
  A.trClosed = function () { var d = tx.sh.d; d.cl = !d.cl; if (!d.cl) d.closeDate = ''; else if (!d.closeDate) d.closeDate = d.date; var el = $('trclose'); if (el) el.outerHTML = closeHtml(); };
  function closeHtml() { var d = tx.sh.d; return '<div id="trclose" class="tx-swr"><span>Clôturé un autre jour ?</span>' + sw(d.cl, 'trClosed') + (d.cl ? '<div class="tx-fx">' + fld('Date de sortie', inp('closeDate', d.closeDate, { type: 'date' })) + '</div>' : '') + '</div>'; }

  RENDER.trade = function (sh) {
    var d = sh.d, edit = !!sh.id, SEC = DB.settings.sections, nod = sh.mode === 'nod';
    var h = head('Journal', edit ? 'Modifier le trade' : 'Ajouter un trade', (nod ? '' : '<button type="button" class="iconbtn" data-a="trCsvPick" aria-label="Importer un CSV">' + Ic('file-text') + '</button><button type="button" class="iconbtn" data-a="trSections" aria-label="Personnaliser les sections">' + Ic('sliders-horizontal') + '</button>'));
    if (sh.cust && !nod) h += '<div class="card tx-cust"><b>Sections du mode avancé</b>' + SECS.map(function (s) { return '<div class="tx-swr"><span>' + s[1] + '</span>' + sw(SEC[s[0]], 'trSecTog', 'data-k="' + s[0] + '"') + '</div>'; }).join('') + '</div>';
    if (!nod) h += '<div class="tx-nmw">' + inp('name', d.name, { ph: 'Nom du trade (facultatif)' }) + '</div>';
    h += '<div class="seg tx-modes2">' + [['basic', 'Simple'], ['adv', 'Avancé'], ['nod', 'Jour sans trade']].map(function (o) { return '<button type="button" class="' + (sh.mode === o[0] ? 'on' : '') + '" data-a="trMode2" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (nod) {
      var n = sh.nd;
      h += secHd('Jour sans trade') + '<p class="small muted">Noter un jour où vous n’avez volontairement pas tradé fait partie de la discipline.</p>' + fld('Date', '<input type="date" data-i="trnd" data-c="trnd" data-f="date" value="' + attr(n.date) + '">') +
        '<div class="tx-lb"><div class="tx-lbh"><b>Raison</b></div><div class="tx-chips tx-grp">' + NODR.map(function (r) { return '<button type="button" class="chip tx-c' + (n.reasons.indexOf(r) >= 0 ? ' on' : '') + '" data-a="trNodR" data-v="' + attr(r) + '">' + esc(r) + '</button>'; }).join('') + '</div></div>' +
        fld('Note', '<textarea data-i="trnd" data-f="note" rows="3" placeholder="Pourquoi pas de trade aujourd’hui ?">' + esc(n.note) + '</textarea>');
      var has = DB.days[n.date] && DB.days[n.date].noTrade;
      return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trNodSave">Enregistrer le jour sans trade</button>' + (has ? '<button type="button" class="btn danger" data-a="trNodDel">Supprimer</button>' : '') + '</div>';
    }
    h += secHd('Captures') + picsHtml();
    var syms = {}; DB.trades.forEach(function (t) { syms[String(t.sym || '').toUpperCase()] = 1; });
    h += '<datalist id="trsyms">' + Object.keys(syms).sort().map(function (s) { return '<option value="' + attr(s) + '">'; }).join('') + '</datalist>';
    h += secHd('Infos du trade') + '<div class="tx-g2">' + fld('Symbole', inp('sym', d.sym, { ph: 'MNQ, SPY…', cap: 'characters', list: 'trsyms', af: !edit })) + fld('Date', inp('date', d.date, { type: 'date' })) + '</div>';
    h += '<div class="tx-g2">' + fld('Classe d’actif', '<select data-c="trf" data-f="asset">' + C.ASSETS.map(function (a) { return '<option' + (d.asset === a ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select>') + fld('Type de trade', '<select data-c="trf" data-f="type"><option value="">—</option>' + C.TYPES.map(function (a) { return '<option value="' + a[0] + '"' + (d.type === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select>') + '</div>' + closeHtml();
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Sens</b></div>' + one('dir', [['long', 'Achat'], ['short', 'Vente']], d.dir, { seg: 1 }) + '</div>';
    h += '<div class="tx-lb" id="trsess"><div class="tx-lbh"><b>Session</b></div><div class="tx-g2">' + fld('Heure d’entrée', inp('time', d.time, { type: 'time', step: '1' })) + '<span></span></div>' + one('session', C.SESSIONS, d.session, { no: 1 }) + '<p class="tiny muted" id="trsn">' + esc(sessNoteText(d)) + '</p></div>';
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Plan respecté</b></div>' + one('followed', [['yes', 'Oui'], ['no', 'Non']], d.followed, { seg: 1, no: 1 }) + '</div>' + accBlock();
    h += secHd('Exécution') + '<div class="tx-g2">' + fld('Prix d’entrée', inp('entry', d.entry, { mode: 'decimal' })) + fld('Prix de sortie', inp('exit', d.exit, { mode: 'decimal' })) + fld('Stop loss', inp('sl', d.sl, { mode: 'decimal' })) + fld('Cible', inp('tp', d.tp, { mode: 'decimal' })) + '</div>';
    h += '<div class="tx-g2">' + sgnField('P&L réalisé', 'pnl', d.pnl, '+500 ou -200') + fld('Taille / quantité', inp('size', d.size, { mode: 'decimal' })) + fld('R:R prévu', inp('plannedRR', d.plannedRR, { mode: 'decimal', ph: 'Ex. 2' })) +
      fld('R:R réalisé', '<span class="tx-sgn">' + inp('rr', d.rr, { mode: 'decimal', id: 'trrr', ph: 'Ex. 2,5' }) + '<button type="button" class="chip" data-a="trSign" data-f="rr" aria-label="Changer le signe">±</button></span>') + fld('Heure de sortie', inp('exitTime', d.exitTime, { type: 'time', step: '1' })) + '<span></span></div>';
    h += rowsHtml('partials', 'Sorties partielles', ROWC.partials) + rowsHtml('addons', 'Ajouts à la position', ROWC.addons);
    h += '<div class="tx-g2">' + fld('MAE (facultatif)', inp('mae', d.mae, { mode: 'decimal', ph: 'Contre vous' })) + fld('MFE (facultatif)', inp('mfe', d.mfe, { mode: 'decimal', ph: 'En votre faveur' })) + '</div>' + listBlock('exit');
    if (sh.mode === 'adv') {
      h += '<div class="tx-advh"><span class="tx-cap">Avancé</span></div>';
      if (SEC.playbook) h += '<div class="card tx-ac">' + secHd('Playbook') + listBlock('playbook', 'Type de setup') + '</div>';
      if (SEC.liq) h += '<div class="card tx-ac">' + secHd('Cible de liquidité') + '<p class="small muted">Qu’est-ce que ce trade visait ? L’aimant vers lequel il a été construit.</p>' + listBlock('liq', 'Cible') + '</div>';
      if (SEC.breakdown) h += '<div class="card tx-ac">' + secHd('Détail du setup') + listBlock('conf') + listBlock('confirm') + listBlock('bonus') + '</div>';
      if (SEC.postloss) h += '<div class="card tx-ac">' + secHd('Entrée après une perte') + '<p class="small muted">Trade de revanche ?</p>' + one('postLoss', [['no', 'Pas de revanche'], ['revenge', 'Trade de revanche']], d.postLoss, { seg: 1, no: 1 }) + '</div>';
      if (SEC.emotions) h += '<div class="card tx-ac">' + secHd('Émotions et psychologie') + listBlock('pos') + listBlock('neg') + '</div>';
      if (SEC.perf) h += '<div class="card tx-ac">' + secHd('Performance') + '<div class="tx-lbh"><b>Note du trade</b></div>' + one('grade', C.GRADES.map(function (g) { return [g, g]; }), d.grade, { no: 1 }) + '</div>';
      if (SEC.notes) h += '<div class="card tx-ac">' + secHd('Notes') + area('notes', d.notes, 'Expliquez votre trade, l’entrée, ce que vous avez appris. Qu’est-ce qui s’est passé ? Qu’avez-vous bien fait ? Que feriez-vous autrement ?', 5) + '</div>';
    }
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trSave">Enregistrer le trade</button>' + (edit ? '<button type="button" class="btn danger" data-a="trDelSheet">Supprimer</button>' : '') + '</div>';
  };
  I.trnd = function (el) { var sh = tx.sh; if (!sh || !sh.nd) return; sh.nd[el.dataset.f] = el.value; if (el.dataset.f === 'date') paint(true); };
  A.trNodR = function (el) { var a = tx.sh.nd.reasons, v = el.dataset.v, i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); el.classList.toggle('on', i < 0); };
  A.trNodSave = function () {
    var n = tx.sh.nd; if (!/^\d{4}-\d{2}-\d{2}$/.test(n.date)) { App.toast('Choisissez une date'); return; }
    var day = DB.days[n.date] || (DB.days[n.date] = {}); day.noTrade = { note: n.note.trim(), reasons: n.reasons.slice(), at: Date.now() };
    tx.sh.saved = true; Tx.closeSheet(true); Tx.commit(); App.toast('Jour sans trade enregistré');
  };
  A.trNodDel = function () {
    var n = tx.sh.nd, day = DB.days[n.date], old = day && day.noTrade; if (!old) return;
    delete day.noTrade; if (!Object.keys(day).length) delete DB.days[n.date];
    Tx.closeSheet(true); Tx.commit(); App.toast('Jour sans trade supprimé', function () { (DB.days[n.date] = DB.days[n.date] || {}).noTrade = old; Tx.commit(); });
  };

  /* construit le trade à partir du formulaire ; renvoie { t } ou { err } */
  function build(sh) {
    var d = sh.d, base = sh.id ? Tx.tr(sh.id) : null, t = base ? C.clone(base) : { id: C.uid(), created: Date.now() };
    var sym = d.sym.trim().toUpperCase();
    if (!sym) return { err: 'Indiquez le symbole', f: 'sym' };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return { err: 'Choisissez la date', f: 'date' };
    var pnl = pm(d.pnl); if (isNaN(pnl)) return { err: 'Indiquez le P&L (ex. +500 ou -200)', f: 'pnl' };
    if (d.cl && d.closeDate && d.closeDate < d.date) return { err: 'La date de sortie précède la date d’entrée', f: 'closeDate' };
    t.sym = sym; t.date = d.date; t.pnl = pnl; t.dir = d.dir === 'short' ? 'short' : 'long'; t.asset = d.asset; t.name = d.name.trim();
    if (d.type) t.type = d.type; else delete t.type;
    if (d.session) t.session = d.session; else delete t.session;
    t.account = d.account || ''; if (!t.account) delete t.account;
    t.time = d.time || ''; if (!t.time) delete t.time; t.exitTime = d.exitTime || ''; if (!t.exitTime) delete t.exitTime;
    if (d.cl && d.closeDate && d.closeDate !== d.date) t.closeDate = d.closeDate; else delete t.closeDate;
    if (d.followed === 'yes') t.followed = true; else if (d.followed === 'no') t.followed = false; else delete t.followed;
    ['entry', 'exit', 'sl', 'tp', 'size', 'plannedRR', 'rr', 'mae', 'mfe'].forEach(function (k) { var v = pm(d[k]); if (isNaN(v)) delete t[k]; else t[k] = (k === 'mae' || k === 'mfe') ? Math.abs(v) : v; });
    var prt = d.partials.map(function (r) { var o = { price: pm(r.price), size: pm(r.size), pnl: pm(r.pnl) }; Object.keys(o).forEach(function (k) { if (isNaN(o[k])) delete o[k]; }); return o; }).filter(function (o) { return Object.keys(o).length; });
    var adn = d.addons.map(function (r) { var o = { price: pm(r.price), size: pm(r.size) }; Object.keys(o).forEach(function (k) { if (isNaN(o[k])) delete o[k]; }); return o; }).filter(function (o) { return Object.keys(o).length; });
    if (prt.length) t.partials = prt; else delete t.partials; if (adn.length) t.addons = adn; else delete t.addons;
    ['exitReason', 'playbook', 'liq', 'conf', 'confirm', 'bonus', 'pos', 'neg', 'pics'].forEach(function (k) { if (d[k].length) t[k] = d[k].slice(); else delete t[k]; });
    if (d.postLoss) t.postLoss = d.postLoss; else delete t.postLoss;
    if (d.grade) t.grade = d.grade; else delete t.grade;
    if (d.notes.trim()) t.notes = d.notes.trim(); else delete t.notes;
    return { t: t };
  }
  A.trSave = function () {
    var sh = tx.sh; if (!sh) return;
    var r = build(sh);
    if (r.err) { App.toast(r.err); var el = document.querySelector('#txs [data-f="' + r.f + '"]'); if (el) { el.scrollIntoView({ block: 'center' }); try { el.focus(); } catch (e) {} } return; }
    var t = r.t, i = -1; DB.trades.forEach(function (x, k) { if (x.id === t.id) i = k; });
    if (i >= 0) DB.trades[i] = t; else DB.trades.push(t);
    var L = DB.settings.last || (DB.settings.last = {}); L.asset = t.asset; L.type = t.type || ''; L.account = t.account || '';
    sh.saved = true; (sh.removed || []).forEach(function (x) { Img.del(x); });
    var wasEdit = !!sh.id; tx.q = ''; Tx.closeSheet(true); Tx.commit();
    App.toast(wasEdit ? 'Trade mis à jour' : 'Trade enregistré');
  };
  A.trDelSheet = function () {
    var sh = tx.sh, id = sh && sh.id; if (!id) return;
    sh.saved = false; var rm = Tx.removeTrade(id); Tx.closeSheet(true); App.render();
    if (rm) App.toast('Trade supprimé', function () { DB.trades.splice(Math.min(rm.i, DB.trades.length), 0, rm.t); Tx.commit(); });
  };

  /* ---------- ajout rapide ---------- */
  Tx.openQuick = function () { Tx.openSheet({ k: 'quick', d: { sym: '', date: D.today(), dir: 'long', pnl: '', rr: '', grade: '', notes: '' }, bg: true }); };
  A.trQuick = Tx.openQuick;
  RENDER.quick = function (sh) {
    var d = sh.d, syms = {}; DB.trades.forEach(function (t) { syms[String(t.sym || '').toUpperCase()] = 1; });
    return head('Journal', 'Ajout rapide') + '<datalist id="trsyms">' + Object.keys(syms).sort().map(function (s) { return '<option value="' + attr(s) + '">'; }).join('') + '</datalist>' +
      '<div class="tx-g2">' + fld('Symbole', inp('sym', d.sym, { ph: 'MNQ, SPY…', cap: 'characters', list: 'trsyms', af: 1 })) + fld('Date', inp('date', d.date, { type: 'date' })) + '</div>' +
      '<div class="tx-lb"><div class="tx-lbh"><b>Sens</b></div>' + one('dir', [['long', 'Achat'], ['short', 'Vente']], d.dir, { seg: 1 }) + '</div>' +
      '<div class="tx-g2">' + sgnField('P&L', 'pnl', d.pnl, '+500 ou -200') + fld('R réalisé (facultatif)', '<span class="tx-sgn">' + inp('rr', d.rr, { mode: 'decimal', ph: 'Ex. 2,5' }) + '<button type="button" class="chip" data-a="trSign" data-f="rr" aria-label="Changer le signe">±</button></span>') + '</div>' +
      '<div class="tx-lb"><div class="tx-lbh"><b>Note du trade</b></div>' + one('grade', C.GRADES.map(function (g) { return [g, g]; }), d.grade, { no: 1 }) + '</div>' +
      fld('Une ligne', inp('notes', d.notes, { ph: 'Ce que je retiens' })) + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trQuickSave">Enregistrer</button></div>';
  };
  A.trQuickSave = function () {
    var d = tx.sh.d, sym = d.sym.trim().toUpperCase(), pnl = pm(d.pnl);
    if (!sym) { App.toast('Indiquez le symbole'); return; } if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) { App.toast('Choisissez la date'); return; } if (isNaN(pnl)) { App.toast('Indiquez le P&L (ex. +500 ou -200)'); return; }
    var L = DB.settings.last || {}, t = { id: C.uid(), created: Date.now(), date: d.date, sym: sym, dir: d.dir === 'short' ? 'short' : 'long', pnl: pnl, asset: L.asset || C.ASSETS[0], src: 'quick' };
    if (L.type) t.type = L.type; var rr = pm(d.rr); if (!isNaN(rr)) t.rr = rr; if (d.grade) t.grade = d.grade; if (d.notes.trim()) t.notes = d.notes.trim();
    DB.trades.push(t); Tx.closeSheet(true); Tx.commit(); App.toast('Trade enregistré');
  };

  /* ---------- plan et bilan d'une journée ---------- */
  Tx.openPlan = function (date) { var day = DB.days[date] || {}, p = day.plan || {}; Tx.openSheet({ k: 'plan', date: date, d: { bias: p.bias || '', text: p.text || '', levels: p.levels || '', risk: S_(p.risk), maxT: S_(p.maxT), setups: (p.setups || []).slice(), rules: p.rules || '' }, bg: false }); };
  A.trPlan = function (el) { Tx.openPlan(el.dataset.d || D.today()); };
  RENDER.plan = function (sh) {
    var d = sh.d, adv = DB.settings.dmode === 'adv', has = DB.days[sh.date] && DB.days[sh.date].plan;
    var h = head('Plan', esc(cap(Tx.dMid(sh.date))), '<div class="seg tx-dm2"><button type="button" class="' + (!adv ? 'on' : '') + '" data-a="trDMode2" data-v="basic">Simple</button><button type="button" class="' + (adv ? 'on' : '') + '" data-a="trDMode2" data-v="adv">Avancé</button></div>');
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Biais du jour</b></div>' + one('bias', [['up', 'Haussier'], ['down', 'Baissier'], ['flat', 'Neutre']], d.bias, { seg: 1, no: 1 }) + '</div>';
    h += fld('Mon plan', area('text', d.text, 'Ce que je cherche, où je prends position, ce que je laisse passer.', 4));
    if (adv) {
      h += fld('Niveaux clés', inp('levels', d.levels, { ph: 'Ex. 21 050, 21 120' })) + '<div class="tx-g2">' + fld('Risque max du jour', inp('risk', d.risk, { mode: 'decimal', ph: DB.settings.cur || '$' })) + fld('Trades max', inp('maxT', d.maxT, { mode: 'numeric', ph: 'Ex. 3' })) + '</div>';
      h += '<div class="tx-lb"><div class="tx-lbh"><b>Setups visés</b></div><div class="tx-chips tx-grp">' + (DB.lists.playbook || []).map(function (x) { return '<button type="button" class="chip tx-c' + (d.setups.indexOf(x) >= 0 ? ' on' : '') + '" data-a="trChip" data-f="setups" data-v="' + attr(x) + '">' + esc(x) + '</button>'; }).join('') + '</div></div>';
      h += fld('Règles du jour', area('rules', d.rules, 'Mes règles : pas de trade après 2 pertes, stop obligatoire…', 3));
    }
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trPlanSave">Enregistrer le plan</button>' + (has ? '<button type="button" class="btn danger" data-a="trPlanDel">Supprimer</button>' : '') + '</div>';
  };
  A.trDMode2 = function (el) { DB.settings.dmode = el.dataset.v; Tx.save(); paint(true); };
  A.trPlanSave = function () {
    var sh = tx.sh, d = sh.d;
    if (!d.bias && !d.text.trim() && !d.levels.trim() && !d.rules.trim() && !d.setups.length) { App.toast('Écrivez au moins une ligne ou choisissez un biais'); return; }
    var p = { at: Date.now() }; if (d.bias) p.bias = d.bias; if (d.text.trim()) p.text = d.text.trim(); if (d.levels.trim()) p.levels = d.levels.trim();
    var rk = pm(d.risk); if (!isNaN(rk) && rk > 0) p.risk = rk; var mt = pm(d.maxT); if (!isNaN(mt) && mt > 0) p.maxT = Math.round(mt); if (d.setups.length) p.setups = d.setups.slice(); if (d.rules.trim()) p.rules = d.rules.trim();
    (DB.days[sh.date] = DB.days[sh.date] || {}).plan = p; Tx.closeSheet(true); Tx.commit(); App.toast('Plan enregistré');
  };
  A.trPlanDel = function () {
    var sh = tx.sh, day = DB.days[sh.date], old = day && day.plan; if (!old) return; var date = sh.date;
    delete day.plan; if (!Object.keys(day).length) delete DB.days[date]; Tx.closeSheet(true); Tx.commit();
    App.toast('Plan supprimé', function () { (DB.days[date] = DB.days[date] || {}).plan = old; Tx.commit(); });
  };
  Tx.openReview = function (date) {
    var day = DB.days[date] || {}, r = day.review || {};
    Tx.openSheet({ k: 'review', date: date, d: { score: r.score == null ? '' : String(r.score), rules: { plan: r.rules && r.rules.plan != null ? (r.rules.plan ? 'yes' : 'no') : '', risk: r.rules && r.rules.risk != null ? (r.rules.risk ? 'yes' : 'no') : '', revenge: r.rules && r.rules.revenge != null ? (r.rules.revenge ? 'yes' : 'no') : '' }, well: r.well || '', improve: r.improve || '', feel: r.feel || '', mood: r.mood == null ? '' : String(r.mood) } });
  };
  A.trReview = function (el) { Tx.openReview(el.dataset.d || D.today()); };
  var RULES = [['plan', 'Plan respecté'], ['risk', 'Risque respecté'], ['revenge', 'Pas de trade de revanche']];
  A.trRule = function (el) { var sh = tx.sh, k = el.dataset.k, v = el.dataset.v; sh.d.rules[k] = sh.d.rules[k] === v ? '' : v; [].forEach.call(el.parentNode.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.dataset.v === sh.d.rules[k]); }); };
  RENDER.review = function (sh) {
    var d = sh.d, adv = DB.settings.dmode === 'adv', has = DB.days[sh.date] && DB.days[sh.date].review, tn = C.dayMap(DB.trades)[sh.date];
    var h = head('Bilan', esc(cap(Tx.dMid(sh.date))), '<div class="seg tx-dm2"><button type="button" class="' + (!adv ? 'on' : '') + '" data-a="trDMode2" data-v="basic">Simple</button><button type="button" class="' + (adv ? 'on' : '') + '" data-a="trDMode2" data-v="adv">Avancé</button></div>');
    h += '<p class="small muted">' + (tn ? tn.n + ' trade' + (tn.n > 1 ? 's' : '') + ' · <span class="' + cls(tn.pnl) + '">' + money(tn.pnl, { sign: true }) + '</span>' : 'Aucun trade ce jour-là') + '</p>';
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Note de la journée</b><span class="small muted">sur 10</span></div>' + one('score', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return [String(n), String(n)]; }), d.score, { no: 1 }) + '</div>';
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Règles</b></div>' + RULES.map(function (r) { return '<div class="tx-swr"><span>' + r[1] + '</span><div class="seg tx-yn"><button type="button" class="' + (d.rules[r[0]] === 'yes' ? 'on' : '') + '" data-a="trRule" data-k="' + r[0] + '" data-v="yes">Oui</button><button type="button" class="' + (d.rules[r[0]] === 'no' ? 'on' : '') + '" data-a="trRule" data-k="' + r[0] + '" data-v="no">Non</button></div></div>'; }).join('') + '</div>';
    h += fld('Ce qui a bien marché', area('well', d.well, 'Une ligne suffit.', 2)) + fld('À améliorer', area('improve', d.improve, 'Une ligne suffit.', 2));
    if (adv) h += fld('Ressenti', area('feel', d.feel, 'Comment vous êtes-vous senti pendant la séance ?', 3)) + '<div class="tx-lb"><div class="tx-lbh"><b>Humeur</b></div>' + one('mood', C.MOODS.map(function (m, i) { return [String(i + 1), m]; }), d.mood, { no: 1 }) + '</div>';
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trReviewSave">Enregistrer le bilan</button>' + (has ? '<button type="button" class="btn danger" data-a="trReviewDel">Supprimer</button>' : '') + '</div>';
  };
  A.trReviewSave = function () {
    var sh = tx.sh, d = sh.d, rules = {}; RULES.forEach(function (r) { if (d.rules[r[0]]) rules[r[0]] = d.rules[r[0]] === 'yes'; });
    if (!d.score && !Object.keys(rules).length && !d.well.trim() && !d.improve.trim() && !d.feel.trim() && !d.mood) { App.toast('Remplissez au moins la note ou une ligne'); return; }
    var r = { at: Date.now() }; if (d.score) r.score = +d.score; if (Object.keys(rules).length) r.rules = rules; if (d.well.trim()) r.well = d.well.trim(); if (d.improve.trim()) r.improve = d.improve.trim(); if (d.feel.trim()) r.feel = d.feel.trim(); if (d.mood) r.mood = +d.mood;
    (DB.days[sh.date] = DB.days[sh.date] || {}).review = r; Tx.closeSheet(true); Tx.commit(); App.toast('Bilan enregistré');
  };
  A.trReviewDel = function () {
    var sh = tx.sh, day = DB.days[sh.date], old = day && day.review; if (!old) return; var date = sh.date;
    delete day.review; if (!Object.keys(day).length) delete DB.days[date]; Tx.closeSheet(true); Tx.commit();
    App.toast('Bilan supprimé', function () { (DB.days[date] = DB.days[date] || {}).review = old; Tx.commit(); });
  };

  /* ---------- une journée ---------- */
  Tx.openDay = function (date) { Tx.openSheet({ k: 'day', date: date, bg: true }); };
  RENDER.day = function (sh) {
    var d = sh.date, day = DB.days[d] || {}, tr = C.sortDesc(DB.trades.filter(function (t) { return t.date === d; })), s = C.summary(tr), h = head(Tx.dMid(d).replace(/^./, function (c) { return c.toUpperCase(); }), esc(cap(dLong(d))));
    h += '<div class="tx-sts"><div class="tx-st"><span class="tx-cap">P&amp;L</span><b class="' + cls(s.pnl) + '">' + (tr.length ? money(s.pnl, { sign: true }) : '—') + '</b><span class="tiny muted">' + (tr.length ? s.n + ' trade' + (s.n > 1 ? 's' : '') : 'aucun trade') + '</span></div><div class="tx-st"><span class="tx-cap">Réussite</span><b>' + pct(s.wr) + '</b><span class="tiny muted">' + s.w + ' G · ' + s.l + ' P</span></div></div>';
    h += '<div class="tx-stp"><div><b>Plan</b>' + (day.plan && day.plan.at ? '<span class="small">' + esc(Tx.planSummary(day.plan)) + '</span>' : '<span class="small muted">Pas de plan écrit.</span>') + '</div><button type="button" class="btn small" data-a="trPlan" data-d="' + d + '">' + (day.plan && day.plan.at ? 'Modifier' : 'Écrire') + '</button></div>';
    var r = day.review;
    h += '<div class="tx-stp"><div><b>Bilan</b>' + (r && r.at ? '<span class="small">' + (r.score != null ? 'Noté ' + r.score + ' / 10' : 'Bilan enregistré') + (r.well ? ' · ' + esc(r.well) : '') + '</span>' + (r.improve ? '<span class="small muted">À améliorer : ' + esc(r.improve) + '</span>' : '') : '<span class="small muted">Pas de bilan.</span>') + '</div><button type="button" class="btn small" data-a="trReview" data-d="' + d + '">' + (r && r.at ? 'Modifier' : 'Faire le bilan') + '</button></div>';
    if (day.noTrade) h += '<div class="tx-stp"><div><b>Jour sans trade</b><span class="small muted">' + esc((day.noTrade.reasons || []).join(' · ') || day.noTrade.note || 'Noté') + '</span></div><button type="button" class="btn small" data-a="trNodOpen" data-d="' + d + '">Modifier</button></div>';
    h += '<div class="tx-sec"><h2>Trades</h2><button type="button" class="btn small primary" data-a="trAddOn" data-d="' + d + '">' + Ic('plus') + 'Ajouter</button></div>';
    h += tr.length ? '<div class="tx-gl list">' + tr.map(function (t) { return Tx.card(t, { forceList: 1 }); }).join('') + '</div>' : '<p class="small muted">Aucun trade ce jour-là.</p>';
    if (!tr.length && !day.noTrade) h += '<button type="button" class="btn" data-a="trNodOpen" data-d="' + d + '">Marquer comme jour sans trade</button>';
    return h;
  };
  A.trAddOn = function (el) { Tx.openTrade(null, { date: el.dataset.d }); };
  A.trNodOpen = function (el) { Tx.openTrade(null, { date: el.dataset.d, mode: 'nod' }); };

  /* ---------- semaine ---------- */
  Tx.openWeek = function (w) { var x = DB.weeks[w] || {}; Tx.openSheet({ k: 'week', w: w, d: { score: x.score == null ? '' : String(x.score), win: x.win || '', err: x.err || '', lesson: x.lesson || '', focus: x.focus || '' } }); };
  A.trWeek = function (el) { Tx.openWeek(el.dataset.w); };
  RENDER.week = function (sh) {
    var d = sh.d, r = Tx.weekRange(sh.w), s = Tx.weekStats(sh.w), has = DB.weeks[sh.w] && DB.weeks[sh.w].at, wt = DB.trades.filter(function (t) { return t.date >= r.from && t.date <= r.to; }), fk = wt.filter(function (t) { return t.followed != null; });
    var h = head('Réflexion de la semaine', 'Semaine ' + sh.w.slice(6) + ' · ' + dShort(r.from) + ' → ' + dShort(r.to));
    h += '<div class="tx-sts"><div class="tx-st"><span class="tx-cap">P&amp;L</span><b class="' + cls(s.pnl) + '">' + (s.n ? money(s.pnl, { sign: true }) : '—') + '</b><span class="tiny muted">' + s.n + ' trade' + (s.n > 1 ? 's' : '') + '</span></div><div class="tx-st"><span class="tx-cap">Plan respecté</span><b>' + (fk.length ? pct(fk.filter(function (t) { return t.followed; }).length / fk.length) : '—') + '</b><span class="tiny muted">réussite ' + pct(s.wr) + '</span></div></div>';
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Note de la semaine</b><span class="small muted">sur 10</span></div>' + one('score', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return [String(n), String(n)]; }), d.score, { no: 1 }) + '</div>';
    h += fld('Ce qui a bien marché', area('win', d.win, '', 3)) + fld('Erreurs à corriger', area('err', d.err, '', 3)) + fld('Leçon de la semaine', area('lesson', d.lesson, '', 3)) + fld('Priorité de la semaine prochaine', area('focus', d.focus, '', 2));
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trWeekSave">Enregistrer</button>' + (has ? '<button type="button" class="btn danger" data-a="trWeekDel">Supprimer</button>' : '') + '</div>';
  };
  A.trWeekSave = function () {
    var sh = tx.sh, d = sh.d;
    if (!d.score && !d.win.trim() && !d.err.trim() && !d.lesson.trim() && !d.focus.trim()) { App.toast('Écrivez au moins une ligne'); return; }
    var x = { at: Date.now() }; if (d.score) x.score = +d.score; ['win', 'err', 'lesson', 'focus'].forEach(function (k) { if (d[k].trim()) x[k] = d[k].trim(); });
    DB.weeks[sh.w] = x; Tx.closeSheet(true); Tx.commit(); App.toast('Réflexion enregistrée');
  };
  A.trWeekDel = function () { var sh = tx.sh, old = DB.weeks[sh.w], w = sh.w; if (!old) return; delete DB.weeks[w]; Tx.closeSheet(true); Tx.commit(); App.toast('Réflexion supprimée', function () { DB.weeks[w] = old; Tx.commit(); }); };

  /* ---------- objectifs ---------- */
  Tx.openGoal = function (id) {
    var g = id ? DB.goals.filter(function (x) { return x.id === id; })[0] : null;
    Tx.openSheet({ k: 'goal', id: g ? g.id : null, pt: 'up', added: [], removed: [], d: { title: g ? g.title : '', period: g ? g.period : 'month', target: g && g.target != null ? String(g.target) : '', why: g ? g.why || '' : '', pic: g && g.pic ? g.pic : '', steps: g ? (g.steps || []).map(function (s) { return { t: s.t, done: !!s.done }; }) : [], done: !!(g && g.done) } });
  };
  A.trGoal = function (el) { Tx.openGoal(el.dataset.id || null); };
  function stepsHtml() {
    var d = tx.sh.d;
    return '<div id="trsteps" class="tx-steps2">' + d.steps.map(function (s, i) { return '<div class="tx-row"><button type="button" class="tx-cb' + (s.done ? ' on' : '') + '" data-a="trStepTog" data-n="' + i + '" aria-label="Étape faite" aria-pressed="' + s.done + '">' + Ic('check') + '</button><input type="text" class="grow" value="' + attr(s.t) + '" data-i="trstep" data-n="' + i + '" maxlength="120" aria-label="Étape ' + (i + 1) + '" autocomplete="off"><button type="button" class="iconbtn" data-a="trStepDel" data-n="' + i + '" aria-label="Retirer">' + Ic('x') + '</button></div>'; }).join('') +
      '<span class="tx-addrow"><input class="tx-addin" type="text" maxlength="120" placeholder="Nouvelle étape" enterkeyhint="done" autocomplete="off"><button type="button" class="btn small primary" data-a="trStepAddOk">Ajouter</button></span></div>';
  }
  function repaintSteps() { var el = $('trsteps'); if (el) el.outerHTML = stepsHtml(); }
  I.trstep = function (el) { var s = tx.sh.d.steps[+el.dataset.n]; if (s) s.t = el.value; };
  A.trStepTog = function (el) { var s = tx.sh.d.steps[+el.dataset.n]; if (s) { s.done = !s.done; el.classList.toggle('on', s.done); el.setAttribute('aria-pressed', s.done); } };
  A.trStepDel = function (el) { tx.sh.d.steps.splice(+el.dataset.n, 1); repaintSteps(); };
  A.trStepAddOk = function (el) { var i = el.parentNode.querySelector('input'), v = (i.value || '').trim(); if (v) tx.sh.d.steps.push({ t: v.slice(0, 120), done: false }); repaintSteps(); var n = document.querySelector('#trsteps .tx-addin'); if (n) n.focus(); };
  RENDER.goal = function (sh) {
    var d = sh.d, edit = !!sh.id;
    var h = head('Objectifs', edit ? 'Modifier l’objectif' : 'Nouvel objectif');
    h += fld('Mon objectif', inp('title', d.title, { ph: 'Ex. Respecter mon plan sur 20 trades', af: !edit })) + '<div class="tx-lb"><div class="tx-lbh"><b>Période</b></div>' + one('period', [['week', 'Semaine'], ['month', 'Mois'], ['year', 'Année'], ['life', 'Vie']], d.period, { seg: 1 }) + '</div>';
    if (d.period !== 'life') h += fld('Objectif de P&L (facultatif)', inp('target', d.target, { mode: 'decimal', ph: 'Ex. 2000' }));
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Les étapes</b></div>' + stepsHtml() + '</div>';
    h += fld('Mon pourquoi', area('why', d.why, 'Ce que cet objectif change pour vous.', 3));
    h += '<div class="tx-lb"><div class="tx-lbh"><b>Une image de mon pourquoi</b></div>' + (d.pic ? '<div class="tx-pg one"><div class="tx-pt"><img alt="Mon pourquoi" ' + (String(d.pic).indexOf('idb:') === 0 ? 'data-img="' + attr(d.pic) + '"' : 'src="' + attr(d.pic) + '"') + '><button type="button" class="iconbtn" data-a="trGoalPicDel" aria-label="Retirer l’image">' + Ic('x') + '</button></div></div>' : '<label class="tx-drop"><input type="file" accept="image/*" hidden data-c="trGoalPic">' + Ic('image') + '<span>Choisir une image</span></label>') + '</div>';
    if (edit) h += '<div class="tx-swr"><span>Objectif atteint</span>' + sw(d.done, 'trGoalDone') + '</div>';
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trGoalSave">Enregistrer</button>' + (edit ? '<button type="button" class="btn danger" data-a="trGoalDel">Supprimer</button>' : '') + '</div>';
  };
  A.trGoalDone = function () { var d = tx.sh.d; d.done = !d.done; paint(true); };
  A.trGoalPicDel = function () { var sh = tx.sh, r = sh.d.pic; if (r) { if (sh.added.indexOf(r) >= 0) { Img.del(r); sh.added.splice(sh.added.indexOf(r), 1); } else sh.removed.push(r); } sh.d.pic = ''; paint(true); };
  I.trGoalPic = function (el) {
    var sh = tx.sh, f = el.files && el.files[0]; el.value = ''; if (!sh || !f) return;
    Img.fromFile(f).then(function (ref) { if (tx.sh === sh) { sh.d.pic = ref; sh.added.push(ref); paint(true); } else Img.del(ref); }).catch(function () { App.toast('Image impossible à ajouter'); });
  };
  A.trGoalSave = function () {
    var sh = tx.sh, d = sh.d, title = d.title.trim();
    if (!title) { App.toast('Donnez un titre à l’objectif'); return; }
    var g = sh.id ? DB.goals.filter(function (x) { return x.id === sh.id; })[0] : { id: C.uid(), created: Date.now() }; if (!g) return;
    g.title = title.slice(0, 120); g.period = d.period; var tg = pm(d.target); if (d.period !== 'life' && !isNaN(tg) && tg > 0) g.target = tg; else delete g.target;
    g.why = d.why.trim(); if (!g.why) delete g.why; g.steps = d.steps.filter(function (s) { return s.t.trim(); }).map(function (s) { return { t: s.t.trim(), done: !!s.done }; }); if (!g.steps.length) delete g.steps;
    if (d.pic) g.pic = d.pic; else delete g.pic; if (d.done) g.done = true; else delete g.done;
    if (!sh.id) DB.goals.push(g);
    sh.saved = true; (sh.removed || []).forEach(function (r) { Img.del(r); }); Tx.closeSheet(true); Tx.commit(); App.toast('Objectif enregistré');
  };
  A.trGoalDel = function () {
    var sh = tx.sh, i = -1; DB.goals.forEach(function (g, k) { if (g.id === sh.id) i = k; }); if (i < 0) return;
    var g = DB.goals.splice(i, 1)[0]; Tx.closeSheet(true); Tx.commit(); App.toast('Objectif supprimé', function () { DB.goals.splice(Math.min(i, DB.goals.length), 0, g); Tx.commit(); });
  };

  /* ---------- filtres ---------- */
  Tx.openFilters = function () { Tx.openSheet({ k: 'filters', d: C.clone(DB.settings.filters || {}), bg: true }); };
  A.trFilter = Tx.openFilters;
  var fchip = function (f, items, cur, multi) {
    return '<div class="tx-chips tx-grp">' + items.map(function (it) {
      var on = multi ? (cur[f] || []).indexOf(it[0]) >= 0 : (cur[f] || (f === 'range' ? 'all' : 'all')) === it[0];
      return '<button type="button" class="chip tx-c' + (on ? ' on' : '') + '" data-a="trFSet" data-f="' + f + '" data-v="' + attr(it[0]) + '" data-m="' + (multi ? 1 : 0) + '">' + esc(it[1]) + '</button>';
    }).join('') + '</div>';
  };
  RENDER.filters = function (sh) {
    var d = sh.d, syms = {}; DB.trades.forEach(function (t) { var s = String(t.sym || '').toUpperCase(); if (s) syms[s] = 1; });
    var fb = function (t, body) { return '<div class="tx-lb"><div class="tx-lbh"><b>' + t + '</b></div>' + body + '</div>'; };
    var h = head('Journal et analyses', 'Filtres');
    h += fb('Période', fchip('range', [['all', 'Tout'], ['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['month', 'Ce mois-ci'], ['year', 'Cette année'], ['custom', 'Personnalisée']], d, false));
    if (d.range === 'custom') h += '<div class="tx-g2">' + fld('Du', '<input type="date" data-i="trff" data-c="trff" data-f="from" value="' + attr(d.from || '') + '">') + fld('Au', '<input type="date" data-i="trff" data-c="trff" data-f="to" value="' + attr(d.to || '') + '">') + '</div>';
    h += fb('Résultat', fchip('result', [['w', 'Gagnant'], ['l', 'Perdant'], ['b', 'Équilibre']], d, true)) + fb('Sens', fchip('dir', [['all', 'Tous'], ['long', 'Achat'], ['short', 'Vente']], d, false));
    if (Object.keys(syms).length) h += fb('Symbole', fchip('sym', Object.keys(syms).sort().map(function (s) { return [s, s]; }), d, true));
    h += fb('Session', fchip('session', C.SESSIONS, d, true)) + fb('Type', fchip('type', C.TYPES, d, true));
    if (DB.accounts.length) h += fb('Compte', fchip('account', DB.accounts.map(function (a) { return [a.id, a.name]; }), d, true));
    h += fb('Note', fchip('grade', C.GRADES.map(function (g) { return [g, g]; }), d, true)) + fb('Plan respecté', fchip('followed', [['all', 'Tous'], ['yes', 'Oui'], ['no', 'Non'], ['na', 'Non renseigné']], d, false));
    return h + '<div class="tx-sh-ft"><button type="button" class="btn primary big" data-a="trFApply">Appliquer</button><button type="button" class="btn" data-a="trFClear">Réinitialiser</button></div>';
  };
  I.trff = function (el) { tx.sh.d[el.dataset.f] = el.value; };
  A.trFSet = function (el) {
    var d = tx.sh.d, f = el.dataset.f, v = el.dataset.v;
    if (el.dataset.m === '1') { var a = d[f] || (d[f] = []), i = a.indexOf(v); if (i >= 0) a.splice(i, 1); else a.push(v); if (!a.length) delete d[f]; el.classList.toggle('on', i < 0); }
    else { if (v === 'all') delete d[f]; else d[f] = v; [].forEach.call(el.parentNode.querySelectorAll('button'), function (b) { b.classList.toggle('on', (d[f] || 'all') === b.dataset.v); }); if (f === 'range') paint(true); }
  };
  A.trFApply = function () { var d = tx.sh.d; if (d.range === 'custom' && d.from && d.to && d.from > d.to) { App.toast('La date de début est après la date de fin'); return; } DB.settings.filters = d; Tx.closeSheet(true); Tx.commit(); };
  A.trFClear = function () { tx.sh.d = {}; paint(true); };

  /* ---------- fusion de trades ---------- */
  A.trMergeGo = function () {
    var ids = Object.keys(tx.sel), trs = ids.map(Tx.tr).filter(Boolean);
    if (trs.length < 2) { App.toast('Choisissez au moins 2 trades'); return; }
    var sym = String(trs[0].sym).toUpperCase(), dir = trs[0].dir;
    if (trs.some(function (t) { return String(t.sym).toUpperCase() !== sym || t.dir !== dir; })) { App.toast('Choisissez des trades du même symbole et du même sens'); return; }
    var asc = C.sortAsc(trs), first = asc[0], m = C.clone(first);
    m.id = C.uid(); m.created = Date.now(); m.pnl = trs.reduce(function (a, t) { return a + (+t.pnl || 0); }, 0);
    var szs = trs.map(function (t) { return t.size; }); if (szs.every(C.isNum)) m.size = szs.reduce(function (a, b) { return a + b; }, 0); else delete m.size;
    ['entry', 'exit'].forEach(function (k) {
      if (trs.every(function (t) { return C.isNum(t[k]) && C.isNum(t.size) && t.size > 0; })) { var tot = trs.reduce(function (a, t) { return a + t.size; }, 0); m[k] = Math.round(trs.reduce(function (a, t) { return a + t[k] * t.size; }, 0) / tot * 1e6) / 1e6; }
      else if (!C.isNum(m[k])) delete m[k];
    });
    var last = asc.slice().sort(function (a, b) { var x = (a.closeDate || a.date) + ' ' + (a.exitTime || ''), y = (b.closeDate || b.date) + ' ' + (b.exitTime || ''); return x < y ? -1 : x > y ? 1 : 0; }).pop();
    if (last.exitTime) m.exitTime = last.exitTime; else delete m.exitTime;
    if ((last.closeDate || last.date) !== m.date) m.closeDate = last.closeDate || last.date; else delete m.closeDate;
    ['playbook', 'liq', 'conf', 'confirm', 'bonus', 'exitReason', 'pos', 'neg', 'pics'].forEach(function (k) { var u = []; asc.forEach(function (t) { (t[k] || []).forEach(function (x) { if (u.indexOf(x) < 0) u.push(x); }); }); if (u.length) m[k] = u; else delete m[k]; });
    ['partials', 'addons'].forEach(function (k) { var u = []; asc.forEach(function (t) { (t[k] || []).forEach(function (x) { u.push(x); }); }); if (u.length) m[k] = u; else delete m[k]; });
    var notes = asc.map(function (t) { return (t.notes || '').trim(); }).filter(Boolean); if (notes.length) m.notes = notes.join('\n\n'); else delete m.notes;
    m.followed = asc.some(function (t) { return t.followed === false; }) ? false : (asc.every(function (t) { return t.followed === true; }) ? true : undefined); if (m.followed === undefined) delete m.followed;
    var rs = asc.map(C.R); if (rs.every(function (r) { return r != null; })) m.rr = Math.round(rs.reduce(function (a, b) { return a + b; }, 0) * 100) / 100; else delete m.rr;
    delete m.plannedRR; delete m.sl; delete m.tp; if (C.isNum(first.sl)) m.sl = first.sl; if (C.isNum(first.tp)) m.tp = first.tp;
    if (asc.some(function (t) { return t.account !== first.account; })) delete m.account;
    ['mae', 'mfe'].forEach(function (k) { var v = asc.map(function (t) { return t[k]; }).filter(C.isNum); if (v.length) m[k] = Math.max.apply(null, v); else delete m[k]; });
    delete m.src;
    var old = trs.map(function (t) { return { t: t, i: DB.trades.indexOf(t) }; }).sort(function (a, b) { return a.i - b.i; });
    DB.trades = DB.trades.filter(function (t) { return ids.indexOf(t.id) < 0; }); DB.trades.push(m);
    tx.merge = false; tx.sel = {}; Tx.commit();
    App.toast(trs.length + ' trades fusionnés', function () { DB.trades = DB.trades.filter(function (t) { return t.id !== m.id; }); old.forEach(function (o) { DB.trades.splice(Math.min(o.i, DB.trades.length), 0, o.t); }); Tx.commit(); });
  };

  /* ---------- analyse d'un trade (règles simples, sur l'appareil) ---------- */
  Tx.analyse = function (t) {
    var out = [], r = C.R(t), hold = C.hold(t), q = C.quality(t);
    if (t.followed === true) out.push(['good', 'Plan respecté.']); else if (t.followed === false) out.push(['bad', 'Plan non respecté : c’est la première chose à regarder.']); else out.push(['info', 'Le respect du plan n’est pas renseigné.']);
    if (C.isNum(t.sl)) out.push(['good', 'Stop défini : le risque était mesurable.']); else out.push(['warn', 'Pas de stop noté : impossible de mesurer le risque pris.']);
    if (r != null && C.isNum(t.plannedRR)) {
      if (r >= t.plannedRR) out.push(['good', 'R:R réalisé (' + rfmt(r, true) + ') au niveau du prévu (' + rfmt(t.plannedRR) + ').']);
      else if (r > 0) out.push(['warn', 'Sorti avant la cible : ' + rfmt(r, true) + ' réalisés pour ' + rfmt(t.plannedRR) + ' prévus.']);
      else out.push(['bad', 'Perte de ' + rfmt(Math.abs(r)) + ' pour ' + rfmt(t.plannedRR) + ' visés.']);
    } else if (r != null) out.push(['info', 'Résultat de ' + rfmt(r, true) + '.']);
    if (C.isNum(t.mfe) && t.mfe > 0) {
      if (t.pnl > 0) out.push(['info', 'Vous avez gardé ' + pct(Math.min(1, t.pnl / t.mfe)) + ' du mouvement favorable (' + money(t.mfe) + ').']);
      else out.push(['warn', 'Le trade a été en votre faveur de ' + money(t.mfe) + ' avant de se retourner.']);
    }
    if (C.isNum(t.mae) && t.mae > 0 && t.pnl < 0) out.push(['info', 'Excursion contre vous : ' + money(t.mae) + ' pour une perte de ' + money(Math.abs(t.pnl)) + '.']);
    if (hold != null) out.push(['info', 'Durée du trade : ' + C.fmtHold(hold) + '.']);
    if ((t.neg || []).length) out.push(['warn', 'Émotions négatives notées : ' + t.neg.join(', ') + '.']);
    if ((t.pos || []).length) out.push(['good', 'Atouts notés : ' + t.pos.join(', ') + '.']);
    if (t.postLoss === 'revenge') out.push(['bad', 'Trade de revanche après une perte.']);
    if (t.pnl < 0 && !(t.notes || '').trim()) out.push(['warn', 'Aucune note sur une perte : écrire ce qui s’est passé aide à corriger.']);
    return { items: out, q: q };
  };
  A.trAnalyse = function (el) { Tx.openSheet({ k: 'analyse', id: el.dataset.id, bg: true }); };
  RENDER.analyse = function (sh) {
    var t = Tx.tr(sh.id); if (!t) return head('Analyse', 'Trade introuvable');
    var a = Tx.analyse(t);
    return head('Analyse du trade', esc(t.sym) + ' · ' + esc(dShort(t.date))) + '<div class="tx-sts"><div class="tx-st"><span class="tx-cap">Résultat</span><b class="' + cls(t.pnl) + '">' + money(t.pnl, { sign: true }) + '</b><span class="tiny muted">' + rfmt(C.R(t), true) + '</span></div><div class="tx-st"><span class="tx-cap">Qualité</span><b>' + a.q + ' / 100</b><span class="tiny muted">' + C.qualityLabel(a.q) + '</span></div></div>' +
      '<div class="tx-an2">' + a.items.map(function (x) { return '<div class="tx-ai ' + x[0] + '"><i></i><span>' + esc(x[1]) + '</span></div>'; }).join('') + '</div><p class="tiny muted">Analyse calculée sur votre appareil à partir des champs renseignés. La qualité récompense le plan respecté, le stop, le R:R, la note, les atouts et les notes écrites.</p><div class="tx-sh-ft"><button type="button" class="btn" data-a="trOpenFromAn" data-id="' + t.id + '">Modifier le trade</button></div>';
  };
  A.trOpenFromAn = function (el) { Tx.closeSheet(true); Tx.openTrade(el.dataset.id); };
})();
