/* CalTracker — Journal de trading : onglet Journal (trades, journal quotidien, journal hebdomadaire) */
(function () {
  'use strict';
  var App = window.App, Tx = App && App.Trade; if (!Tx) return;
  var C = Tx.C, D = C.D, DB = Tx.DB, tx = Tx.tx, A = App.A, I = App.I, esc = App.esc, Ic = window.Icons, $ = App.$;
  var money = Tx.money, cls = Tx.cls, rfmt = Tx.rfmt, pct = Tx.pct, dShort = Tx.dShort, dLong = Tx.dLong, dMid = Tx.dMid, cap = Tx.cap, nfmt = Tx.nfmt;
  var attr = esc;

  /* ---------- carte de trade ---------- */
  var tg = function (c, t, extra) { return '<span class="tx-tg ' + c + '">' + (extra || '') + esc(t) + '</span>'; };
  Tx.card = function (t, o) {
    o = o || {};
    var r = C.R(t), res = C.result(t), q = C.quality(t), hold = C.hold(t), ac = Tx.acc(t.account);
    var avatar = '<span class="tx-av">' + esc(String(t.sym || '?').slice(0, 4)) + (t.grade ? '<i class="tx-gr g' + t.grade.replace('+', 'p') + '">' + esc(t.grade) + '</i>' : '') + '</span>';
    if ((DB.settings.grid === 'list' || o.forceList) && !o.full) {
      return '<article class="tx-tc list ' + res + (tx.sel[t.id] ? ' sel' : '') + '" data-a="' + (tx.merge ? 'trSel' : 'trOpen') + '" data-id="' + t.id + '" tabindex="0">' + (tx.merge ? '<i class="tx-ck">' + Ic('check') + '</i>' : '') + avatar +
        '<span class="grow"><b>' + esc(t.sym) + '</b> <span class="tx-dir ' + t.dir + '">' + Ic(t.dir === 'short' ? 'arrow-down-right' : 'arrow-up-right') + (t.dir === 'short' ? 'Vente' : 'Achat') + '</span><span class="tiny muted">' + esc(t.time || '') + (t.session && t.session !== 'none' ? ' · ' + esc(Tx.sessName(t.session)) : '') + '</span></span>' +
        '<span class="tx-pnl"><b class="' + cls(t.pnl) + '">' + money(t.pnl, { sign: true }) + '</b>' + (r != null ? '<small>' + rfmt(r, true) + '</small>' : '') + '</span></article>';
    }
    var chips = '';
    if (ac) chips += tg('b', ac.name, Ic('wallet'));
    if (t.type) chips += tg('', Tx.typeName(t.type), '<i class="dt g"></i>');
    if (t.session && t.session !== 'none') chips += tg('', Tx.sessName(t.session), Ic('clock'));
    if ((t.partials || []).length) chips += tg('', t.partials.length + (t.partials.length > 1 ? ' partiels' : ' partiel'));
    if ((t.addons || []).length) chips += tg('', t.addons.length + (t.addons.length > 1 ? ' ajouts' : ' ajout'));
    if (t.followed === false) chips += tg('r', 'Plan non respecté');
    var tags = '';
    (t.conf || []).forEach(function (x) { tags += tg('', x, '<i class="dt p"></i>'); });
    (t.confirm || []).forEach(function (x) { tags += tg('', x, '<i class="dt b"></i>'); });
    (t.bonus || []).concat(t.liq || []).forEach(function (x) { tags += tg('', x, '<i class="dt o"></i>'); });
    var emo = '';
    (t.pos || []).forEach(function (x) { emo += tg('g', x); }); (t.neg || []).forEach(function (x) { emo += tg('r', x); });
    var pic = (t.pics || [])[0], shot = pic ? '<div class="tx-shot"><img alt="Capture du graphique" ' + (String(pic).indexOf('idb:') === 0 ? 'data-img="' + attr(pic) + '"' : 'src="' + attr(pic) + '"') + '>' + ((t.pics || []).length > 1 ? '<span class="n">+' + ((t.pics || []).length - 1) + '</span>' : '') + '</div>' : '';
    var foot = [dShort(t.date) + (t.time ? ' · ' + t.time : ''), t.asset || '', hold != null ? C.fmtHold(hold) : ''].filter(Boolean).join(' · ');
    return '<article class="tx-tc ' + res + (tx.sel[t.id] ? ' sel' : '') + '" data-a="' + (tx.merge ? 'trSel' : 'trOpen') + '" data-id="' + t.id + '" tabindex="0">' + (tx.merge ? '<i class="tx-ck">' + Ic('check') + '</i>' : '') +
      '<div class="tx-th">' + avatar + '<div class="grow"><b class="tx-sym">' + esc(t.sym) + '</b> <span class="tx-dir ' + t.dir + '">' + Ic(t.dir === 'short' ? 'arrow-down-right' : 'arrow-up-right') + (t.dir === 'short' ? 'Vente' : 'Achat') + '</span>' + (t.name ? '<span class="small muted tx-nm">' + esc(t.name) + '</span>' : '') + '</div>' +
      '<button class="iconbtn tx-mini" data-a="trShare" data-id="' + t.id + '" aria-label="Partager ce trade">' + Ic('share-2') + '</button>' +
      '<span class="tx-pnl"><b class="' + cls(t.pnl) + '">' + money(t.pnl, { sign: true }) + '</b>' + (r != null ? '<small class="' + cls(r) + '">' + rfmt(r, true) + '</small>' : '') + '</span></div>' +
      (chips ? '<div class="tx-chips">' + chips + '</div>' : '') +
      ((t.playbook || []).length ? '<div class="small tx-pb">' + esc(t.playbook.join(' · ')) + '</div>' : '') +
      (tags ? '<div class="tx-chips">' + tags + '</div>' : '') +
      (shot || '<div class="tx-shot none">Aucun graphique</div>') +
      (emo ? '<div class="tx-chips">' + emo + '</div>' : '') +
      '<div class="tx-tf"><span class="tiny muted">' + esc(foot) + '</span><span class="tx-q" title="Qualité du trade"><i style="width:' + q + '%"></i></span><span class="tiny muted">' + q + ' · ' + C.qualityLabel(q) + '</span></div>' +
      '<div class="tx-ta"><button class="tx-link" data-a="trAnalyse" data-id="' + t.id + '">' + Ic('sparkles') + 'Analyser</button><span class="tx-out ' + res + '">' + (res === 'w' ? 'Gagnant' : res === 'l' ? 'Perdant' : 'Équilibre') + '</span><span class="grow"></span>' +
      '<button class="iconbtn tx-mini" data-a="trDup" data-id="' + t.id + '" aria-label="Dupliquer">' + Ic('copy') + '</button><button class="iconbtn tx-mini" data-a="trDel" data-id="' + t.id + '" aria-label="Supprimer">' + Ic('trash-2') + '</button></div></article>';
  };

  /* ---------- liste des trades ---------- */
  function listArgs() { var f = {}; var src = DB.settings.filters || {}; Object.keys(src).forEach(function (k) { f[k] = src[k]; }); f.q = tx.q; return f; }
  Tx.listHtml = function () {
    var all = DB.trades, tr = C.sortDesc(C.applyFilters(all, listArgs()));
    if (!all.length) return '<div class="card tx-empty"><div class="tx-ei">' + Ic('book-open') + '</div><b>Aucun trade pour l’instant</b><p class="small muted">Enregistrez votre premier trade en quelques secondes, ou importez un CSV.</p><div class="row gap-s"><button class="btn primary" data-a="trAdd">' + Ic('plus') + 'Ajouter un trade</button><button class="btn" data-a="trQuick">Ajout rapide</button></div></div>';
    if (!tr.length) return '<div class="card tx-empty"><b>Aucun trade ne correspond</b><p class="small muted">Essayez d’autres filtres ou une autre recherche.</p><button class="btn" data-a="trFReset">Réinitialiser les filtres</button></div>';
    var h = '', last = '', open = false;
    tr.forEach(function (t) {
      if (t.date !== last) {
        if (open) h += '</div>';
        var n = tr.filter(function (x) { return x.date === t.date; }).length, dp = tr.filter(function (x) { return x.date === t.date; }).reduce(function (a, x) { return a + (+x.pnl || 0); }, 0);
        h += '<div class="tx-gh"><div><b>' + esc(cap(dLong(t.date))) + '</b><span class="small muted">' + n + ' trade' + (n > 1 ? 's' : '') + ' · <span class="' + cls(dp) + '">' + money(dp, { sign: true }) + '</span></span></div><button class="iconbtn tx-mini" data-a="trShareDay" data-d="' + t.date + '" aria-label="Partager la journée">' + Ic('share-2') + '</button></div><div class="tx-gl' + (DB.settings.grid === 'list' ? ' list' : '') + '">';
        last = t.date; open = true;
      }
      h += Tx.card(t);
    });
    return h + (open ? '</div>' : '');
  };
  Tx.repaintList = function () { var el = $('txlist'); if (el) { el.innerHTML = Tx.listHtml(); Tx.Img.hydrate(el); } var mb = $('txmbar'); if (mb) mb.outerHTML = mergeBar(); else if (tx.merge) { var v = $('view'); if (v) v.insertAdjacentHTML('beforeend', mergeBar()); } };
  function mergeBar() {
    if (!tx.merge) return '<div id="txmbar" hidden></div>';
    var n = Object.keys(tx.sel).length;
    return '<div id="txmbar" class="tx-mbar"><span>' + n + ' sélectionné' + (n > 1 ? 's' : '') + '</span><button class="btn primary small" data-a="trMergeGo"' + (n < 2 ? ' disabled' : '') + '>' + Ic('git-merge') + 'Fusionner</button><button class="btn small" data-a="trMergeMode">Annuler</button></div>';
  }
  function statTile(l, v, sub, c) { return '<div class="tx-st"><span class="tx-cap">' + l + '</span><b class="' + (c || '') + '">' + v + '</b>' + (sub ? '<span class="tiny muted">' + sub + '</span>' : '') + '</div>'; }
  function tradesMode() {
    var tr = Tx.filtered(), s = C.summary(tr), fc = C.filterCount(DB.settings.filters);
    var h = '<div class="tx-sts">' + statTile('P&amp;L total', money(s.pnl, { sign: true }), s.n + ' trade' + (s.n > 1 ? 's' : ''), cls(s.pnl)) + statTile('Réussite', pct(s.wr), s.w + ' G · ' + s.l + ' P' + (s.be ? ' · ' + s.be + ' éq.' : '')) +
      statTile('R gagnant moyen', rfmt(s.avgWinR), 'Profit factor ' + Tx.pfmt(s.pf)) + statTile('Gain / perte', s.ratio == null ? '—' : nfmt(s.ratio, 1) + ' : 1', (s.w ? money(s.avgW) : '—') + ' / ' + (s.l ? money(-s.avgL) : '—')) + '</div>';
    h += '<div class="tx-tools"><button class="chip' + (fc ? ' on' : '') + '" data-a="trFilter">' + Ic('filter') + 'Filtres' + (fc ? ' · ' + fc : '') + '</button><button class="chip' + (tx.merge ? ' on' : '') + '" data-a="trMergeMode">' + Ic('git-merge') + 'Fusionner</button><button class="chip" data-a="trCsv">' + Ic('file-text') + 'CSV</button>' +
      '<span class="grow"></span><div class="seg tx-vt"><button class="' + (DB.settings.grid !== 'list' ? 'on' : '') + '" data-a="trGrid" data-v="cards" aria-label="Cartes">' + Ic('layout-grid') + '</button><button class="' + (DB.settings.grid === 'list' ? 'on' : '') + '" data-a="trGrid" data-v="list" aria-label="Liste">' + Ic('list') + '</button></div></div>';
    h += '<label class="searchbox"><i>' + Ic('search') + '</i><input id="txq" type="search" data-i="trQ" placeholder="Symbole, setup…" value="' + attr(tx.q) + '" autocomplete="off" autocapitalize="off" enterkeyhint="search" aria-label="Rechercher un trade"></label>';
    return h + '<div id="txlist">' + Tx.listHtml() + '</div>' + mergeBar();
  }
  I.trQ = function (el) { tx.q = el.value; Tx.repaintList(); };

  /* ---------- journal quotidien ---------- */
  function nyState() {
    var d = new Date(), wd, h, m;
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d), o = {};
      parts.forEach(function (p) { o[p.type] = p.value; });
      wd = o.weekday; h = +o.hour; m = +o.minute;
    } catch (e) { return ''; }
    if (wd === 'Sat' || wd === 'Sun') return 'Marchés américains fermés (week-end)';
    var t = h * 60 + m;
    if (t < 570) return 'Séance de New York pas encore ouverte';
    if (t < 960) return 'Séance de New York en cours';
    return 'Séance de New York terminée';
  }
  function dotsOf(day) { var r = day && day.review && day.review.rules || {}; return ['plan', 'risk', 'revenge'].map(function (k) { return '<i class="' + (r[k] === true ? 'on' : r[k] === false ? 'off' : '') + '"></i>'; }).join(''); }
  function scoreRing(sc) { return sc == null ? '' : '<span class="tx-sr" style="--p:' + sc * 10 + '"><b>' + sc + '</b></span>'; }
  Tx.dayCard = function (d, dm, day, list) {
    var n = dm ? dm.n : 0, rv = day && day.review, nt = day && day.noTrade;
    return '<button class="tx-dc' + (list ? ' list' : '') + '" data-a="trDay" data-d="' + d + '"><span class="dd"><b>' + esc(cap(dMid(d))) + '</b>' + (nt && !n ? '<span class="tiny muted">Jour sans trade</span>' : '<span class="tiny muted">' + n + ' trade' + (n > 1 ? 's' : '') + (rv ? ' · règles <span class="tx-rd">' + dotsOf(day) + '</span>' : '') + '</span>') + '</span>' +
      '<span class="dr">' + (n ? '<b class="' + cls(dm.pnl) + '">' + money(dm.pnl, { sign: true }) + '</b>' : '<span></span>') + (rv && rv.score != null ? scoreRing(rv.score) : (day && day.plan && day.plan.at ? '<i class="tx-pd" title="Plan écrit">' + Ic('clipboard-list') + '</i>' : '')) + '</span></button>';
  };
  function calendar(dm) {
    var ym = tx.cal, first = ym + '-01', lead = D.wd(first), nd = D.daysIn(ym), tdy = D.today(), title = D.parse(first).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    var h = '<div class="card tx-cal"><div class="tx-sec in"><button class="iconbtn" data-a="trCalNav" data-n="-1" aria-label="Mois précédent">' + Ic('chevron-left') + '</button><h3>' + esc(cap(title)) + '</h3><button class="iconbtn" data-a="trCalNav" data-n="1" aria-label="Mois suivant">' + Ic('chevron-right') + '</button></div><div class="tx-cg">';
    ['L', 'M', 'M', 'J', 'V', 'S', 'D'].forEach(function (l) { h += '<span class="wd">' + l + '</span>'; });
    for (var i = 0; i < lead; i++) h += '<span></span>';
    var mx = 0; for (var k = 1; k <= nd; k++) { var q = dm[ym + '-' + (k < 10 ? '0' : '') + k]; if (q) mx = Math.max(mx, Math.abs(q.pnl)); }
    for (var dd = 1; dd <= nd; dd++) {
      var ds = ym + '-' + (dd < 10 ? '0' : '') + dd, x = dm[ds], day = DB.days[ds], a = x && mx ? 0.18 + 0.5 * Math.abs(x.pnl) / mx : 0;
      var c = x ? (x.pnl > 0 ? 'w' : x.pnl < 0 ? 'l' : 'b') : '';
      h += '<button class="tx-cd ' + c + (ds === tdy ? ' today' : '') + '" style="' + (x ? '--a:' + a.toFixed(2) : '') + '" data-a="trDay" data-d="' + ds + '" aria-label="' + attr(dMid(ds)) + '"><b>' + dd + '</b>' + (x && !DB.settings.hide ? '<i>' + (x.pnl < 0 ? '−' : '') + kshort(Math.abs(x.pnl)) + '</i>' : '') + (day && day.review && day.review.at ? '<em></em>' : '') + '</button>';
    }
    var ms = Object.keys(dm).filter(function (d) { return d.slice(0, 7) === ym; }).reduce(function (a, d) { return a + dm[d].pnl; }, 0);
    return h + '</div><p class="tiny muted tx-mt">Touchez un jour pour l’ouvrir. Un point : jour revu. · Mois : <b class="' + cls(ms) + '">' + money(ms, { sign: true }) + '</b></p></div>';
  }
  Tx.calendar = calendar;
  function kshort(v) { return v >= 10000 ? nfmt(v / 1000, 0) + 'k' : v >= 1000 ? nfmt(v / 1000, 1) + 'k' : nfmt(v, 0); }
  function weekdaysBack(n) { var out = [], d = D.today(); while (out.length < n) { if (D.wd(d) < 5) out.push(d); d = D.add(d, -1); } return out.reverse(); }
  function dayInsights(dm) {
    var rd = Object.keys(DB.days).filter(function (d) { return DB.days[d].review && DB.days[d].review.at; });
    var out = [], avg = function (a) { return a.length ? C.mean(a) : null; };
    if (rd.length < 3) return out;
    var money_ = function (v) { return money(v, { sign: true, force: false }); };
    var wp = rd.filter(function (d) { return dm[d] && DB.days[d].review.rules && DB.days[d].review.rules.plan === true; }), np = rd.filter(function (d) { return dm[d] && DB.days[d].review.rules && DB.days[d].review.rules.plan === false; });
    if (wp.length >= 2 && np.length >= 2) out.push({ t: 'Plan respecté : ' + money_(avg(wp.map(function (d) { return dm[d].pnl; }))) + ' par jour', d: 'Contre ' + money_(avg(np.map(function (d) { return dm[d].pnl; }))) + ' quand il ne l’est pas (' + wp.length + ' et ' + np.length + ' jours)' });
    var hi = rd.filter(function (d) { return dm[d] && DB.days[d].review.score >= 7; }), lo = rd.filter(function (d) { return dm[d] && DB.days[d].review.score != null && DB.days[d].review.score < 7; });
    if (hi.length >= 2 && lo.length >= 2) out.push({ t: 'Jours notés 7 ou plus : ' + money_(avg(hi.map(function (d) { return dm[d].pnl; }))) + ' par jour', d: 'Contre ' + money_(avg(lo.map(function (d) { return dm[d].pnl; }))) + ' pour les jours notés moins de 7' });
    var wpl = Object.keys(dm).filter(function (d) { return DB.days[d] && DB.days[d].plan && DB.days[d].plan.at; }), npl = Object.keys(dm).filter(function (d) { return !(DB.days[d] && DB.days[d].plan && DB.days[d].plan.at); });
    if (wpl.length >= 3 && npl.length >= 3) out.push({ t: 'Avec un plan écrit : ' + money_(avg(wpl.map(function (d) { return dm[d].pnl; }))) + ' par jour', d: 'Contre ' + money_(avg(npl.map(function (d) { return dm[d].pnl; }))) + ' sans plan (' + wpl.length + ' et ' + npl.length + ' jours)' });
    return out;
  }
  function dailyMode() {
    var tdy = D.today(), day = DB.days[tdy] || {}, dm = C.dayMap(DB.trades), tn = dm[tdy], dmode = DB.settings.dmode;
    var planDone = !!(day.plan && day.plan.at), revDone = !!(day.review && day.review.at);
    var h = '<div class="card tx-today"><span class="tx-cap">Aujourd’hui · ' + esc(D.parse(tdy).toLocaleDateString('fr-FR', { weekday: 'long' })) + '</span><h2>' + esc(D.parse(tdy).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })) + '</h2><p class="small muted">' + esc(nyState()) + '</p>' +
      '<div class="tx-tsf"><span class="tx-cap">Jusqu’ici</span><b class="' + cls(tn ? tn.pnl : 0) + '">' + (tn ? money(tn.pnl, { sign: true }) : money(0)) + '</b><span class="small muted">' + (tn ? tn.n + ' trade' + (tn.n > 1 ? 's' : '') : 'aucun trade') + '</span></div>' +
      '<div class="seg tx-dm"><button class="' + (dmode !== 'adv' ? 'on' : '') + '" data-a="trDMode" data-v="basic">Simple</button><button class="' + (dmode === 'adv' ? 'on' : '') + '" data-a="trDMode" data-v="adv">Avancé</button></div>' +
      '<div class="tx-steps"><span class="' + (planDone ? 'ok' : 'now') + '"><i>1</i>Plan</span><span class="' + (tn ? 'ok' : planDone ? 'now' : '') + '"><i>2</i>Trades</span><span class="' + (revDone ? 'ok' : tn ? 'now' : '') + '"><i>3</i>Bilan</span></div>';
    h += '<div class="tx-stp"><div><b>Plan</b>' + (planDone ? '<span class="small">' + esc(planSummary(day.plan)) + '</span>' : '<span class="small muted">Pas encore de plan pour aujourd’hui.</span>') + '</div><button class="btn small' + (planDone ? '' : ' primary') + '" data-a="trPlan" data-d="' + tdy + '">' + (planDone ? 'Modifier' : 'Ajouter le plan') + '</button></div>';
    h += '<div class="tx-stp"><div><b>Trades</b><span class="small muted">' + (tn ? tn.n + ' enregistré' + (tn.n > 1 ? 's' : '') + ' aujourd’hui' : 'Les trades du jour arrivent ici d’eux-mêmes.') + '</span></div><button class="btn small" data-a="trAdd">Ajouter un trade</button></div>';
    h += '<div class="tx-stp"><div><b>Bilan</b>' + (revDone ? '<span class="small">Noté ' + day.review.score + ' / 10</span>' : '<span class="small muted">Quatre appuis et trois lignes.</span>') + '</div><button class="btn small' + (revDone ? '' : (tn ? ' primary' : '')) + '" data-a="trReview" data-d="' + tdy + '">' + (revDone ? 'Modifier' : 'Faire le bilan') + '</button></div>';
    h += '</div>';
    /* jours passés */
    var days = {}; Object.keys(dm).forEach(function (d) { days[d] = 1; }); Object.keys(DB.days).forEach(function (d) { var x = DB.days[d]; if ((x.plan && x.plan.at) || (x.review && x.review.at) || x.noTrade) days[d] = 1; });
    delete days[tdy];
    var ds = Object.keys(days).sort().reverse();
    h += '<div class="tx-sec"><h2>Jours passés</h2><div class="seg tx-vt"><button class="' + (tx.dview !== 'list' ? 'on' : '') + '" data-a="trDView" data-v="cards" aria-label="Cartes">' + Ic('layout-grid') + '</button><button class="' + (tx.dview === 'list' ? 'on' : '') + '" data-a="trDView" data-v="list" aria-label="Liste">' + Ic('list') + '</button></div></div>';
    if (!ds.length) h += '<p class="small muted">Vos journées passées apparaîtront ici.</p>';
    else {
      var lm = '';
      ds.forEach(function (d) {
        var ym = d.slice(0, 7);
        if (ym !== lm) { if (lm) h += '</div>'; var cnt = ds.filter(function (x) { return x.slice(0, 7) === ym; }).length; h += '<div class="tx-mh">' + esc(cap(D.parse(d).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }))) + ' · ' + cnt + ' jour' + (cnt > 1 ? 's' : '') + '</div><div class="tx-dl' + (tx.dview === 'list' ? ' list' : '') + '">'; lm = ym; }
        h += Tx.dayCard(d, dm[d], DB.days[d], tx.dview === 'list');
      });
      h += '</div>';
    }
    /* série */
    var wds = weekdaysBack(14), lit = wds.map(function (d) { return C.dayDone(DB.days[d]); }), streak = 0;
    for (var i = lit.length - 1; i >= 0; i--) { if (lit[i]) streak++; else if (i === lit.length - 1) continue; else break; }
    var scores = Object.keys(DB.days).map(function (d) { return DB.days[d].review && DB.days[d].review.score; }).filter(function (x) { return C.isNum(x); });
    h += '<div class="card tx-streak"><div class="tx-sec in"><h3>Régularité</h3><span class="small muted">' + streak + ' jour' + (streak > 1 ? 's' : '') + ' de suite</span></div><div class="tx-dots">' + wds.map(function (d, i) { return '<i class="' + (lit[i] ? 'on' : '') + (d === tdy ? ' today' : '') + '" title="' + attr(dMid(d)) + '"></i>'; }).join('') + '</div><p class="tiny muted">Allumé : vous avez écrit un plan ou un bilan. 14 derniers jours de bourse.</p>' +
      '<div class="tx-avg"><span>Note moyenne des bilans</span><b>' + (scores.length ? nfmt(C.mean(scores), 1) + ' / 10' : '—') + '</b></div></div>';
    h += calendar(dm);
    var ins = dayInsights(dm);
    h += '<div class="card tx-ins"><div class="tx-sec in"><h3>Ce que disent vos journées</h3></div>' + (ins.length ? ins.map(function (x) { return '<div class="tx-in"><b>' + esc(x.t) + '</b><span class="small muted">' + esc(x.d) + '</span></div>'; }).join('') : '<p class="small muted">Écrivez des plans et des bilans sur quelques jours (au moins 3 bilans) : vos habitudes ressortiront ici.</p>') + '</div>';
    return h;
  }
  function planSummary(p) { var s = []; if (p.bias) s.push({ up: 'Biais haussier', down: 'Biais baissier', flat: 'Biais neutre' }[p.bias]); if (p.text) s.push(p.text); return s.join(' · ') || 'Plan enregistré'; }
  Tx.planSummary = planSummary;

  /* ---------- journal hebdomadaire ---------- */
  function weekRange(wk) {
    var y = +wk.slice(0, 4), w = +wk.slice(6), jan4 = new Date(y, 0, 4, 12), mon = new Date(jan4); mon.setDate(jan4.getDate() - ((jan4.getDay() + 6) % 7) + (w - 1) * 7);
    var m = D.str(mon); return { from: m, to: D.add(m, 6) };
  }
  Tx.weekRange = weekRange;
  Tx.weekStats = function (wk) { var r = weekRange(wk); return C.summary(DB.trades.filter(function (t) { return t.date >= r.from && t.date <= r.to; })); };
  function weeklyMode() {
    var cur = D.week(D.today()), ks = Object.keys(DB.weeks).filter(function (k) { return DB.weeks[k] && DB.weeks[k].at; }).sort().reverse();
    var streak = 0, w = cur, d = D.today();
    if (!(DB.weeks[w] && DB.weeks[w].at)) { d = D.add(d, -7); w = D.week(d); }
    while (DB.weeks[w] && DB.weeks[w].at) { streak++; d = D.add(d, -7); w = D.week(d); }
    var h = '<div class="tx-sts"><div class="tx-st"><span class="tx-cap">Réflexions</span><b>' + ks.length + '</b><span class="tiny muted">au total</span></div><div class="tx-st"><span class="tx-cap">Série de semaines</span><b>' + streak + '</b><span class="tiny muted">de suite</span></div></div>';
    var r = weekRange(cur), s = Tx.weekStats(cur), done = !!(DB.weeks[cur] && DB.weeks[cur].at);
    h += '<div class="card tx-wk"><span class="tx-cap">Cette semaine</span><b>Semaine ' + cur.slice(6) + ' · ' + dShort(r.from) + ' → ' + dShort(r.to) + '</b><p class="small muted">' + (s.n ? s.n + ' trade' + (s.n > 1 ? 's' : '') + ' · ' : '') + (s.n ? '<span class="' + cls(s.pnl) + '">' + money(s.pnl, { sign: true }) + '</span>' : 'aucun trade pour l’instant') + '</p>' +
      '<button class="btn ' + (done ? '' : 'primary') + '" data-a="trWeek" data-w="' + cur + '">' + (done ? 'Modifier la réflexion' : 'Écrire la réflexion de la semaine') + '</button></div>';
    var past = ks.filter(function (k) { return k !== cur; });
    h += '<div class="tx-sec"><h2>Réflexions passées</h2></div>';
    if (!past.length) h += '<p class="small muted">Vos réflexions hebdomadaires apparaîtront ici.</p>';
    past.forEach(function (k) {
      var x = DB.weeks[k], rr = weekRange(k), st = Tx.weekStats(k);
      h += '<button class="card tx-wki" data-a="trWeek" data-w="' + k + '"><span class="grow"><b>Semaine ' + k.slice(6) + ' · ' + dShort(rr.from) + ' → ' + dShort(rr.to) + '</b><span class="small muted">' + esc((x.lesson || x.win || x.err || '').slice(0, 110)) + '</span></span>' + (st.n ? '<b class="' + cls(st.pnl) + '">' + money(st.pnl, { sign: true }) + '</b>' : '') + (x.score != null ? scoreRing(x.score) : '') + '</button>';
    });
    return h;
  }

  /* ---------- vue Journal ---------- */
  Tx.V.journal = function () {
    var jm = DB.settings.jmode, n = DB.trades.length;
    var h = '<div class="pagehd"><h1>Journal</h1><button class="iconbtn" data-a="trSwitch" aria-label="Passer à CalTracker">' + Ic('arrow-left-right') + '</button></div><p class="small muted tx-count">' + (n ? n + ' trade' + (n > 1 ? 's' : '') + ' enregistré' + (n > 1 ? 's' : '') : 'Aucun trade enregistré') + '</p>';
    h += '<div class="tx-acts"><button class="btn" data-a="trQuick">' + Ic('zap') + 'Ajout rapide</button><button class="btn primary" data-a="trAdd">' + Ic('plus') + 'Ajouter un trade</button></div>';
    h += '<div class="seg tx-modes">' + [['trades', 'Trades'], ['daily', 'Quotidien'], ['weekly', 'Hebdo']].map(function (o) { return '<button class="' + (jm === o[0] ? 'on' : '') + '" data-a="trMode" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
    return h + (jm === 'daily' ? dailyMode() : jm === 'weekly' ? weeklyMode() : tradesMode());
  };

  /* ---------- actions ---------- */
  A.trMode = function (el) { DB.settings.jmode = el.dataset.v; tx.merge = false; tx.sel = {}; Tx.commit(); };
  A.trDMode = function (el) { DB.settings.dmode = el.dataset.v; Tx.commit(); };
  A.trDView = function (el) { tx.dview = el.dataset.v; App.render(); };
  A.trGrid = function (el) { DB.settings.grid = el.dataset.v === 'list' ? 'list' : 'cards'; Tx.commit(); };
  A.trCalNav = function (el) { tx.cal = D.addMonth(tx.cal, +el.dataset.n); App.render(); };
  A.trOpen = function (el, e) { if (tx.merge) return A.trSel(el); if (Tx.openTrade) Tx.openTrade(el.dataset.id); };
  A.trMergeMode = function () { tx.merge = !tx.merge; tx.sel = {}; App.render(); };
  A.trSel = function (el) { var id = el.dataset.id; if (tx.sel[id]) delete tx.sel[id]; else tx.sel[id] = 1; Tx.repaintList(); };
  A.trDup = function (el) {
    var t = Tx.tr(el.dataset.id); if (!t) return;
    var c = C.clone(t); c.id = C.uid(); c.created = Date.now(); delete c.src; c.pics = (t.pics || []).slice();
    DB.trades.push(c); Tx.save(); App.render();
    App.toast('Trade dupliqué', function () { DB.trades = DB.trades.filter(function (x) { return x.id !== c.id; }); Tx.commit(); });
  };
  Tx.removeTrade = function (id) {
    var i = -1; DB.trades.forEach(function (x, k) { if (x.id === id) i = k; });
    if (i < 0) return null;
    var t = DB.trades.splice(i, 1)[0]; Tx.save(); return { t: t, i: i };
  };
  A.trDel = function (el) {
    var r = Tx.removeTrade(el.dataset.id); if (!r) return;
    delete tx.sel[r.t.id]; App.render();
    App.toast('Trade supprimé', function () { DB.trades.splice(Math.min(r.i, DB.trades.length), 0, r.t); Tx.commit(); });
  };
  A.trFReset = function () { DB.settings.filters = {}; tx.q = ''; Tx.commit(); };
})();
