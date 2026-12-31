/* CalTracker — Journal de trading : coque (onglets, formats), accueil des applis, tableau de bord.
   Les données du journal sont dans une clé séparée (voir trade.js) : rien ne touche aux données CalTracker. */
(function () {
  'use strict';
  var App = window.App; if (!App || !window.TradeCore) return;
  var C = window.TradeCore, D = C.D, ui = App.ui, A = App.A, I = App.I, E = App.E;
  var esc = App.esc, Ic = window.Icons, $ = App.$;
  var DB = C.load();
  var tx = { tab: 'dash', sub: null, per: 'all', stab: 'ov', q: '', merge: false, sel: {}, cal: D.today().slice(0, 7), dview: 'cards', nday: D.today(), nview: 'day', sh: null, ts: {} };
  var Tx = App.Trade = { C: C, DB: DB, tx: tx, V: {}, SUB: {} };

  /* ---------- enregistrement ---------- */
  Tx.save = function () { if (!C.save()) App.toast('Stockage plein : exportez vos données'); };
  Tx.commit = function () { Tx.save(); App.render(); };

  /* ---------- formats ---------- */
  var nfmt = Tx.nfmt = function (v, d) { return Number(v).toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var money = Tx.money = function (v, o) {
    o = o || {};
    if (v == null || !isFinite(v)) return '—';
    if (DB.settings.hide && !o.force) return '••••';
    var d = o.dec != null ? o.dec : (Math.abs(v - Math.round(v)) < 0.005 ? 0 : 2), a = nfmt(Math.abs(v), d), c = DB.settings.cur, neg = v < 0 && Math.abs(v) >= Math.pow(10, -d) / 2;
    var s = neg ? '−' : (o.sign && v > 0 ? '+' : '');
    return c === '€' ? s + a + ' €' : s + c + a;
  };
  var cls = Tx.cls = function (v) { return DB.settings.hide ? 'tx-mask' : (v > 0 ? 'tx-pos' : v < 0 ? 'tx-neg' : ''); };
  var rfmt = Tx.rfmt = function (r, sign) { if (r == null || !isFinite(r)) return '—'; return (r < 0 ? '−' : (sign && r > 0 ? '+' : '')) + nfmt(Math.abs(r), 1) + 'R'; };
  var pct = Tx.pct = function (x) { return x == null ? '—' : Math.round(x * 100) + '\u00a0%'; };
  var pfmt = Tx.pfmt = function (x) { return x == null ? '—' : (x === Infinity ? '∞' : nfmt(x, 2)); };
  var dShort = Tx.dShort = function (d) { return D.parse(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
  var dLong = Tx.dLong = function (d) { return D.parse(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  var dMid = Tx.dMid = function (d) { return D.parse(d).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }); };
  var cap = Tx.cap = function (s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; };
  var attr = Tx.attr = esc;
  Tx.sessName = function (k) { var x = C.SESSIONS.filter(function (s) { return s[0] === k; })[0]; return x ? x[1] : ''; };
  Tx.typeName = function (k) { var x = C.TYPES.filter(function (s) { return s[0] === k; })[0]; return x ? x[1] : ''; };
  Tx.acc = function (id) { return DB.accounts.filter(function (a) { return a.id === id; })[0] || null; };
  Tx.tr = function (id) { return DB.trades.filter(function (t) { return t.id === id; })[0] || null; };
  Tx.filtered = function () { return C.applyFilters(DB.trades, DB.settings.filters); };
  var btn = function (a, label, extra, ic) { return '<button class="btn ' + (extra || '') + '" data-a="' + a + '">' + (ic ? Ic(ic) : '') + label + '</button>'; };

  /* ---------- images (IndexedDB, réduites avant stockage) ---------- */
  var Img = Tx.Img = {
    urls: {}, _db: null,
    open: function () {
      if (Img._db) return Img._db;
      Img._db = new Promise(function (res, rej) {
        try {
          var r = indexedDB.open('caltracker-trade-img', 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('i'); };
          r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
        } catch (e) { rej(e); }
      });
      return Img._db;
    },
    tx: function (mode, fn) { return Img.open().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('i', mode), st = t.objectStore('i'), rq = fn(st); t.oncomplete = function () { res(rq && rq.result); }; t.onerror = t.onabort = function () { rej(t.error); }; }); }); },
    put: function (blob) { var id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); return Img.tx('readwrite', function (s) { return s.put(blob, id); }).then(function () { return 'idb:' + id; }); },
    blob: function (ref) { return Img.tx('readonly', function (s) { return s.get(String(ref).slice(4)); }); },
    del: function (ref) { if (String(ref).indexOf('idb:') !== 0) return; delete Img.urls[ref]; Img.tx('readwrite', function (s) { return s.delete(String(ref).slice(4)); }).catch(function () {}); },
    url: function (ref) {
      if (String(ref).indexOf('idb:') !== 0) return Promise.resolve(/^https?:\/\//i.test(ref) ? ref : '');
      if (Img.urls[ref]) return Promise.resolve(Img.urls[ref]);
      return Img.blob(ref).then(function (b) { if (!b) return ''; return (Img.urls[ref] = URL.createObjectURL(b)); }).catch(function () { return ''; });
    },
    /* fichier image → blob réduit (1400 px max, JPEG) */
    shrink: function (file) {
      return new Promise(function (res, rej) {
        var u = URL.createObjectURL(file), im = new Image();
        im.onload = function () {
          var m = 1400, k = Math.min(1, m / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
          var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(im, 0, 0, w, h);
          URL.revokeObjectURL(u); c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', 0.82);
        };
        im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('image')); };
        im.src = u;
      });
    },
    fromFile: function (file) { return Img.shrink(file).then(Img.put); },
    hydrate: function (root) {
      [].forEach.call((root || document).querySelectorAll('[data-img]'), function (el) {
        var ref = el.getAttribute('data-img');
        Img.url(ref).then(function (u) {
          if (!el.isConnected) return;
          if (!u) { el.classList.add('miss'); return; }
          if (el.tagName === 'IMG') el.src = u; else el.style.backgroundImage = 'url("' + u + '")';
          el.classList.add('ok');
        });
      });
    },
    dataUrl: function (ref) { return Img.blob(ref).then(function (b) { return !b ? '' : new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.onerror = function () { res(''); }; f.readAsDataURL(b); }); }).catch(function () { return ''; }); }
  };

  /* ---------- graphiques ---------- */
  function cw(full) {
    var wide = window.innerWidth >= 1024, v = $('view'), vw = v ? v.clientWidth : window.innerWidth - (wide ? 232 : 0);
    var inner = Math.min(vw - (wide ? 80 : 32), 1040), col = (wide && !full) ? (inner - 16) / 2 : inner;
    return Math.max(260, Math.min(1000, Math.round(col - 34)));
  }
  Tx.cw = cw;
  function niceTicks(lo, hi, n) {
    if (hi - lo < 1e-9) { hi = lo + 1; }
    var raw = (hi - lo) / n, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p, st = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
    var a = Math.floor(lo / st) * st, b = Math.ceil(hi / st) * st, out = [];
    for (var v = a; v <= b + st * 0.001; v += st) out.push(Math.round(v / st) * st);
    return out;
  }
  function kfmt(v) { var a = Math.abs(v), s = v < 0 ? '−' : ''; var c = DB.settings.cur; var n = a >= 1e6 ? nfmt(a / 1e6, 1) + ' M' : a >= 10000 ? nfmt(a / 1000, a >= 100000 ? 0 : 1) + ' k' : nfmt(a, a < 10 && a % 1 ? 1 : 0); return s + (c === '€' ? n + ' €' : c + n); }
  /* Courbe de P&L cumulé : un point par jour, survol/toucher pour lire une valeur */
  Tx.areaChart = function (tr, o) {
    o = o || {};
    var cv = C.curve(tr), pts = cv.pts.slice();
    if (!pts.length) return '';
    if (pts[0].v !== 0) pts.unshift({ d: D.add(pts[0].d, -1), v: 0, start: true });
    var W = o.w || cw(o.full), H = o.h || 170, pl = DB.settings.hide ? 8 : 46, pr = 8, pt = 14, pb = 24;
    var lo = Math.min(0, Math.min.apply(null, pts.map(function (p) { return p.v; }))), hi = Math.max(0, Math.max.apply(null, pts.map(function (p) { return p.v; })));
    var tk = niceTicks(lo, hi, 4); lo = tk[0]; hi = tk[tk.length - 1];
    var d0 = D.num(pts[0].d), d1 = D.num(pts[pts.length - 1].d), span = Math.max(1, d1 - d0);
    var X = function (d) { return pl + (D.num(d) - d0) / span * (W - pl - pr); }, Y = function (v) { return pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb); };
    var s = '<svg class="chart scrubbable tx-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Courbe du P&amp;L cumulé"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>';
    tk.forEach(function (v) { var y = Y(v); s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"' + (v === 0 ? ' class="goal"' : '') + '/>' + (DB.settings.hide ? '' : '<text x="' + (pl - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + kfmt(v) + '</text>'); });
    var zy = Y(0);
    s += '<path class="tarea" d="' + pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.v).toFixed(1); }).join('') + 'L' + X(pts[pts.length - 1].d).toFixed(1) + ' ' + zy.toFixed(1) + 'L' + X(pts[0].d).toFixed(1) + ' ' + zy.toFixed(1) + 'Z"/>';
    var sc = pts.filter(function (p) { return !p.start; }).map(function (p) { return [+X(p.d).toFixed(1), +Y(p.v).toFixed(1), dShort(p.d).replace('.', '') + ' · ' + money(p.v, { sign: true })]; });
    s += '<g class="scrub" style="display:none"><line class="xh" y1="' + pt + '" y2="' + (H - pb) + '"/><circle class="xp" r="5"/><rect rx="6" height="22"/><text class="tipt"/></g>';
    s += '<polyline class="tline" points="' + pts.map(function (p) { return X(p.d).toFixed(1) + ',' + Y(p.v).toFixed(1); }).join(' ') + '"/>';
    var lp = pts[pts.length - 1];
    s += '<circle class="endpt" cx="' + X(lp.d).toFixed(1) + '" cy="' + Y(lp.v).toFixed(1) + '" r="4.5"/>';
    var mid = pts[Math.floor(pts.length / 2)];
    s = s.replace('class="chart scrubbable tx-chart"', 'class="chart scrubbable tx-chart" data-sc=\'' + JSON.stringify(sc).replace(/'/g, '&#39;') + '\'');
    s += '<text x="' + pl + '" y="' + (H - 6) + '">' + dShort(pts[0].d).replace('.', '') + '</text>' + (pts.length > 2 ? '<text x="' + X(mid.d).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + dShort(mid.d).replace('.', '') + '</text>' : '') + '<text x="' + (W - pr) + '" y="' + (H - 6) + '" text-anchor="end">' + dShort(lp.d).replace('.', '') + '</text></svg>';
    return s;
  };
  Tx.spark = function (tr, w, h) {
    var pts = C.curve(tr).pts; if (!pts.length) return '<svg class="tx-spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><line x1="0" x2="' + w + '" y1="' + h / 2 + '" y2="' + h / 2 + '" class="tx-zero"/></svg>';
    var arr = [0].concat(pts.map(function (p) { return p.v; })), lo = Math.min.apply(null, arr), hi = Math.max.apply(null, arr), rg = (hi - lo) || 1;
    var X = function (i) { return arr.length > 1 ? i / (arr.length - 1) * (w - 4) + 2 : w / 2; }, Y = function (v) { return 3 + (1 - (v - lo) / rg) * (h - 6); };
    var line = arr.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join('');
    return '<svg class="tx-spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><path class="fill" d="' + line + 'L' + X(arr.length - 1).toFixed(1) + ' ' + h + 'L' + X(0).toFixed(1) + ' ' + h + 'Z"/><path class="ln" d="' + line + '"/></svg>';
  };
  /* Anneau de ticks (taux de réussite) */
  Tx.donut = function (frac, big, sub) {
    var n = 48, on = frac == null ? 0 : Math.round(frac * n), s = '<svg viewBox="0 0 100 100" aria-hidden="true">';
    for (var i = 0; i < n; i++) {
      var a = i / n * 2 * Math.PI - Math.PI / 2, c = Math.cos(a), si = Math.sin(a);
      s += '<line class="' + (i < on ? 'on' : '') + '" x1="' + (50 + 37 * c).toFixed(2) + '" y1="' + (50 + 37 * si).toFixed(2) + '" x2="' + (50 + 46 * c).toFixed(2) + '" y2="' + (50 + 46 * si).toFixed(2) + '"/>';
    }
    return '<div class="tx-donut">' + s + '</svg><div class="c"><b>' + big + '</b>' + (sub ? '<span>' + sub + '</span>' : '') + '</div></div>';
  };
  /* Curseur 0–10 R (R gagnant moyen) */
  Tx.rslider = function (r) {
    var p = r == null ? 0 : Math.max(0, Math.min(10, r)) / 10 * 100;
    return '<div class="tx-rs"><i class="tr"></i>' + (r == null ? '' : '<i class="mk" style="left:' + p.toFixed(1) + '%"></i>') + '<span>0R</span><span>5R</span><span>10R</span></div>';
  };

  /* ---------- navigation entre les deux applis ---------- */
  Tx.go = function (tab, sub) {
    tx.tab = tab; tx.sub = sub || null; tx.merge = false; tx.sel = {};
    var v = $('view'); App.render(); v = $('view'); if (v) v.scrollTop = 0;
  };
  A.trTab = function (el) { Tx.go(el.dataset.t); };
  A.trSub = function (el) { tx.sub = el.dataset.s; App.render(); var v = $('view'); if (v) v.scrollTop = 0; };
  A.trBack = function () { tx.sub = null; App.render(); };
  A.trSwitch = function () { App.setApp('cal'); };
  A.trHub = function () { App.setApp('hub'); };
  A.calSwitch = function () { App.setApp('trade'); };
  A.hubGo = function (el) { App.setApp(el.dataset.app); };
  A.trHide = function () { DB.settings.hide = !DB.settings.hide; Tx.commit(); };
  A.trAdd = function () { if (Tx.openTrade) Tx.openTrade(); };

  function tabbar() {
    var tabs = [['dash', 'Tableau', 'layout-dashboard'], ['journal', 'Journal', 'book-open'], ['add', 'Ajouter', 'plus'], ['stats', 'Analyses', 'chart-candlestick'], ['more', 'Plus', 'ellipsis']];
    return '<nav class="tabbar tx-tabbar"><i class="tabind"></i>' + tabs.map(function (t) {
      if (t[0] === 'add') return '<button class="tab fab" data-a="trAdd" aria-label="Ajouter un trade">' + Ic('plus') + '<span>' + t[1] + '</span></button>';
      return '<button class="tab' + (tx.tab === t[0] ? ' on' : '') + '" data-a="trTab" data-t="' + t[0] + '">' + Ic(t[2]) + '<span>' + t[1] + '</span></button>';
    }).join('') + '</nav>';
  }
  Tx.html = function () {
    var fn = tx.sub ? Tx.SUB[tx.sub] : Tx.V[tx.tab], v = '';
    try { v = fn ? fn() : ''; } catch (e) { try { console.error(e); } catch (x) {} v = '<div class="card"><p>Affichage impossible. Revenez au tableau de bord.</p></div>'; }
    return '<div id="view" class="tx-v v-tx-' + tx.tab + (tx.sub ? ' sub' : '') + '">' + v + '</div>' + tabbar();
  };
  Tx.key = function () { return 'T|' + tx.tab + '|' + tx.sub + '|' + (tx.tab === 'journal' ? DB.settings.jmode : tx.tab === 'stats' ? tx.stab : ''); };
  Tx.post = function () {
    Img.hydrate($('view'));
    if (tx.tab === 'dash' && !tx.sub && DB.settings.news.on) Tx.newsInit();
  };
  Tx.pill = function () { return '<button class="tx-swp" data-a="trSwitch" aria-label="Passer à CalTracker">' + Ic('arrow-left-right') + 'CalTracker</button>'; };

  /* ---------- accueil des deux applis ---------- */
  App.hubHtml = function () {
    var S = App.S, t = E.today(), calLine = '', calPct = 0, trLine = '', tdy = D.today(), dm = C.dayMap(DB.trades)[tdy];
    if (S.onboarded) {
      try {
        var tg = E.dayTarget(S, t), tot = E.dayTotals(S, t);
        calLine = App.fr(Math.round(tot.k)) + ' / ' + App.fr(Math.round(tg.kcal)) + ' kcal aujourd’hui'; calPct = Math.min(100, tot.k / Math.max(1, tg.kcal) * 100);
      } catch (e) { calLine = 'Suivi du jour'; }
    } else calLine = 'Configurer mon profil';
    if (dm) trLine = '<span class="' + cls(dm.pnl) + '">' + money(dm.pnl, { sign: true }) + '</span> · ' + dm.n + ' trade' + (dm.n > 1 ? 's' : '') + ' aujourd’hui';
    else trLine = DB.trades.length ? 'Aucun trade aujourd’hui' : 'Journal vierge : ajoutez votre premier trade';
    return '<div class="splash hub"><div class="sp-top hub-top"><div class="appic hub-mark">' + App.LOGO + '</div><h1 class="sp-name">CalTracker</h1><p class="sp-tag">Choisissez votre application</p></div>' +
      '<div class="hub-cards">' +
      '<button class="hub-card" data-a="start"><span class="hub-ic cal">' + App.LOGO + '</span><span class="grow"><b>CalTracker</b><span class="small muted">Calories, macros et poids</span>' +
      '<span class="hub-live">' + esc(calLine) + '</span>' + (S.onboarded ? '<span class="bar"><i style="width:' + calPct.toFixed(0) + '%"></i></span>' : '') + '</span><span class="go">' + Ic('chevron-right') + '</span></button>' +
      '<button class="hub-card" data-a="hubGo" data-app="trade"><span class="hub-ic trd">' + Ic('chart-candlestick') + '</span><span class="grow"><b>Journal de trading</b><span class="small muted">Trades, statistiques et discipline</span>' +
      '<span class="hub-live">' + trLine + '</span></span><span class="go">' + Ic('chevron-right') + '</span></button></div>' +
      '<p class="tiny muted center hub-foot">Vos données restent sur cet appareil.</p></div>';
  };

  /* ---------- maxime du jour (originales) ---------- */
  var QUOTES = ['Le marché n’a pas besoin de votre avis, seulement de votre plan.', 'Un bon trade peut perdre : jugez le processus, pas le résultat.', 'Protégez d’abord le capital, les gains viennent ensuite.', 'La patience est une position comme une autre.', 'Un stop respecté vaut mieux qu’un espoir.', 'Moins de trades, de meilleurs trades.', 'Ce que vous ne mesurez pas, vous le répétez.', 'La régularité bat l’intensité.', 'On ne rattrape pas une perte : on prend le trade suivant.', 'Votre avantage se révèle sur cent trades, pas sur un seul.', 'Le calme est un avantage compétitif.', 'Écrire le plan avant l’ouverture, relire le bilan après la clôture.', 'Le risque se décide avant l’entrée, jamais pendant.', 'Une journée sans trade peut être une bonne journée.', 'La discipline est ce qui reste quand l’envie s’en va.', 'Ne cherchez pas le trade parfait, cherchez le trade répétable.', 'Une perte prévue n’est pas une défaite.', 'Le meilleur setup est celui que vous avez déjà documenté.', 'Laissez le marché venir à vous.', 'Chaque erreur notée coûte moins cher la fois suivante.', 'Gagner de l’argent est un résultat, être discipliné est un choix.', 'Votre journal est votre meilleur mentor.', 'Faire moins, mais le faire bien.', 'Un capital préservé, c’est une carrière qui continue.', 'Quittez l’écran quand l’émotion monte.', 'La taille de position est la décision la plus sous-estimée.', 'Un plan simple, appliqué sans exception.', 'Les séries de pertes font partie du métier, les gérer aussi.', 'Ne tradez pas pour vous sentir bien, tradez pour être rentable.', 'La clarté d’aujourd’hui évite les regrets de demain.'];
  Tx.quote = function () { return QUOTES[D.num(D.today()) % QUOTES.length]; };

  /* ---------- tableau de bord ---------- */
  var PER = [['all', 'Tout'], ['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['month', 'Ce mois-ci'], ['year', 'Cette année']];
  function perLabel() { return (PER.filter(function (p) { return p[0] === tx.per; })[0] || PER[0])[1]; }
  I.trPer = function (el) { tx.per = el.value; App.render(); };

  Tx.perf = function (tr, withTitle) {
    var s = C.summary(tr), n = s.n, empty = !n;
    var t30 = C.applyFilters(DB.trades, { range: '30' }), s30 = C.summary(t30);
    var trend = '';
    if (!empty && s30.wr != null && s.wr != null) { var up = s30.wr >= s.wr; trend = '<span class="tx-chip ' + (up ? 'pos' : 'neg') + '">' + Ic(up ? 'arrow-up-right' : 'arrow-down-right') + pct(s30.wr) + ' sur 30 j</span>'; }
    var h = '<div class="card tx-perf">';
    h += '<div class="tx-pr1">' + Tx.donut(s.wr, s.wr == null ? '—' : Math.round(s.wr * 100) + '<small>%</small>', 'réussite') +
      '<div class="tx-pr1r"><b>Gagnants / perdants</b><span class="small muted">' + (n ? n + ' trade' + (n > 1 ? 's' : '') + ' réel' + (n > 1 ? 's' : '') : 'Aucun trade') + '</span>' +
      '<div class="tx-wl"><span class="tx-pos">' + s.w + ' G</span><span class="tx-neg">' + s.l + ' P</span></div>' +
      '<div class="tx-wlbar"><i class="w" style="width:' + (n ? s.w / n * 100 : 0).toFixed(1) + '%"></i><i class="b" style="width:' + (n ? s.be / n * 100 : 0).toFixed(1) + '%"></i><i class="l" style="width:' + (n ? s.l / n * 100 : 0).toFixed(1) + '%"></i></div>' +
      '<div class="tx-chips">' + trend + (s.be ? '<span class="tx-chip">' + s.be + ' à l’équilibre</span>' : '') + '</div></div></div>';
    h += '<div class="tx-pr2"><div><span class="tx-cap">R gagnant moyen</span><b class="tx-n">' + rfmt(s.avgWinR) + '</b></div><div><span class="tx-cap">Profit factor</span><b class="tx-n">' + pfmt(s.pf) + '</b></div></div>' + Tx.rslider(s.avgWinR);
    var mx = Math.max(s.avgW, s.avgL, 1);
    h += '<div class="tx-pr3"><div class="tx-pr3h"><span class="tx-cap">Gain / perte moyen</span><b class="tx-n">' + (s.ratio == null ? '—' : nfmt(s.ratio, 1) + ' : 1') + '</b></div>' +
      '<div class="tx-ab"><span>Gain</span><div class="bar"><i class="pos" style="width:' + (s.avgW / mx * 100).toFixed(1) + '%"></i></div><b class="' + cls(1) + '">' + (s.w ? money(s.avgW) : '—') + '</b></div>' +
      '<div class="tx-ab"><span>Perte</span><div class="bar"><i class="neg" style="width:' + (s.avgL / mx * 100).toFixed(1) + '%"></i></div><b class="' + cls(-1) + '">' + (s.l ? money(-s.avgL) : '—') + '</b></div></div>';
    return h + '</div>';
  };

  function weekCard() {
    var tdy = D.today(), mon = D.monday(tdy), days = [], trs = DB.trades.filter(function (t) { return t.date >= mon && t.date <= D.add(mon, 6); }), dm = C.dayMap(trs);
    var maxd = trs.some(function (t) { return D.wd(t.date) >= 5; }) ? 7 : 5, s = C.summary(trs), L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
    var pills = '';
    for (var i = 0; i < maxd; i++) {
      var d = D.add(mon, i), x = dm[d], fut = d > tdy, c = fut ? 'fut' : x ? (x.pnl > 0 ? 'w' : x.pnl < 0 ? 'l' : 'b') : '';
      pills += '<button class="tx-dp ' + c + (d === tdy ? ' today' : '') + '" data-a="trDay" data-d="' + d + '" aria-label="' + attr(dMid(d)) + '"><b>' + L[i] + '</b><i></i></button>';
    }
    return '<div class="card tx-week"><div class="tx-sec in"><h3>Cette semaine</h3><span class="small muted">' + dShort(mon) + ' → aujourd’hui</span></div><div class="tx-dps">' + pills + '</div>' +
      '<div class="tx-chips"><span class="tx-chip">Trades ' + (s.n || '—') + '</span><span class="tx-chip">Réussite ' + pct(s.wr) + '</span>' + (s.n ? '<span class="tx-chip ' + cls(s.pnl) + '">' + money(s.pnl, { sign: true }) + '</span>' : '') + '</div>' +
      (s.n ? '' : '<p class="small muted tx-mt">Aucun trade enregistré cette semaine.</p>') + '</div>';
  }
  function discCard() {
    var tr = DB.trades, n = tr.length;
    if (!n) return '<div class="card tx-score"><div class="tx-sec in"><h3>Score et psychologie</h3></div><p class="small muted">Votre score de discipline apparaîtra dès vos premiers trades : plan respecté, stops posés, revues et émotions notées.</p></div>';
    var rec = C.sortDesc(tr).slice(0, 30), q = Math.round(C.mean(rec.map(C.quality))), fk = rec.filter(function (t) { return t.followed != null; }), plan = fk.length ? fk.filter(function (t) { return t.followed; }).length / fk.length : null, st = rec.filter(function (t) { return C.isNum(t.sl); }).length / rec.length;
    var days = Object.keys(C.dayMap(rec)), rev = days.length ? days.filter(function (d) { return C.dayDone(DB.days[d]); }).length / days.length : null;
    var cnt = function (k) { var m = {}; rec.forEach(function (t) { (t[k] || []).forEach(function (x) { m[x] = (m[x] || 0) + 1; }); }); return Object.keys(m).sort(function (a, b) { return m[b] - m[a]; }).slice(0, 3).map(function (x) { return [x, m[x]]; }); };
    var pos = cnt('pos'), neg = cnt('neg');
    var h = '<div class="card tx-score"><div class="tx-sec in"><h3>Score et psychologie</h3><span class="small muted">' + rec.length + ' derniers trades</span></div><div class="tx-sc1"><div class="tx-ring" style="--p:' + q + '"><b>' + q + '</b></div><div><b>' + C.qualityLabel(q) + '</b><span class="small muted">Qualité moyenne de vos trades</span></div></div>';
    h += '<div class="tx-sc3"><div><b>' + pct(plan) + '</b><span>Plan respecté</span></div><div><b>' + pct(st) + '</b><span>Stop posé</span></div><div><b>' + pct(rev) + '</b><span>Jours revus</span></div></div>';
    if (pos.length || neg.length) {
      h += '<div class="tx-chips tx-mt">' + pos.map(function (x) { return '<span class="tx-tg g">' + esc(x[0]) + ' ×' + x[1] + '</span>'; }).join('') + neg.map(function (x) { return '<span class="tx-tg r">' + esc(x[0]) + ' ×' + x[1] + '</span>'; }).join('') + '</div>';
    }
    return h + '</div>';
  }
  var GP = { week: 'Semaine', month: 'Mois', year: 'Année', life: 'Vie' };
  Tx.GP = GP;
  Tx.goalProgress = function (g) {
    if (!C.isNum(g.target) || g.target <= 0 || g.period === 'life') return null;
    var tdy = D.today(), from = g.period === 'week' ? D.monday(tdy) : g.period === 'month' ? tdy.slice(0, 8) + '01' : tdy.slice(0, 5) + '01-01';
    var p = C.summary(DB.trades.filter(function (t) { return t.date >= from; })).pnl;
    return { pnl: p, f: Math.max(0, Math.min(1, p / g.target)) };
  };
  function goalsCard() {
    var gs = DB.goals;
    if (!gs.length) return '<div class="card tx-goals"><div class="tx-sec in"><h3>Objectifs</h3></div><b>Pour quoi tradez-vous ?</b><p class="small muted">Fixez un objectif pour la semaine, le mois, l’année et la vie, les étapes qui y mènent et une image de votre pourquoi.</p><button class="btn primary" data-a="trGoal">Définir mes objectifs</button></div>';
    var h = '<div class="card tx-goals"><div class="tx-sec in"><h3>Objectifs</h3><button class="tx-link" data-a="trGoal">' + Ic('plus') + 'Ajouter</button></div>';
    ['week', 'month', 'year', 'life'].forEach(function (p) {
      gs.filter(function (g) { return g.period === p; }).forEach(function (g) {
        var pr = Tx.goalProgress(g), st = g.steps || [], done = st.filter(function (x) { return x.done; }).length;
        h += '<button class="tx-goal' + (g.done ? ' done' : '') + '" data-a="trGoal" data-id="' + g.id + '"><span class="tx-tg">' + GP[p] + '</span><b>' + esc(g.title) + '</b>' +
          (pr ? '<span class="bar"><i style="width:' + (pr.f * 100).toFixed(0) + '%"></i></span><span class="tiny muted">' + money(pr.pnl, { sign: true }) + ' sur ' + money(g.target) + '</span>' : '') +
          (st.length ? '<span class="tiny muted">' + done + '/' + st.length + ' étapes</span>' : '') + '</button>';
      });
    });
    return h + '</div>';
  }
  /* ---------- actualités économiques (facultatif, demande le réseau) ---------- */
  var NEWS_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json', NKEY = 'caltracker-trade-news';
  var news = Tx.news = { st: 'idle', items: [], at: 0 };
  try { var nc = JSON.parse(localStorage.getItem(NKEY) || 'null'); if (nc && Array.isArray(nc.items)) { news.items = nc.items; news.at = nc.at || 0; if (news.items.length) news.st = 'ok'; } } catch (e) {}
  Tx.newsInit = function () { if (news.st === 'loading' || Date.now() - (news.tried || 0) < 60000) return; if (!news.items.length || Date.now() - news.at > 3 * 3600 * 1000) Tx.newsLoad(); };
  Tx.newsLoad = function () {
    if (news.st === 'loading') return;
    news.st = 'loading'; news.tried = Date.now(); Tx.newsPaint();
    var ctl = typeof AbortController === 'function' ? new AbortController() : null, to = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 12000);
    fetch(NEWS_URL, ctl ? { signal: ctl.signal, cache: 'no-store' } : { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).then(function (j) {
      clearTimeout(to);
      if (!Array.isArray(j)) throw new Error('format');
      news.items = j.filter(function (x) { return x && x.title && x.date; }).map(function (x) { return { title: String(x.title), country: String(x.country || ''), date: String(x.date), impact: String(x.impact || 'Low'), forecast: String(x.forecast || ''), previous: String(x.previous || '') }; });
      news.at = Date.now(); news.st = 'ok'; try { localStorage.setItem(NKEY, JSON.stringify({ at: news.at, items: news.items })); } catch (e) {}
      Tx.newsPaint();
    }).catch(function () { clearTimeout(to); news.st = 'err'; Tx.newsPaint(); });
  };
  function evLocal(x) { var d = new Date(x.date); return isNaN(d) ? null : d; }
  function evDay(d) { return D.str(d); }
  Tx.newsBody = function () {
    var ns = DB.settings.news, imp = ns.imp || [], curs = ns.cur || [];
    var all = news.items.map(function (x) { return { x: x, d: evLocal(x) }; }).filter(function (e) { return e.d; });
    var cset = {}; all.forEach(function (e) { if (e.x.country) cset[e.x.country] = 1; });
    var list = all.filter(function (e) { return imp.indexOf(e.x.impact) >= 0 && (!curs.length || curs.indexOf(e.x.country) >= 0); }).sort(function (a, b) { return a.d - b.d; });
    var dayList = tx.nview === 'day' ? list.filter(function (e) { return evDay(e.d) === tx.nday; }) : list;
    var h = '<div class="tx-nctl"><div class="seg">' + [['day', 'Jour'], ['week', 'Semaine']].map(function (o) { return '<button class="' + (tx.nview === o[0] ? 'on' : '') + '" data-a="trNView" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div><button class="iconbtn" data-a="trNLoad" aria-label="Actualiser">' + Ic('refresh-cw') + '</button></div>';
    h += '<div class="tx-chips tx-nflt">' + ['High', 'Medium', 'Low', 'Holiday'].map(function (k) { return '<button class="tx-fc' + (imp.indexOf(k) >= 0 ? ' on' : '') + '" data-a="trNImp" data-k="' + k + '"><i class="tx-imp ' + k + '"></i>' + ({ High: 'Fort', Medium: 'Moyen', Low: 'Faible', Holiday: 'Férié' })[k] + '</button>'; }).join('') +
      Object.keys(cset).sort().slice(0, 12).map(function (k) { return '<button class="tx-fc' + (curs.indexOf(k) >= 0 ? ' on' : '') + '" data-a="trNCur" data-k="' + attr(k) + '">' + esc(k) + '</button>'; }).join('') + '</div>';
    if (tx.nview === 'day') h += '<div class="tx-nav"><button class="iconbtn" data-a="trNDay" data-n="-1" aria-label="Jour précédent">' + Ic('chevron-left') + '</button><b>' + esc(dMid(tx.nday)) + (tx.nday === D.today() ? ' · aujourd’hui' : '') + '</b><button class="iconbtn" data-a="trNDay" data-n="1" aria-label="Jour suivant">' + Ic('chevron-right') + '</button></div>';
    if (news.st === 'loading' && !news.items.length) return h + '<p class="small muted tx-mt">Chargement…</p>';
    if (news.st === 'err' && !news.items.length) return h + '<p class="small muted tx-mt">Impossible de charger le calendrier (hors ligne ?). <button class="tx-link" data-a="trNLoad">Réessayer</button></p>';
    if (!dayList.length) return h + '<p class="small muted tx-mt">' + (all.length ? 'Aucun événement avec ces filtres.' : 'Aucun événement.') + '</p>' + (news.st === 'err' ? '<p class="tiny muted">Données en cache, actualisation impossible.</p>' : '');
    var lastDay = '';
    dayList.forEach(function (e) {
      var dk = evDay(e.d);
      if (tx.nview === 'week' && dk !== lastDay) { lastDay = dk; h += '<div class="tx-nd">' + esc(cap(dMid(dk))) + '</div>'; }
      var allDay = e.x.impact === 'Holiday';
      h += '<div class="tx-ev"><i class="tx-imp ' + attr(e.x.impact) + '"></i><span class="tm">' + (allDay ? 'Jour entier' : e.d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })) + '</span><span class="tx-tg">' + esc(e.x.country) + '</span><span class="tt">' + esc(e.x.title) + '</span>' +
        (e.x.forecast || e.x.previous ? '<span class="tiny muted fp">' + (e.x.forecast ? 'Prév. ' + esc(e.x.forecast) : '') + (e.x.forecast && e.x.previous ? ' · ' : '') + (e.x.previous ? 'Préc. ' + esc(e.x.previous) : '') + '</span>' : '') + '</div>';
    });
    return h + '<p class="tiny muted tx-mt">' + dayList.length + ' événement' + (dayList.length > 1 ? 's' : '') + ' · heures locales · Forex Factory' + (news.st === 'err' ? ' · actualisation impossible' : '') + '</p>';
  };
  Tx.newsPaint = function () { var el = $('txnews'); if (el) el.innerHTML = Tx.newsBody(); };
  function newsCard() {
    var h = '<div class="card tx-news"><div class="tx-sec in"><h3>Actualités</h3><span class="small muted">Forex Factory · cette semaine</span></div>';
    if (!DB.settings.news.on) return h + '<p class="small muted">Le calendrier économique est chargé depuis un service externe. Il n’est contacté que si vous l’activez.</p><button class="btn" data-a="trNewsOn">' + Ic('newspaper') + 'Activer les actualités</button></div>';
    return h + '<div id="txnews">' + Tx.newsBody() + '</div></div>';
  }
  A.trNewsOn = function () { DB.settings.news.on = true; Tx.save(); App.render(); };
  A.trNLoad = function () { Tx.newsLoad(); };
  A.trNView = function (el) { tx.nview = el.dataset.v; Tx.newsPaint(); };
  A.trNDay = function (el) { tx.nday = D.add(tx.nday, +el.dataset.n); Tx.newsPaint(); };
  var toggleIn = function (arr, k) { var i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else arr.push(k); };
  A.trNImp = function (el) { toggleIn(DB.settings.news.imp, el.dataset.k); Tx.save(); Tx.newsPaint(); };
  A.trNCur = function (el) { toggleIn(DB.settings.news.cur, el.dataset.k); Tx.save(); Tx.newsPaint(); };

  Tx.V.dash = function () {
    var tdy = D.today(), all = DB.trades, tr = C.applyFilters(all, { range: tx.per }), s = C.summary(tr), n7 = C.summary(C.applyFilters(all, { range: '7' }));
    var h = '<div class="hello"><div><h1 class="ttl">' + esc(App.dlabel(tdy)) + '</h1>' + Tx.pill() + '</div><div class="row gap-s">' +
      '<button class="iconbtn" data-a="trPlan" data-d="' + tdy + '" aria-label="Plan du jour">' + Ic('clipboard-list') + '</button><button class="iconbtn" data-a="trShareProfile" aria-label="Partager mon profil">' + Ic('share-2') + '</button></div></div>';
    if (!all.length) h += '<div class="card tx-empty"><div class="tx-ei">' + Ic('chart-candlestick') + '</div><b>Votre journal est vide</b><p class="small muted">Ajoutez un trade pour voir vos statistiques, ou importez un fichier CSV de votre courtier.</p><div class="row gap-s"><button class="btn primary" data-a="trAdd">' + Ic('plus') + 'Ajouter un trade</button><button class="btn" data-a="trCsvPick">' + Ic('upload') + 'Importer un CSV</button></div></div>';
    h += '<div class="tx-dgrid"><div class="card tx-hero tx-full"><div class="tx-hl"><span class="tx-cap">P&amp;L total</span><label class="tx-selw"><select data-c="trPer" aria-label="Période">' + PER.map(function (p) { return '<option value="' + p[0] + '"' + (tx.per === p[0] ? ' selected' : '') + '>' + p[1] + '</option>'; }).join('') + '</select>' + Ic('chevron-down') + '</label></div>' +
      '<div class="tx-big ' + cls(s.pnl) + '">' + money(s.pnl, { sign: true }) + '</div>' +
      '<div class="tx-chips"><span class="tx-chip ' + cls(n7.pnl) + '">' + Ic(n7.pnl < 0 ? 'arrow-down-right' : 'arrow-up-right') + money(n7.pnl, { sign: true }) + ' sur 7 jours</span><span class="tx-chip">' + s.w + ' G / ' + s.l + ' P</span></div>' + Tx.spark(tr, 320, 64) + '</div>';
    h += '<div class="tx-full tx-sec"><h2>Performance</h2><div class="row gap-s"><button class="tx-link" data-a="trTab" data-t="stats">Analyses complètes' + Ic('arrow-right') + '</button><button class="tx-link" data-a="trHide" aria-pressed="' + !!DB.settings.hide + '">' + Ic(DB.settings.hide ? 'eye-off' : 'eye') + (DB.settings.hide ? 'Afficher' : 'Masquer') + ' le P&amp;L</button></div></div>';
    h += Tx.perf(tr);
    h += '<div class="card tx-cum"><div class="tx-sec in"><h3>P&amp;L cumulé</h3><span class="small muted">' + perLabel() + '</span></div>' + (tr.length ? Tx.areaChart(tr) : '<p class="small muted">La courbe apparaîtra avec vos premiers trades.</p>') + '</div>';
    h += weekCard() + discCard() + goalsCard() + '<div class="tx-full">' + newsCard() + '</div></div>';
    h += '<p class="tx-quote">' + Ic('quote') + '<span>' + esc(Tx.quote()) + '</span></p>';
    return h;
  };
  A.trDay = function (el) { if (Tx.openDay) Tx.openDay(el.dataset.d); };
})();
