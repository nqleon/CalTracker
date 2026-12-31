/* CalTracker — Journal de trading : données, calculs, CSV.
   Aucune dépendance à l'interface : tout est testable seul. Les données restent sur l'appareil (clé séparée de CalTracker). */
(function (root) {
  'use strict';
  var KEY = 'caltracker-trade-v1';

  var DEFAULT_LISTS = {
    playbook: ['Retournement', 'Continuation', 'Repli', 'Manipulation'],
    liq: ['Liquidity sweep', 'Equal highs', 'Equal lows', 'Session liquidity', 'Major high', 'Major low', '1:1'],
    conf: ['FVG', 'Order block', 'Breaker', 'Equilibrium', 'Imbalance', 'Liquidity sweep', '50% Displacement', 'Rejection block'],
    confirm: ['iFVG', 'Market structure shift', 'Retest', 'Rejection', 'Speed', 'Judas swing', 'DRD'],
    bonus: ['SMT', 'CISD', 'Displacement'],
    exit: ['BE', 'Plus haut', 'Plus bas', 'SL', '1:1', 'TP'],
    pos: ['Patient', 'Discipliné', 'Concentré', 'Calme', 'Confiant', 'Respecte les règles', 'Sélectif', 'Préparé'],
    neg: ['FOMO', 'Revanche', 'Excès de confiance', 'Impatient', 'Craintif', 'Avide', 'Distrait', 'Frustré', 'Anxieux']
  };
  var SESSIONS = [['asia', 'Asie'], ['london', 'Londres'], ['nyam', 'NY AM'], ['nypm', 'NY PM'], ['none', 'Hors session']];
  var ASSETS = ['Futures', 'Forex', 'Actions', 'Options', 'Crypto', 'Indices', 'CFD', 'Autre'];
  var TYPES = [['scalp', 'Scalp'], ['day', 'Day'], ['swing', 'Swing'], ['position', 'Position']];
  var GRADES = ['A+', 'A', 'B', 'C', 'F'];
  var MOODS = ['Très mauvaise', 'Mauvaise', 'Neutre', 'Bonne', 'Très bonne'];

  /* ---------- petits utilitaires ---------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  /* Dates "AAAA-MM-JJ" : calculées à midi pour ignorer les changements d'heure */
  var D = {
    today: function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    parse: function (s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0); },
    str: function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    add: function (s, n) { var d = D.parse(s); d.setDate(d.getDate() + n); return D.str(d); },
    wd: function (s) { return (D.parse(s).getDay() + 6) % 7; },            /* 0 = lundi */
    monday: function (s) { return D.add(s, -D.wd(s)); },
    ym: function (s) { return String(s).slice(0, 7); },
    num: function (s) { return Math.round(D.parse(s).getTime() / 86400000); },
    daysIn: function (ym) { var p = ym.split('-'); return new Date(+p[0], +p[1], 0).getDate(); },
    addMonth: function (ym, n) { var p = ym.split('-'), d = new Date(+p[0], +p[1] - 1 + n, 1, 12); return d.getFullYear() + '-' + pad(d.getMonth() + 1); },
    /* semaine ISO "AAAA-Www" (lundi → dimanche) */
    week: function (s) {
      var d = D.parse(s); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
      var w1 = new Date(d.getFullYear(), 0, 4, 12);
      var wk = 1 + Math.round(((d - w1) / 86400000 - 3 + ((w1.getDay() + 6) % 7)) / 7);
      return d.getFullYear() + '-W' + pad(wk);
    }
  };

  /* Nombres saisis à la main ou venant d'un export de courtier : "1 250,5", "$1,250.50", "(500)", "−200" */
  function parseMoney(v) {
    if (v == null) return NaN;
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    var s = String(v).trim();
    if (!s) return NaN;
    var neg = /^\(.*\)$/.test(s) || /^[-−–]/.test(s) || /[-−–]$/.test(s);
    var mult = /\d\s*[kK]$/.test(s.replace(/[)\s$€£]+$/, '')) ? 1000 : 1;
    s = s.replace(/[^\d.,]/g, '');
    if (!s) return NaN;
    var lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc >= 0 && ld >= 0) { if (lc > ld) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,/g, ''); }
    else if (lc >= 0) { if (/^\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, ''); else s = s.replace(',', '.'); }
    else if (ld >= 0 && /^\d{1,3}(\.\d{3}){2,}$/.test(s)) s = s.replace(/\./g, '');
    var x = parseFloat(s);
    return isFinite(x) ? (neg ? -x * mult : x * mult) : NaN;
  }

  /* ---------- données ---------- */
  function blank() {
    return {
      v: 1, trades: [], days: {}, weeks: {}, accounts: [], goals: [], lists: clone(DEFAULT_LISTS),
      settings: { hide: false, grid: 'cards', jmode: 'trades', dmode: 'basic', last: {}, cur: '$', filters: {}, startPage: 'hub', sections: { playbook: 1, liq: 1, breakdown: 1, postloss: 1, emotions: 1, perf: 1, notes: 1 }, news: { on: false, imp: ['High', 'Medium'], cur: ['USD'] } }
    };
  }
  function normalize(o) {
    var b = blank();
    if (!o || typeof o !== 'object') return b;
    ['trades', 'accounts', 'goals'].forEach(function (k) { if (Array.isArray(o[k])) b[k] = o[k]; });
    ['days', 'weeks'].forEach(function (k) { if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) b[k] = o[k]; });
    if (o.lists && typeof o.lists === 'object') Object.keys(DEFAULT_LISTS).forEach(function (k) { if (Array.isArray(o.lists[k])) b.lists[k] = o.lists[k].filter(function (x) { return typeof x === 'string' && x; }); });
    if (o.settings && typeof o.settings === 'object') {
      var s = o.settings;
      ['hide'].forEach(function (k) { if (typeof s[k] === 'boolean') b.settings[k] = s[k]; });
      if (s.grid === 'list' || s.grid === 'cards') b.settings.grid = s.grid;
      if (['trades', 'daily', 'weekly'].indexOf(s.jmode) >= 0) b.settings.jmode = s.jmode;
      if (s.dmode === 'adv' || s.dmode === 'basic') b.settings.dmode = s.dmode;
      if (s.last && typeof s.last === 'object') ['asset', 'type', 'account'].forEach(function (k) { if (typeof s.last[k] === 'string') b.settings.last[k] = s.last[k]; });
      if (['$', '€', '£', ''].indexOf(s.cur) >= 0) b.settings.cur = s.cur;
      if (s.filters && typeof s.filters === 'object') b.settings.filters = s.filters;
      if (s.startPage === 'last' || s.startPage === 'hub') b.settings.startPage = s.startPage;
      if (s.sections && typeof s.sections === 'object') Object.keys(b.settings.sections).forEach(function (k) { if (s.sections[k] === 0 || s.sections[k] === 1) b.settings.sections[k] = s.sections[k]; });
      if (s.news && typeof s.news === 'object') {
        if (typeof s.news.on === 'boolean') b.settings.news.on = s.news.on;
        if (Array.isArray(s.news.imp)) b.settings.news.imp = s.news.imp;
        if (Array.isArray(s.news.cur)) b.settings.news.cur = s.news.cur;
      }
    }
    b.trades = b.trades.filter(function (t) { return t && typeof t === 'object' && t.id && /^\d{4}-\d{2}-\d{2}$/.test(t.date || ''); });
    return b;
  }
  var data = null;
  function load() {
    try { var raw = root.localStorage.getItem(KEY); if (raw) { data = normalize(JSON.parse(raw)); return data; } } catch (e) {}
    data = blank(); return data;
  }
  function save() {
    try { root.localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }

  /* ---------- un trade ---------- */
  function R(t) {
    if (isNum(t.rr)) return t.rr;
    if (isNum(t.entry) && isNum(t.exit) && isNum(t.sl) && t.entry !== t.sl) {
      var risk = t.dir === 'short' ? t.sl - t.entry : t.entry - t.sl;
      if (risk > 0) return (t.dir === 'short' ? t.entry - t.exit : t.exit - t.entry) / risk;
    }
    return null;
  }
  function result(t) { var p = +t.pnl || 0; return p > 0 ? 'w' : p < 0 ? 'l' : 'b'; }
  function tmin(s) { var m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(String(s || '')); return m ? (+m[1]) * 3600 + (+m[2]) * 60 + (+(m[3] || 0)) : null; }
  function hold(t) {
    var a = tmin(t.time), b = tmin(t.exitTime);
    if (a == null || b == null) return null;
    var days = t.closeDate && /^\d{4}-\d{2}-\d{2}$/.test(t.closeDate) ? D.num(t.closeDate) - D.num(t.date) : 0;
    var h = b - a + days * 86400;
    return h >= 0 ? h : null;
  }
  function fmtHold(sec) {
    if (sec == null) return '';
    if (sec < 60) return sec + ' s';
    if (sec < 3600) return Math.floor(sec / 60) + ' min' + (sec % 60 >= 30 && sec < 600 ? ' ' + (sec % 60) + ' s' : '');
    if (sec < 86400) return Math.floor(sec / 3600) + ' h ' + pad(Math.floor(sec % 3600 / 60));
    return Math.floor(sec / 86400) + ' j';
  }
  function sortKey(t) { var m = tmin(t.time); return t.date + ' ' + pad(Math.floor((m == null ? 0 : m) / 3600)) + ':' + pad(Math.floor((m == null ? 0 : m) % 3600 / 60)) + ':' + pad((m == null ? 0 : m) % 60) + ' ' + (t.created || 0); }
  function sortAsc(a) { return a.slice().sort(function (x, y) { var p = sortKey(x), q = sortKey(y); return p < q ? -1 : p > q ? 1 : 0; }); }
  function sortDesc(a) { return sortAsc(a).reverse(); }

  /* Session suggérée : l'heure saisie est celle de l'appareil, les sessions sont définies à l'heure de New York */
  function sessionOf(date, time) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(time || '')); if (!m) return '';
    var d = new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), +m[1], +m[2], 0), h;
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(d), ny = {};
      parts.forEach(function (p) { ny[p.type] = p.value; });
      h = (+ny.hour) + (+ny.minute) / 60;
    } catch (e) { return ''; }
    if (h >= 19 || h < 2) return 'asia';
    if (h < 8) return 'london';
    if (h < 12) return 'nyam';
    if (h < 16) return 'nypm';
    return 'none';
  }

  /* Qualité du trade (0-100) : discipline avant tout. Barème simple et visible. */
  function quality(t) {
    var s = 0;
    s += t.followed === true ? 25 : t.followed === false ? 0 : 10;
    if (isNum(t.sl)) s += 15;
    var pr = isNum(t.plannedRR) ? t.plannedRR : null;
    if (pr != null) s += pr >= 2 ? 10 : pr >= 1 ? 5 : 0;
    var g = { 'A+': 20, 'A': 16, 'B': 11, 'C': 6, 'F': 0 }[t.grade]; s += g == null ? 8 : g;
    s += Math.min(9, (t.pos || []).length * 3) - Math.min(12, (t.neg || []).length * 4);
    if (t.notes && String(t.notes).trim().length > 10) s += 5;
    if (t.pics && t.pics.length) s += 5;
    if ((t.playbook || []).length) s += 5;
    if (t.postLoss === 'revenge') s -= 15;
    return Math.max(0, Math.min(100, Math.round(s)));
  }
  function qualityLabel(q) { return q >= 80 ? 'Élite' : q >= 60 ? 'Solide' : q >= 40 ? 'Moyen' : 'Faible'; }

  /* ---------- filtres ---------- */
  function inRange(t, f) {
    var tdy = D.today(), from = null, to = null;
    switch (f.range) {
      case '7': from = D.add(tdy, -6); break;
      case '30': from = D.add(tdy, -29); break;
      case '90': from = D.add(tdy, -89); break;
      case 'month': from = tdy.slice(0, 8) + '01'; break;
      case 'year': from = tdy.slice(0, 5) + '01-01'; break;
      case 'custom': from = f.from || null; to = f.to || null; break;
    }
    return (!from || t.date >= from) && (!to || t.date <= to);
  }
  function applyFilters(trades, f) {
    f = f || {};
    return trades.filter(function (t) {
      if (!inRange(t, f)) return false;
      if (f.result && f.result.length && f.result.indexOf(result(t)) < 0) return false;
      if (f.dir && f.dir !== 'all' && t.dir !== f.dir) return false;
      if (f.sym && f.sym.length && f.sym.indexOf(String(t.sym || '').toUpperCase()) < 0) return false;
      if (f.session && f.session.length && f.session.indexOf(t.session || 'none') < 0) return false;
      if (f.account && f.account.length && f.account.indexOf(t.account || '') < 0) return false;
      if (f.type && f.type.length && f.type.indexOf(t.type || '') < 0) return false;
      if (f.grade && f.grade.length && f.grade.indexOf(t.grade || '') < 0) return false;
      if (f.followed && f.followed !== 'all' && String(t.followed === true ? 'yes' : t.followed === false ? 'no' : 'na') !== f.followed) return false;
      if (f.q) {
        var q = String(f.q).toLowerCase().trim();
        if (q) {
          var hay = [t.sym, t.name, t.notes, (t.playbook || []).join(' '), (t.conf || []).join(' '), (t.confirm || []).join(' '), (t.bonus || []).join(' '), (t.liq || []).join(' '), (t.pos || []).join(' '), (t.neg || []).join(' ')].join(' ').toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
      }
      return true;
    });
  }
  function filterCount(f) {
    f = f || {}; var n = 0;
    if (f.range && f.range !== 'all') n++;
    ['result', 'sym', 'session', 'account', 'type', 'grade'].forEach(function (k) { if (f[k] && f[k].length) n++; });
    if (f.dir && f.dir !== 'all') n++;
    if (f.followed && f.followed !== 'all') n++;
    return n;
  }

  /* ---------- statistiques ---------- */
  function summary(tr) {
    var s = { n: tr.length, w: 0, l: 0, be: 0, pnl: 0, gp: 0, gl: 0, best: null, worst: null }, rs = [], wr = [];
    tr.forEach(function (t) {
      var p = +t.pnl || 0; s.pnl += p;
      if (p > 0) { s.w++; s.gp += p; } else if (p < 0) { s.l++; s.gl += -p; } else s.be++;
      var r = R(t); if (r != null) { rs.push(r); if (p > 0) wr.push(r); }
      if (!s.best || p > (+s.best.pnl || 0)) s.best = t;
      if (!s.worst || p < (+s.worst.pnl || 0)) s.worst = t;
    });
    s.wr = (s.w + s.l) ? s.w / (s.w + s.l) : null;
    s.pf = s.gl > 0 ? s.gp / s.gl : (s.gp > 0 ? Infinity : null);
    s.avgW = s.w ? s.gp / s.w : 0; s.avgL = s.l ? s.gl / s.l : 0;
    s.ratio = s.avgL > 0 ? s.avgW / s.avgL : null;
    s.avgWinR = mean(wr); s.avgR = mean(rs); s.nR = rs.length;
    s.exp = s.n ? s.pnl / s.n : null;
    return s;
  }
  function dayMap(tr) {
    var m = {};
    tr.forEach(function (t) { var d = m[t.date] || (m[t.date] = { pnl: 0, n: 0, w: 0, l: 0, trades: [] }); d.pnl += +t.pnl || 0; d.n++; if (t.pnl > 0) d.w++; else if (t.pnl < 0) d.l++; d.trades.push(t); });
    return m;
  }
  /* Courbe de P&L cumulé (un point par jour) + repli maximal */
  function curve(tr) {
    var asc = sortAsc(tr), pts = [], cum = 0, peak = 0, maxDD = 0, ddNow = 0, byDay = {}, order = [];
    asc.forEach(function (t) {
      cum += +t.pnl || 0; if (cum > peak) peak = cum; var dd = peak - cum; if (dd > maxDD) maxDD = dd; ddNow = dd;
      if (!byDay[t.date]) { byDay[t.date] = { d: t.date, v: cum }; order.push(t.date); } else byDay[t.date].v = cum;
    });
    order.forEach(function (d) { pts.push(byDay[d]); });
    return { pts: pts, total: cum, maxDD: maxDD, ddNow: ddNow, peak: peak };
  }
  function streaks(tr) {
    var asc = sortAsc(tr), bw = 0, bl = 0, cw = 0, cl = 0, cur = { type: null, n: 0 };
    asc.forEach(function (t) {
      var r = result(t);
      if (r === 'w') { cw++; cl = 0; if (cw > bw) bw = cw; } else if (r === 'l') { cl++; cw = 0; if (cl > bl) bl = cl; } else { cw = 0; cl = 0; }
      if (r === 'b') cur = { type: null, n: 0 }; else if (cur.type === r) cur.n++; else cur = { type: r, n: 1 };
    });
    return { bestWin: bw, bestLoss: bl, cur: cur };
  }
  /* Regroupe par clé (une clé, ou plusieurs pour les étiquettes) */
  function groupBy(tr, keyFn) {
    var g = {};
    tr.forEach(function (t) {
      var ks = keyFn(t); if (ks == null) return; if (!Array.isArray(ks)) ks = [ks];
      ks.forEach(function (k) { if (k === '' || k == null) return; (g[k] || (g[k] = [])).push(t); });
    });
    return Object.keys(g).map(function (k) { var s = summary(g[k]); s.key = k; s.trades = g[k]; return s; });
  }
  function holdBuckets(tr) {
    var B = [['< 1 min', 0, 60], ['1–5 min', 60, 300], ['5–15 min', 300, 900], ['15–60 min', 900, 3600], ['1–4 h', 3600, 14400], ['> 4 h', 14400, Infinity]];
    return B.map(function (b) {
      var xs = tr.filter(function (t) { var h = hold(t); return h != null && h >= b[1] && h < b[2]; });
      var s = summary(xs); s.label = b[0]; return s;
    });
  }
  /* Heures × jours : P&L et nombre de trades (heure de l'appareil) */
  function hourGrid(tr) {
    var g = {};
    tr.forEach(function (t) { var m = tmin(t.time); if (m == null) return; var h = Math.floor(m / 3600), k = D.wd(t.date) + '-' + h; var c = g[k] || (g[k] = { pnl: 0, n: 0 }); c.pnl += +t.pnl || 0; c.n++; });
    return g;
  }

  /* ---------- constats automatiques (à partir de 3 trades par groupe, jamais d'invention) ---------- */
  var WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
  function insights(tr, cur) {
    var out = [], MIN = 3;
    if (tr.length < 5) return out;
    var money = function (v) { return (v < 0 ? '−' : '+') + cur + Math.abs(Math.round(v)).toLocaleString('fr-FR'); };
    var best = function (arr, f) { return arr.slice().sort(function (a, b) { return f(b) - f(a); })[0]; };
    var worst = function (arr, f) { return arr.slice().sort(function (a, b) { return f(a) - f(b); })[0]; };
    var wd = groupBy(tr, function (t) { return String(D.wd(t.date)); }).filter(function (g) { return g.n >= MIN; });
    if (wd.length >= 2) {
      var b = best(wd, function (g) { return g.pnl; }), w = worst(wd, function (g) { return g.pnl; });
      if (b.pnl > 0) out.push({ k: 'wd+', t: 'Votre meilleur jour : le ' + WD[+b.key], d: money(b.pnl) + ' sur ' + b.n + ' trades · ' + Math.round((b.wr || 0) * 100) + ' % de réussite' });
      if (w.pnl < 0 && w.key !== b.key) out.push({ k: 'wd-', t: 'Votre jour le plus coûteux : le ' + WD[+w.key], d: money(w.pnl) + ' sur ' + w.n + ' trades · ' + Math.round((w.wr || 0) * 100) + ' % de réussite' });
    }
    var se = groupBy(tr, function (t) { return t.session || null; }).filter(function (g) { return g.n >= MIN; });
    if (se.length >= 2) {
      var bs = best(se, function (g) { return g.pnl; }), nm = function (k) { var x = SESSIONS.filter(function (s) { return s[0] === k; })[0]; return x ? x[1] : k; };
      if (bs.pnl > 0) out.push({ k: 'se', t: 'Meilleure session : ' + nm(bs.key), d: money(bs.pnl) + ' sur ' + bs.n + ' trades' });
    }
    var pb = groupBy(tr, function (t) { return t.playbook || []; }).filter(function (g) { return g.n >= MIN; });
    if (pb.length >= 1) {
      var bp = best(pb, function (g) { return g.pnl; });
      if (bp.pnl > 0) out.push({ k: 'pb', t: 'Setup qui paie : ' + bp.key, d: money(bp.pnl) + ' · ' + Math.round((bp.wr || 0) * 100) + ' % de réussite sur ' + bp.n + ' trades' });
    }
    var ng = groupBy(tr, function (t) { return t.neg || []; }).filter(function (g) { return g.n >= 2; });
    if (ng.length) {
      var wn = worst(ng, function (g) { return g.pnl; });
      if (wn.pnl < 0) out.push({ k: 'ng', t: wn.key + ' vous a coûté ' + money(wn.pnl), d: 'Sur ' + wn.n + ' trades où vous l\'avez noté' });
    }
    var fy = tr.filter(function (t) { return t.followed === true; }), fn = tr.filter(function (t) { return t.followed === false; });
    if (fy.length >= MIN && fn.length >= MIN) {
      var a = summary(fy), c = summary(fn);
      out.push({ k: 'fp', t: 'Plan respecté : ' + money(a.exp) + ' par trade', d: 'Contre ' + money(c.exp) + ' quand il ne l\'est pas (' + fy.length + ' et ' + fn.length + ' trades)' });
    }
    var lg = tr.filter(function (t) { return t.dir === 'long'; }), sh = tr.filter(function (t) { return t.dir === 'short'; });
    if (lg.length >= MIN && sh.length >= MIN) {
      var sl = summary(lg), ss = summary(sh);
      out.push({ k: 'ls', t: sl.pnl >= ss.pnl ? 'Vous gagnez plus à l\'achat' : 'Vous gagnez plus à la vente', d: 'Achat ' + money(sl.pnl) + ' (' + Math.round((sl.wr || 0) * 100) + ' %) · Vente ' + money(ss.pnl) + ' (' + Math.round((ss.wr || 0) * 100) + ' %)' });
    }
    var hb = holdBuckets(tr).filter(function (g) { return g.n >= MIN; });
    if (hb.length >= 2) {
      var bh = best(hb, function (g) { return g.pnl; });
      if (bh.pnl > 0) out.push({ k: 'hd', t: 'Durée idéale : ' + bh.label, d: money(bh.pnl) + ' sur ' + bh.n + ' trades' });
    }
    var dm = dayMap(tr), days = Object.keys(dm).map(function (k) { return dm[k]; });
    var busy = days.filter(function (d) { return d.n >= 4; }), calm = days.filter(function (d) { return d.n <= 2; });
    if (busy.length >= 2 && calm.length >= 2) {
      out.push({ k: 'ot', t: 'Jours chargés (4 trades ou plus)', d: 'Moyenne ' + money(mean(busy.map(function (d) { return d.pnl; }))) + ' contre ' + money(mean(calm.map(function (d) { return d.pnl; }))) + ' les jours calmes' });
    }
    return out;
  }

  /* ---------- CSV ---------- */
  function csvEscape(v) { v = v == null ? '' : String(v); return /[",\n\r;]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  var CSV_COLS = [['date', 'date'], ['time', 'heure'], ['exitTime', 'heure_sortie'], ['closeDate', 'date_sortie'], ['sym', 'symbole'], ['asset', 'classe'], ['type', 'type'], ['dir', 'sens'], ['session', 'session'], ['account', 'compte'], ['entry', 'entree'], ['exit', 'sortie'], ['sl', 'stop'], ['tp', 'cible'], ['size', 'taille'], ['pnl', 'pnl'], ['plannedRR', 'rr_prevu'], ['rr', 'rr_realise'], ['grade', 'note'], ['followed', 'plan_respecte'], ['playbook', 'playbook'], ['liq', 'liquidite'], ['conf', 'confluences'], ['confirm', 'confirmations'], ['bonus', 'bonus'], ['exitReason', 'raison_sortie'], ['pos', 'emotions_positives'], ['neg', 'emotions_negatives'], ['mae', 'mae'], ['mfe', 'mfe'], ['name', 'nom'], ['notes', 'notes']];
  function toCSV(trades, accounts) {
    var an = {}; (accounts || []).forEach(function (a) { an[a.id] = a.name; });
    var rows = [CSV_COLS.map(function (c) { return c[1]; }).join(',')];
    sortAsc(trades).forEach(function (t) {
      rows.push(CSV_COLS.map(function (c) {
        var v = t[c[0]];
        if (c[0] === 'account') v = an[v] || '';
        else if (c[0] === 'followed') v = v === true ? 'oui' : v === false ? 'non' : '';
        else if (Array.isArray(v)) v = v.join('|');
        return csvEscape(v);
      }).join(','));
    });
    return '\ufeff' + rows.join('\n');
  }
  function parseCSV(text) {
    text = String(text || '').replace(/^\ufeff/, '');
    var first = text.split(/\r?\n/)[0] || '', sep = ',';
    var cnt = function (ch) { return (first.match(new RegExp('\\' + ch, 'g')) || []).length; };
    if (cnt(';') > cnt(',') && cnt(';') >= cnt('\t')) sep = ';'; else if (cnt('\t') > cnt(',')) sep = '\t';
    var rows = [], row = [], cur = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cur); cur = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(function (x) { return x !== ''; })) rows.push(row); row = []; }
      else cur += c;
    }
    row.push(cur); if (row.some(function (x) { return x !== ''; })) rows.push(row);
    return rows;
  }
  var NORM = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var ALIASES = {
    sym: ['symbole', 'symbol', 'instrument', 'ticker', 'contract', 'contrat', 'product', 'market', 'marche'],
    date: ['date', 'trade date', 'open date', 'entry date', 'date d entree', 'opened', 'open time', 'entry time', 'bought timestamp', 'time'],
    time: ['heure', 'entry hour', 'heure entree'],
    exitTime: ['heure sortie', 'exit time'],
    closeDate: ['date sortie', 'close date', 'exit date', 'closed', 'close time', 'sold timestamp'],
    dir: ['sens', 'side', 'direction', 'type de position', 'long short', 'buy sell', 'action'],
    pnl: ['pnl', 'p l', 'p&l', 'profit', 'net p l', 'net pnl', 'realized pnl', 'realized p l', 'profit loss', 'resultat', 'gain', 'net profit'],
    size: ['taille', 'size', 'qty', 'quantity', 'quantite', 'volume', 'lots', 'contracts', 'contrats'],
    entry: ['entree', 'entry', 'entry price', 'prix d entree', 'open price', 'buy price', 'avg entry', 'bought price'],
    exit: ['sortie', 'exit', 'exit price', 'prix de sortie', 'close price', 'sell price', 'avg exit', 'sold price'],
    sl: ['stop', 'stop loss', 'sl'],
    tp: ['cible', 'target', 'take profit', 'tp'],
    notes: ['notes', 'note', 'comment', 'comments', 'commentaire'],
    name: ['nom', 'name', 'title', 'titre'],
    grade: ['grade'],
    type: ['type', 'trade type']
  };
  function mapHeader(h) {
    var out = {}, used = {};
    h.forEach(function (name, i) {
      var n = NORM(name);
      Object.keys(ALIASES).forEach(function (k) {
        if (out[k] != null || used[i]) return;
        if (ALIASES[k].some(function (a) { return NORM(a) === n; })) { out[k] = i; used[i] = 1; }
      });
    });
    return out;
  }
  function parseDateTime(v) {
    var s = String(v || '').trim(), m;
    if (!s) return null;
    m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) return { date: m[1] + '-' + m[2] + '-' + m[3], time: m[4] ? pad(+m[4]) + ':' + m[5] + (m[6] ? ':' + m[6] : '') : '' };
    m = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:[T ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/.exec(s);
    if (m) {
      var a = +m[1], b = +m[2], y = +m[3]; if (y < 100) y += 2000;
      var mo = a, da = b;                       /* ambigu : format américain des courtiers (MM/JJ) sauf si le 1er nombre dépasse 12 */
      if (a > 12) { da = a; mo = b; }
      if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;
      return { date: y + '-' + pad(mo) + '-' + pad(da), time: m[4] ? pad(+m[4]) + ':' + m[5] + (m[6] ? ':' + m[6] : '') : '' };
    }
    return null;
  }
  function sideOf(v) {
    var s = NORM(v);
    if (/^(long|buy|b|achat|acheteur|bull)/.test(s)) return 'long';
    if (/^(short|sell|s|vente|vendeur|bear)/.test(s)) return 'short';
    return null;
  }
  function sig(t) { return [t.date, t.time || '', String(t.sym || '').toUpperCase(), +t.pnl || 0, t.size || ''].join('|'); }
  /* Lit un CSV : renvoie les trades reconnus, le nombre de lignes ignorées et celui de doublons */
  function importCSV(text, existing) {
    var rows = parseCSV(text), res = { trades: [], skipped: 0, dups: 0, cols: [], error: '' };
    if (rows.length < 2) { res.error = 'Fichier vide ou illisible.'; return res; }
    var map = mapHeader(rows[0]);
    res.cols = Object.keys(map);
    if (map.sym == null || map.pnl == null || (map.date == null)) { res.error = 'Colonnes introuvables : il faut au moins le symbole, la date et le P&L.'; return res; }
    var seen = {}; (existing || []).forEach(function (t) { seen[sig(t)] = 1; });
    var g = function (r, k) { return map[k] == null ? '' : (r[map[k]] || '').trim(); };
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], dt = parseDateTime(g(r, 'date')), pnl = parseMoney(g(r, 'pnl'));
      var sym = g(r, 'sym');
      if (!dt || !sym || isNaN(pnl)) { res.skipped++; continue; }
      var t = { id: uid(), date: dt.date, time: dt.time ? dt.time.slice(0, 5) : '', sym: sym.toUpperCase(), pnl: pnl, created: Date.now() + i, src: 'csv' };
      if (map.time != null && g(r, 'time')) t.time = (parseDateTime('2000-01-01 ' + g(r, 'time')) || { time: t.time }).time.slice(0, 5);
      var et = g(r, 'exitTime'); if (et) { var e2 = parseDateTime(et) || parseDateTime('2000-01-01 ' + et); if (e2 && e2.time) t.exitTime = e2.time.slice(0, 5); }
      var cd = parseDateTime(g(r, 'closeDate')); if (cd) { if (cd.date !== t.date) t.closeDate = cd.date; if (!t.exitTime && cd.time) t.exitTime = cd.time.slice(0, 5); }
      var side = sideOf(g(r, 'dir')); t.dir = side || 'long';
      ['size', 'entry', 'exit', 'sl', 'tp'].forEach(function (k) { var v = parseMoney(g(r, k)); if (!isNaN(v)) t[k] = v; });
      if (g(r, 'notes')) t.notes = g(r, 'notes');
      if (g(r, 'name')) t.name = g(r, 'name');
      if (GRADES.indexOf(g(r, 'grade')) >= 0) t.grade = g(r, 'grade');
      t.asset = 'Futures';
      var k = sig(t); if (seen[k]) { res.dups++; continue; } seen[k] = 1;
      res.trades.push(t);
    }
    return res;
  }

  /* Plan / revue d'une journée : un « jour revu » = plan ou revue rempli */
  function dayDone(day) { return !!(day && ((day.plan && day.plan.at) || (day.review && day.review.at))); }

  root.TradeCore = {
    KEY: KEY, DEFAULT_LISTS: DEFAULT_LISTS, SESSIONS: SESSIONS, ASSETS: ASSETS, TYPES: TYPES, GRADES: GRADES, MOODS: MOODS, WD: WD,
    D: D, uid: uid, clone: clone, isNum: isNum, mean: mean, sum: sum, parseMoney: parseMoney,
    blank: blank, normalize: normalize, load: load, save: save, get data() { return data; }, set data(v) { data = v; },
    R: R, result: result, hold: hold, fmtHold: fmtHold, tmin: tmin, sortAsc: sortAsc, sortDesc: sortDesc, sessionOf: sessionOf, quality: quality, qualityLabel: qualityLabel,
    applyFilters: applyFilters, filterCount: filterCount, summary: summary, dayMap: dayMap, curve: curve, streaks: streaks, groupBy: groupBy, holdBuckets: holdBuckets, hourGrid: hourGrid,
    insights: insights, toCSV: toCSV, parseCSV: parseCSV, importCSV: importCSV, parseDateTime: parseDateTime, dayDone: dayDone, sig: sig
  };
})(typeof window !== 'undefined' ? window : globalThis);
