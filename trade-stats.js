/* CalTracker — Journal de trading : onglet Analyses (vue d'ensemble, performance, temps, psychologie, constats, risque) */
(function () {
  'use strict';
  var App = window.App, Tx = App && App.Trade; if (!Tx) return;
  var C = Tx.C, D = C.D, DB = Tx.DB, tx = Tx.tx, A = App.A, esc = App.esc, Ic = window.Icons;
  var money = Tx.money, cls = Tx.cls, rfmt = Tx.rfmt, pct = Tx.pct, nfmt = Tx.nfmt, cap = Tx.cap;

  var TABS = [['ov', 'Vue d’ensemble'], ['perf', 'Performance'], ['time', 'Temps'], ['psy', 'Psychologie'], ['ins', 'Constats'], ['risk', 'Risque']];
  var WDS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
  var plural = function (n, a, b) { return n + ' ' + (n > 1 ? b : a); };
  var sub = function (g) { return plural(g.n, 'trade', 'trades') + ' · réussite ' + pct(g.wr); };
  var card = function (title, body, note) { return '<div class="card tx-an"><div class="tx-sec in"><h3>' + title + '</h3></div>' + (note ? '<p class="small muted">' + note + '</p>' : '') + body + '</div>'; };
  var none = function (msg) { return '<p class="small muted">' + (msg || 'Pas assez de données pour cette analyse.') + '</p>'; };

  /* barres de P&L (une ligne par groupe) */
  function pnlBars(list) {
    if (!list.length) return none();
    var mx = Math.max.apply(null, list.map(function (g) { return Math.abs(g.pnl); })) || 1;
    return '<div class="tx-bl">' + list.map(function (g) {
      return '<div class="tx-br"><div class="tx-brh"><b>' + esc(g.label || g.key) + '</b><span class="' + cls(g.pnl) + '">' + money(g.pnl, { sign: true }) + '</span></div><div class="bar tx-bs"><i class="' + (g.pnl < 0 ? 'neg' : 'pos') + '" style="width:' + (Math.abs(g.pnl) / mx * 100).toFixed(1) + '%"></i></div><span class="tiny muted">' + sub(g) + '</span></div>';
    }).join('') + '</div>';
  }
  /* barres de taux de réussite */
  function wrBars(list) {
    if (!list.length) return none();
    return '<div class="tx-bl">' + list.map(function (g) {
      return '<div class="tx-br"><div class="tx-brh"><b>' + esc(g.label || g.key) + '</b><span>' + pct(g.wr) + '</span></div><div class="bar tx-bs"><i class="acc" style="width:' + ((g.wr || 0) * 100).toFixed(1) + '%"></i></div><span class="tiny muted">' + plural(g.n, 'trade', 'trades') + ' · <span class="' + cls(g.pnl) + '">' + money(g.pnl, { sign: true }) + '</span></span></div>';
    }).join('') + '</div>';
  }
  function countBars(list) {
    var mx = Math.max.apply(null, list.map(function (g) { return g.n; })) || 1;
    return '<div class="tx-bl">' + list.map(function (g) { return '<div class="tx-br"><div class="tx-brh"><b>' + esc(g.label) + '</b><span>' + g.n + '</span></div><div class="bar tx-bs"><i class="acc" style="width:' + (g.n / mx * 100).toFixed(1) + '%"></i></div></div>'; }).join('') + '</div>';
  }
  var byPnl = function (a) { return a.slice().sort(function (x, y) { return y.pnl - x.pnl; }); };
  var lab = function (a, f) { a.forEach(function (g) { g.label = f(g.key); }); return a; };

  /* ---------- vue d'ensemble ---------- */
  function overview(tr) {
    var s = C.summary(tr), cv = C.curve(tr), h = '<div class="tx-dgrid">';
    h += '<div class="card tx-hero"><span class="tx-cap">P&amp;L total</span><div class="tx-big ' + cls(s.pnl) + '">' + money(s.pnl, { sign: true }) + '</div><div class="tx-chips"><span class="tx-chip">' + plural(s.n, 'trade', 'trades') + '</span><span class="tx-chip">Moyenne ' + (s.exp == null ? '—' : money(s.exp, { sign: true })) + ' par trade</span></div></div>';
    h += '<div class="card tx-ovc"><div class="tx-pr1">' + Tx.donut(s.wr, s.wr == null ? '—' : Math.round(s.wr * 100) + '<small>%</small>', 'réussite') + '<div class="tx-pr1r"><b>Taux de réussite</b><span class="small muted">' + s.w + ' gagnants · ' + s.l + ' perdants' + (s.be ? ' · ' + s.be + ' à l’équilibre' : '') + '</span></div></div></div>';
    h += '<div class="card tx-ovc"><div class="tx-pr2"><div><span class="tx-cap">R gagnant moyen</span><b class="tx-n">' + rfmt(s.avgWinR) + '</b></div><div><span class="tx-cap">Profit factor</span><b class="tx-n">' + Tx.pfmt(s.pf) + '</b></div></div>' + Tx.rslider(s.avgWinR) +
      '<div class="tx-ab"><span>Brut gagné</span><div class="bar"><i class="pos" style="width:' + (s.gp + s.gl ? s.gp / (s.gp + s.gl) * 100 : 0).toFixed(1) + '%"></i></div><b>' + money(s.gp) + '</b></div><div class="tx-ab"><span>Brut perdu</span><div class="bar"><i class="neg" style="width:' + (s.gp + s.gl ? s.gl / (s.gp + s.gl) * 100 : 0).toFixed(1) + '%"></i></div><b>' + money(-s.gl) + '</b></div></div>';
    h += '<div class="card tx-ovc"><div class="tx-bw"><div><span class="tx-cap">Meilleur trade</span><b class="' + cls(s.best.pnl) + '">' + money(s.best.pnl, { sign: true }) + '</b><span class="tiny muted">' + esc(s.best.sym) + ' · ' + Tx.dShort(s.best.date) + '</span></div><div><span class="tx-cap">Pire trade</span><b class="' + cls(s.worst.pnl) + '">' + money(s.worst.pnl, { sign: true }) + '</b><span class="tiny muted">' + esc(s.worst.sym) + ' · ' + Tx.dShort(s.worst.date) + '</span></div></div></div>';
    h += '<div class="card tx-cum tx-full"><div class="tx-sec in"><h3>P&amp;L cumulé</h3><span class="small muted">Repli maximal ' + money(-cv.maxDD) + '</span></div>' + Tx.areaChart(tr, { full: true }) + '</div>';
    h += '<div class="tx-full">' + (Tx.calendar ? Tx.calendar(C.dayMap(tr)) : '') + '</div></div>';
    return h;
  }
  /* ---------- performance ---------- */
  function performance(tr) {
    var h = '<div class="tx-dgrid">';
    var gr = C.groupBy(tr, function (t) { return t.grade || null; });
    gr = C.GRADES.map(function (g) { return gr.filter(function (x) { return x.key === g; })[0]; }).filter(Boolean);
    h += card('P&amp;L par note de trade', pnlBars(lab(gr, function (k) { return 'Note ' + k; })), 'Votre propre note, de A+ à F.');
    var pb = byPnl(C.groupBy(tr, function (t) { return t.playbook || []; }));
    h += card('Réussite par stratégie', wrBars(pb.sort(function (a, b) { return (b.wr || 0) - (a.wr || 0); })), 'Playbook renseigné sur vos trades.');
    var ty = C.groupBy(tr, function (t) { return t.type || null; });
    h += card('Réussite par type de trade', wrBars(lab(ty, Tx.typeName)));
    var tags = [];
    [['conf', 'p'], ['confirm', 'b'], ['bonus', 'o'], ['liq', 'o']].forEach(function (k) { C.groupBy(tr, function (t) { return t[k[0]] || []; }).forEach(function (g) { g.dot = k[1]; tags.push(g); }); });
    tags = byPnl(tags).filter(function (g) { return g.n >= 2; }).slice(0, 10);
    h += card('Confluences qui paient', tags.length ? '<table class="tx-tb"><thead><tr><th>Confluence</th><th>Trades</th><th>Réussite</th><th>P&amp;L</th></tr></thead><tbody>' + tags.map(function (g) { return '<tr><td><i class="dt ' + g.dot + '"></i>' + esc(g.key) + '</td><td>' + g.n + '</td><td>' + pct(g.wr) + '</td><td class="' + cls(g.pnl) + '">' + money(g.pnl, { sign: true }) + '</td></tr>'; }).join('') + '</tbody></table>' : none('Notez des confluences sur vos trades : au moins 2 trades par confluence.'), 'Éléments présents dans vos trades, classés par P&amp;L.');
    var wd = C.groupBy(tr, function (t) { return String(D.wd(t.date)); }).sort(function (a, b) { return +a.key - +b.key; });
    h += '<div class="tx-full">' + card('Quand vous tradez le mieux', pnlBars(lab(wd, function (k) { return cap(C.WD[+k]); })), 'Par jour de la semaine.') + '</div>';
    return h + '</div>';
  }
  /* ---------- temps ---------- */
  function heat(tr) {
    var g = C.hourGrid(tr), keys = Object.keys(g);
    if (!keys.length) return none('Notez l’heure d’entrée de vos trades pour voir cette carte.');
    var hs = keys.map(function (k) { return +k.split('-')[1]; }), h0 = Math.min.apply(null, hs), h1 = Math.max.apply(null, hs);
    var maxd = keys.some(function (k) { return +k.split('-')[0] >= 5; }) ? 7 : 5, mx = Math.max.apply(null, keys.map(function (k) { return Math.abs(g[k].pnl); })) || 1;
    var s = '<div class="tx-hm" style="--cols:' + maxd + '"><span></span>';
    for (var d = 0; d < maxd; d++) s += '<span class="hd">' + WDS[d] + '</span>';
    for (var hr = h0; hr <= h1; hr++) {
      s += '<span class="hh">' + hr + ' h</span>';
      for (var d2 = 0; d2 < maxd; d2++) {
        var c = g[d2 + '-' + hr];
        s += c ? '<span class="hc ' + (c.pnl > 0 ? 'w' : c.pnl < 0 ? 'l' : 'b') + '" style="--a:' + (0.2 + 0.6 * Math.abs(c.pnl) / mx).toFixed(2) + '" title="' + esc(WDS[d2] + ' ' + hr + ' h · ' + c.n + ' trade(s)') + '">' + c.n + '</span>' : '<span class="hc"></span>';
      }
    }
    return s + '</div><p class="tiny muted tx-mt">Heure de votre appareil. Chiffre : nombre de trades. Vert : gagnant, rouge : perdant.</p>';
  }
  function timeTab(tr) {
    var h = '<div class="tx-dgrid">';
    var se = byPnl(lab(C.groupBy(tr, function (t) { return t.session || null; }), Tx.sessName));
    h += card('Sessions classées', pnlBars(se), 'Du plus rentable au moins rentable.');
    h += card('Durée de détention', tr.some(function (t) { return C.hold(t) != null; }) ? countBars(C.holdBuckets(tr).filter(function (g) { return g.n; })) : none('Notez l’heure d’entrée et de sortie.'));
    h += card('P&amp;L par durée', pnlBars(C.holdBuckets(tr).filter(function (g) { return g.n; })));
    h += '<div class="tx-full">' + card('Heure et jour', heat(tr)) + '</div>';
    return h + '</div>';
  }
  /* ---------- psychologie ---------- */
  function cmp(a, b, la, lb) {
    if (!a.length || !b.length) return none();
    var sa = C.summary(a), sb = C.summary(b);
    return '<div class="tx-cmp"><div><span class="tx-cap">' + la + '</span><b class="' + cls(sa.exp) + '">' + money(sa.exp, { sign: true }) + '</b><span class="tiny muted">par trade · ' + plural(sa.n, 'trade', 'trades') + ' · réussite ' + pct(sa.wr) + '</span></div><div><span class="tx-cap">' + lb + '</span><b class="' + cls(sb.exp) + '">' + money(sb.exp, { sign: true }) + '</b><span class="tiny muted">par trade · ' + plural(sb.n, 'trade', 'trades') + ' · réussite ' + pct(sb.wr) + '</span></div></div>';
  }
  function psy(tr) {
    var h = '<div class="tx-dgrid">';
    var ng = C.groupBy(tr, function (t) { return t.neg || []; }).sort(function (a, b) { return a.pnl - b.pnl; });
    h += card('Émotions négatives', ng.length ? pnlBars(ng) : none('Notez ce qui a pesé sur vos trades.'), 'Classées de la plus coûteuse à la moins coûteuse.');
    var ps = byPnl(C.groupBy(tr, function (t) { return t.pos || []; }));
    h += card('Émotions positives', ps.length ? pnlBars(ps) : none('Notez ce qui vous a gardé discipliné.'), 'Classées de la plus rentable à la moins rentable.');
    h += card('Plan respecté', cmp(tr.filter(function (t) { return t.followed === true; }), tr.filter(function (t) { return t.followed === false; }), 'Plan respecté', 'Plan non respecté'));
    h += card('Après une perte', cmp(tr.filter(function (t) { return t.postLoss === 'no'; }), tr.filter(function (t) { return t.postLoss === 'revenge'; }), 'Pas de revanche', 'Trade de revanche'), 'D’après le champ « Trade de revanche ? » de vos trades.');
    /* vie et trading : humeur notée dans les bilans */
    var dm = C.dayMap(tr), mo = {};
    Object.keys(dm).forEach(function (d) { var r = DB.days[d] && DB.days[d].review; if (r && r.mood != null) (mo[r.mood] = mo[r.mood] || []).push(dm[d].pnl); });
    var ml = Object.keys(mo).sort().map(function (k) { return { key: k, label: C.MOODS[+k - 1] || k, n: mo[k].length, pnl: C.mean(mo[k]), wr: mo[k].filter(function (x) { return x > 0; }).length / mo[k].length }; });
    h += '<div class="tx-full">' + card('Vie et trading', ml.length ? '<div class="tx-bl">' + ml.map(function (g) { return '<div class="tx-br"><div class="tx-brh"><b>Humeur : ' + esc(g.label.toLowerCase()) + '</b><span class="' + cls(g.pnl) + '">' + money(g.pnl, { sign: true }) + ' / jour</span></div><span class="tiny muted">' + plural(g.n, 'jour', 'jours') + ' · jours gagnants ' + pct(g.wr) + '</span></div>'; }).join('') + '</div>' : none('Indiquez votre humeur dans vos bilans quotidiens pour la relier à vos résultats.'), 'P&amp;L moyen par jour selon l’humeur notée dans le bilan.') + '</div>';
    return h + '</div>';
  }
  /* ---------- constats ---------- */
  function insights(tr) {
    var list = C.insights(tr, DB.settings.cur), s = C.summary(tr), dm = C.dayMap(tr), days = Object.keys(dm).map(function (d) { return { d: d, x: dm[d] }; });
    if (tr.length < 5) return card('Constats', none('Il faut au moins 5 trades pour que des tendances apparaissent. Ils sont calculés sur votre appareil, jamais envoyés.'));
    var h = '<div class="tx-dgrid">';
    var bd = days.slice().sort(function (a, b) { return b.x.pnl - a.x.pnl; })[0], wd = days.slice().sort(function (a, b) { return a.x.pnl - b.x.pnl; })[0];
    h += '<div class="card tx-ins"><div class="tx-sec in"><h3>Meilleur et pire</h3></div><div class="tx-in"><b>Meilleur trade : <span class="' + cls(s.best.pnl) + '">' + money(s.best.pnl, { sign: true }) + '</span></b><span class="small muted">' + esc(s.best.sym) + ' · ' + Tx.dShort(s.best.date) + '</span></div><div class="tx-in"><b>Pire trade : <span class="' + cls(s.worst.pnl) + '">' + money(s.worst.pnl, { sign: true }) + '</span></b><span class="small muted">' + esc(s.worst.sym) + ' · ' + Tx.dShort(s.worst.date) + '</span></div>' +
      '<div class="tx-in"><b>Meilleur jour : <span class="' + cls(bd.x.pnl) + '">' + money(bd.x.pnl, { sign: true }) + '</span></b><span class="small muted">' + esc(Tx.dLong(bd.d)) + '</span></div><div class="tx-in"><b>Pire jour : <span class="' + cls(wd.x.pnl) + '">' + money(wd.x.pnl, { sign: true }) + '</span></b><span class="small muted">' + esc(Tx.dLong(wd.d)) + '</span></div></div>';
    h += '<div class="card tx-ins"><div class="tx-sec in"><h3>Tendances trouvées</h3></div>' + (list.length ? list.map(function (x) { return '<div class="tx-in"><b>' + esc(x.t) + '</b><span class="small muted">' + esc(x.d) + '</span></div>'; }).join('') : none('Aucune tendance nette pour l’instant : continuez à renseigner vos trades (au moins 3 par groupe).')) + '</div>';
    return h + '</div>';
  }
  /* ---------- risque ---------- */
  function risk(tr) {
    var s = C.summary(tr), cv = C.curve(tr), st = C.streaks(tr), h = '<div class="tx-dgrid">';
    h += card('Repli', '<div class="tx-bw"><div><span class="tx-cap">Repli maximal</span><b class="' + cls(-1) + '">' + money(-cv.maxDD) + '</b></div><div><span class="tx-cap">Repli actuel</span><b class="' + cls(cv.ddNow ? -1 : 0) + '">' + money(-cv.ddNow) + '</b></div></div>', 'Écart entre le plus haut du P&amp;L cumulé et le niveau atteint.');
    h += card('Séries', '<div class="tx-bw"><div><span class="tx-cap">Meilleure série</span><b class="tx-pos">' + st.bestWin + ' gagnant' + (st.bestWin > 1 ? 's' : '') + '</b></div><div><span class="tx-cap">Pire série</span><b class="tx-neg">' + st.bestLoss + ' perdant' + (st.bestLoss > 1 ? 's' : '') + '</b></div></div><p class="small muted tx-mt">' + (st.cur.type ? 'Série en cours : ' + st.cur.n + (st.cur.type === 'w' ? ' gagnant' : ' perdant') + (st.cur.n > 1 ? 's' : '') : 'Pas de série en cours.') + '</p>');
    var ex = s.exp, rs = tr.map(C.R).filter(function (x) { return x != null; });
    h += card('Espérance', '<div class="tx-bw"><div><span class="tx-cap">Par trade</span><b class="' + cls(ex) + '">' + (ex == null ? '—' : money(ex, { sign: true })) + '</b></div><div><span class="tx-cap">En R</span><b>' + (rs.length ? rfmt(C.mean(rs), true) : '—') + '</b><span class="tiny muted">' + plural(rs.length, 'trade avec R', 'trades avec R') + '</span></div></div>');
    /* distribution des R */
    var B = [['< −2R', -Infinity, -2], ['−2 à −1R', -2, -1], ['−1 à 0R', -1, 0], ['0 à 1R', 0, 1], ['1 à 2R', 1, 2], ['2 à 3R', 2, 3], ['> 3R', 3, Infinity]];
    var bk = B.map(function (b) { return { label: b[0], n: rs.filter(function (r) { return r >= b[1] && r < b[2]; }).length, neg: b[2] <= 0 }; }), mx = Math.max.apply(null, bk.map(function (b) { return b.n; })) || 1;
    h += card('Distribution des R', rs.length ? '<div class="tx-bl">' + bk.map(function (b) { return '<div class="tx-br"><div class="tx-brh"><b>' + b.label + '</b><span>' + b.n + '</span></div><div class="bar tx-bs"><i class="' + (b.neg ? 'neg' : 'pos') + '" style="width:' + (b.n / mx * 100).toFixed(1) + '%"></i></div></div>'; }).join('') + '</div>' : none('Renseignez le stop ou le R réalisé pour voir la distribution.'));
    var pr = tr.filter(function (t) { return C.isNum(t.plannedRR) && C.R(t) != null; });
    h += card('R:R prévu et réalisé', pr.length ? '<div class="tx-bw"><div><span class="tx-cap">Prévu</span><b>' + rfmt(C.mean(pr.map(function (t) { return t.plannedRR; }))) + '</b></div><div><span class="tx-cap">Réalisé</span><b>' + rfmt(C.mean(pr.map(C.R)), true) + '</b></div></div><p class="tiny muted tx-mt">' + plural(pr.length, 'trade', 'trades') + ' avec les deux valeurs.</p>' : none('Renseignez le R:R prévu et un stop ou le R réalisé.'));
    var mae = tr.filter(function (t) { return C.isNum(t.mae); }), mfe = tr.filter(function (t) { return C.isNum(t.mfe); }), win = tr.filter(function (t) { return t.pnl > 0 && C.isNum(t.mfe) && t.mfe > 0; });
    h += card('Excursions (MAE / MFE)', mae.length || mfe.length ? '<div class="tx-bw"><div><span class="tx-cap">Contre vous</span><b>' + (mae.length ? money(C.mean(mae.map(function (t) { return Math.abs(t.mae); }))) : '—') + '</b><span class="tiny muted">MAE moyen</span></div><div><span class="tx-cap">En votre faveur</span><b>' + (mfe.length ? money(C.mean(mfe.map(function (t) { return Math.abs(t.mfe); }))) : '—') + '</b><span class="tiny muted">MFE moyen</span></div></div>' + (win.length ? '<p class="small muted tx-mt">Sur vos gagnants, vous gardez en moyenne ' + pct(C.mean(win.map(function (t) { return Math.min(1, t.pnl / t.mfe); }))) + ' du mouvement favorable.</p>' : '') : none('Notez le MAE et le MFE de vos trades (optionnel).'));
    var ex2 = byPnl(C.groupBy(tr, function (t) { return t.exitReason || []; }));
    h += '<div class="tx-full">' + card('Raisons de sortie', pnlBars(ex2)) + '</div>';
    return h + '</div>';
  }

  Tx.V.stats = function () {
    var tr = Tx.filtered(), fc = C.filterCount(DB.settings.filters), t = tx.stab;
    var h = '<div class="pagehd"><h1>Analyses</h1><button class="iconbtn" data-a="trHide" aria-label="' + (DB.settings.hide ? 'Afficher' : 'Masquer') + ' le P&amp;L" aria-pressed="' + !!DB.settings.hide + '">' + Ic(DB.settings.hide ? 'eye-off' : 'eye') + '</button><button class="iconbtn" data-a="trSwitch" aria-label="Passer à CalTracker">' + Ic('arrow-left-right') + '</button></div>';
    h += '<p class="small muted tx-count">' + plural(tr.length, 'trade analysé', 'trades analysés') + (fc ? ' · filtres actifs' : '') + '</p>';
    h += '<div class="tx-tabs" role="tablist"><button class="chip' + (fc ? ' on' : '') + '" data-a="trFilter">' + Ic('filter') + 'Filtres' + (fc ? ' · ' + fc : '') + '</button>' + TABS.map(function (x) { return '<button class="chip' + (t === x[0] ? ' on' : '') + '" role="tab" aria-selected="' + (t === x[0]) + '" data-a="trSTab" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    if (!tr.length) return h + '<div class="card tx-empty"><div class="tx-ei">' + Ic('chart-candlestick') + '</div><b>' + (DB.trades.length ? 'Aucun trade avec ces filtres' : 'Pas encore de données') + '</b><p class="small muted">' + (DB.trades.length ? 'Modifiez les filtres pour voir vos analyses.' : 'Vos analyses se construisent à partir des trades que vous enregistrez.') + '</p>' + (DB.trades.length ? '<button class="btn" data-a="trFReset">Réinitialiser les filtres</button>' : '<button class="btn primary" data-a="trAdd">' + Ic('plus') + 'Ajouter un trade</button>') + '</div>';
    var body = t === 'perf' ? performance(tr) : t === 'time' ? timeTab(tr) : t === 'psy' ? psy(tr) : t === 'ins' ? insights(tr) : t === 'risk' ? risk(tr) : overview(tr);
    return h + body;
  };
  A.trSTab = function (el) { tx.stab = el.dataset.v; App.render(); var v = App.$('view'); if (v) v.scrollTop = 0; };
})();
