/* Moteur de calcul : tendance de poids, dépense estimée, objectifs, jours spéciaux, bilan. */
(function (root) {
  'use strict';
  var KCAL_KG = 7700;
  var DAY = 86400000;
  var CARB_MIN = 80;

  function pad(n) { return String(n).padStart(2, '0'); }
  function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parse(s) { var a = s.split('-').map(Number); return new Date(a[0], a[1] - 1, a[2], 12); }
  function num(s) { var a = s.split('-').map(Number); return Math.round(Date.UTC(a[0], a[1] - 1, a[2]) / DAY); }
  function add(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
  function today() { return fmt(new Date()); }
  function weekday(s) { return (parse(s).getDay() + 6) % 7; } // lundi = 0
  function mondayOf(s) { return add(s, -weekday(s)); }
  function clamp(x, a, b) { return Math.min(b, Math.max(a, x)); }
  function rnd(x, s) { s = s || 1; return Math.round(x / s) * s; }

  /* ---------- Tendance de poids (moyenne mobile exponentielle, tenant compte des trous) ---------- */
  function trendSeries(weights) {
    var ds = Object.keys(weights).sort(), out = [], t = null, prev = null;
    ds.forEach(function (d) {
      var w = weights[d];
      if (!(w > 0)) return;
      if (t === null) t = w;
      else {
        var dt = Math.max(1, num(d) - num(prev));
        var a = 1 - Math.pow(0.9, dt);
        t = t + a * (w - t);
      }
      prev = d;
      out.push({ d: d, w: w, t: t });
    });
    return out;
  }
  function trendAt(series, d) {
    var r = null;
    for (var i = 0; i < series.length; i++) { if (series[i].d <= d) r = series[i]; else break; }
    return r ? r.t : (series.length ? series[0].t : null);
  }
  function latestTrend(state) {
    var s = trendSeries(state.weights);
    return s.length ? s[s.length - 1].t : null;
  }
  function weightNow(state) {
    var t = latestTrend(state);
    return t || state.profile.weight0 || 75;
  }
  function rate(series, todayStr, days) {
    days = days || 14;
    var lo = num(todayStr) - days;
    var pts = series.filter(function (p) { return num(p.d) >= lo; });
    if (pts.length < 4) return null;
    var x0 = num(pts[0].d);
    var span = num(pts[pts.length - 1].d) - x0;
    if (span < 6) return null;
    var n = pts.length, sx = 0, sy = 0, sxy = 0, sxx = 0;
    pts.forEach(function (p) { var x = num(p.d) - x0, y = p.t; sx += x; sy += y; sxy += x * y; sxx += x * x; });
    var den = n * sxx - sx * sx;
    if (!den) return null;
    var slope = (n * sxy - sx * sy) / den;
    var kgWk = slope * 7;
    var last = pts[pts.length - 1].t;
    return { kgWk: kgWk, pctWk: kgWk / last * 100, n: n, span: span };
  }

  /* ---------- Dépense de base (formule) ---------- */
  function bmr(p, w) {
    if (p.bf > 3 && p.bf < 60) return 370 + 21.6 * (w * (1 - p.bf / 100));
    return 10 * w + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161);
  }
  function formulaTDEE(p, w) { return bmr(p, w) * p.activity; }

  /* ---------- Journal ---------- */
  function dayTotals(state, d) {
    var L = state.log[d], t = { k: 0, p: 0, c: 0, f: 0, n: 0 };
    if (L && L.e) L.e.forEach(function (e) { t.k += e.k; t.p += e.p; t.c += e.c; t.f += e.f; t.n++; });
    return t;
  }
  function isCounted(state, d) {
    var L = state.log[d];
    if (!L || L.skip) return false;
    var t = dayTotals(state, d);
    return t.k >= Math.max(800, 0.45 * (state.targets.kcal || 0));
  }

  /* ---------- Dépense observée ---------- */
  function observedTDEE(state, todayStr) {
    var series = trendSeries(state.weights);
    if (series.length < 4) return null;
    var end = add(todayStr, -1);
    var first = series[0].d;
    var logDates = Object.keys(state.log).sort();
    if (logDates.length) first = first > logDates[0] ? first : logDates[0];
    var start = add(end, -20);
    if (start < first) start = first;
    var ph = state.phase.start;
    if (ph && start < add(ph, 5) && num(end) - num(add(ph, 5)) >= 9) start = add(ph, 5);
    var N = num(end) - num(start) + 1;
    if (N < 10) return null;
    var wIn = series.filter(function (p) { return p.d >= start && p.d <= end; }).length;
    if (wIn < 4) return null;
    var logged = 0, sum = 0;
    for (var d = start; d <= end; d = add(d, 1)) {
      if (isCounted(state, d)) { logged++; sum += dayTotals(state, d).k; }
    }
    if (logged < 7) return null;
    var avg = sum / logged;
    var t0 = trendAt(series, add(start, -1)), t1 = trendAt(series, end);
    var delta = t1 - t0;
    var obs = avg - delta * KCAL_KG / N;
    return { obs: obs, logged: logged, N: N, avg: avg, delta: delta, coverage: logged / N, start: start, end: end };
  }

  function estimateTDEE(state, todayStr) {
    var W = weightNow(state);
    var form = formulaTDEE(state.profile, W);
    var o = observedTDEE(state, todayStr);
    var prev = state.targets.tdee || null;
    var conf = 0, comp = form, src = 'formule';
    if (o) {
      var obsC = clamp(o.obs, form * 0.7, form * 1.35);
      conf = clamp((o.logged - 6) / 12, 0, 1) * (o.coverage >= 0.6 ? 1 : o.coverage / 0.6);
      comp = conf * obsC + (1 - conf) * (prev && state.targets.tdeeSrc !== 'formule' ? prev : form);
      src = conf >= 0.75 ? 'observée' : 'mixte';
    }
    var est = comp;
    if (prev && o) est = prev + clamp(comp - prev, -250, 250);
    return { tdee: Math.round(est), formula: Math.round(form), obs: o, conf: conf, src: src, W: W };
  }

  /* ---------- Objectifs ---------- */
  function floorKcal(state, W) {
    var b = bmr(state.profile, W);
    return Math.max(b, state.profile.sex === 'm' ? 1500 : 1200);
  }

  function computeBase(state, tdee, W) {
    var ph = state.phase, type = ph.type, r = (ph.rate || 0) / 100;
    var kcal, notes = [];
    if (type === 'cut' || type === 'minicut') {
      var def = r * W * KCAL_KG / 7;
      var cap = type === 'minicut' ? 0.30 : 0.25;
      if (def > cap * tdee) { def = cap * tdee; notes.push('Déficit plafonné à ' + Math.round(cap * 100) + ' % de la dépense.'); }
      kcal = tdee - def;
    } else if (type === 'bulk') {
      var sur = Math.min(r * W * KCAL_KG / 7, 0.15 * tdee);
      kcal = tdee + sur;
    } else if (type === 'reverse') {
      kcal = Math.min(ph.rampKcal || tdee, reverseGoal(state, tdee, W));
    } else { kcal = tdee; }
    var fl = floorKcal(state, W);
    if (kcal < fl) { kcal = fl; notes.push('Plancher de sécurité atteint (' + Math.round(fl) + ' kcal).'); }
    return { kcal: rnd(kcal, 5), notes: notes };
  }
  function reverseGoal(state, tdee, W) {
    if (state.phase.goal === 'bulk') return tdee + Math.min(0.0025 * W * KCAL_KG / 7, 0.1 * tdee);
    return tdee;
  }

  function macrosFor(kcal, profile, W) {
    var p = profile.pG, f = profile.fG, warn = [];
    var c = (kcal - 4 * p - 9 * f) / 4;
    var fMin = Math.round(0.5 * W);
    if (c < CARB_MIN) {
      var need = (CARB_MIN - c) * 4 / 9;
      var nf = Math.max(fMin, f - need);
      if (nf < f) { warn.push('fat'); f = nf; }
      c = (kcal - 4 * p - 9 * f) / 4;
    }
    if (c < 40) warn.push('lowcarb');
    f = Math.round(f);
    c = Math.max(0, Math.round((kcal - 4 * p - 9 * f) / 4));
    return { kcal: Math.round(4 * p + 4 * c + 9 * f), p: p, c: c, f: f, warn: warn };
  }

  /* Cible de base (hors jours spéciaux) à partir de l'état courant */
  function refreshTargets(state, todayStr, opts) {
    opts = opts || {};
    var est = estimateTDEE(state, todayStr);
    var base = computeBase(state, est.tdee, est.W);
    state.targets.tdee = est.tdee;
    state.targets.tdeeSrc = est.src;
    state.targets.kcal = base.kcal;
    state.targets.updated = todayStr;
    return { est: est, base: base };
  }

  /* ---------- Jours spéciaux ---------- */
  function pattern(state) {
    var base = state.targets, sp = state.special, ph = state.phase.type;
    var refeedOn = !!(sp.refeedOn && sp.refeedDay != null && (ph === 'cut' || ph === 'minicut') && base.tdee > base.kcal + 100);
    var restSet = (sp.restDays || []).filter(function (d) { return !(refeedOn && d === sp.refeedDay); });
    var nF = refeedOn ? 1 : 0, nR = restSet.length, nT = 7 - nR - nF;
    var restDelta = Math.round(base.kcal * (sp.restCut || 8) / 100);
    var refK = refeedOn ? Math.round(base.tdee) : base.kcal;
    var restK = base.kcal - restDelta;
    var trainK = nT > 0 ? (7 * base.kcal - nF * refK - nR * restK) / nT : base.kcal;
    var out = [];
    for (var wd = 0; wd < 7; wd++) {
      if (refeedOn && wd === sp.refeedDay) out.push({ type: 'refeed', kcal: refK });
      else if (restSet.indexOf(wd) >= 0) out.push({ type: 'rest', kcal: restK });
      else out.push({ type: 'train', kcal: trainK });
    }
    return { days: out, restK: restK, refK: refK, refeedOn: refeedOn };
  }

  function dayTarget(state, d, noComp) {
    var W = weightNow(state), pat = pattern(state), wd = weekday(d);
    var auto = pat.days[wd], type = auto.type, L = state.log[d];
    if (L && L.type) type = L.type;
    var kcal;
    if (type === 'refeed') kcal = (pat.refeedOn ? pat.refK : Math.max(state.targets.kcal, state.targets.tdee || state.targets.kcal));
    else if (type === 'rest') kcal = pat.restK;
    else if (type === 'normal') kcal = state.targets.kcal;
    else kcal = (auto.type === 'train') ? auto.kcal : state.targets.kcal;
    var comp = 0;
    if (!noComp) {
      var t0 = today();
      for (var i = 1; i <= 2; i++) {
        var dd = add(d, -i);
        var LL = state.log[dd];
        if (LL && LL.resto && dd < t0) {
          var over = dayTotals(state, dd).k - dayTarget(state, dd, true).kcal;
          if (over > 150) comp += Math.min(Math.min(over * 0.5, 500) / 2, 250);
        }
      }
      comp = Math.round(comp);
    }
    var p = state.profile.pG, f = state.profile.fG;
    if (type === 'refeed') f = Math.round(0.7 * f);
    var c = (kcal - comp - 4 * p - 9 * f) / 4;
    if (c < 50) c = 50;
    c = Math.round(c);
    return { type: type, kcal: Math.round(4 * p + 4 * c + 9 * f), p: p, c: c, f: f, comp: comp };
  }

  /* ---------- Bilan hebdomadaire ---------- */
  function weekStats(state, monday, todayStr) {
    var series = trendSeries(state.weights);
    var days = [], sumK = 0, sumP = 0, nLog = 0, nOk = 0, nProt = 0, wSum = 0, wN = 0;
    for (var i = 0; i < 7; i++) {
      var d = add(monday, i);
      var tg = dayTarget(state, d, true);
      var t = dayTotals(state, d);
      var counted = d < todayStr && isCounted(state, d);
      days.push({ d: d, t: t, tg: tg, counted: counted });
      if (counted) {
        nLog++; sumK += t.k; sumP += t.p;
        if (Math.abs(t.k - tg.kcal) <= 0.1 * tg.kcal) nOk++;
        if (t.p >= 0.9 * tg.p) nProt++;
      }
      if (state.weights[d]) { wSum += state.weights[d]; wN++; }
    }
    var end = add(monday, 6);
    var tS = trendAt(series, add(monday, -1)), tE = trendAt(series, end < todayStr ? end : todayStr);
    var prevMon = add(monday, -7), pw = 0, pn = 0;
    for (var j = 0; j < 7; j++) { var w = state.weights[add(prevMon, j)]; if (w) { pw += w; pn++; } }
    return {
      days: days, nLog: nLog, avgK: nLog ? sumK / nLog : 0, avgP: nLog ? sumP / nLog : 0,
      nOk: nOk, nProt: nProt, avgW: wN ? wSum / wN : null, wN: wN,
      prevAvgW: pn ? pw / pn : null,
      trendStart: tS, trendEnd: tE, trendDelta: (tS != null && tE != null && wN) ? tE - tS : null
    };
  }

  /* ---------- Contrôle hebdomadaire (ajustement) ---------- */
  function checkinDue(state, todayStr) {
    var last = state.targets.updated;
    if (!last) return true;
    return num(todayStr) - num(last) >= 7;
  }

  function checkin(state, todayStr) {
    var est = estimateTDEE(state, todayStr);
    var W = est.W, ph = state.phase, lines = [];
    var series = trendSeries(state.weights);
    var rt = rate(series, todayStr, 14);
    var cur = state.targets.kcal;
    var res = { est: est, rate: rt, cur: cur, newKcal: cur, delta: 0, skip: false, hold: false, lines: lines, newRamp: null };
    var o = est.obs;
    if (o) lines.push('Dépense observée : ' + Math.round(o.obs) + ' kcal/j (apport moyen ' + Math.round(o.avg) + ' kcal sur ' + o.logged + ' jours notés, tendance ' + (o.delta >= 0 ? '+' : '') + o.delta.toFixed(2).replace('.', ',') + ' kg).');
    lines.push('Dépense retenue : ' + est.tdee + ' kcal/j (' + est.src + '; formule : ' + est.formula + ').');
    var targetRate = ph.type === 'cut' || ph.type === 'minicut' ? -(ph.rate || 0) : (ph.type === 'bulk' ? (ph.rate || 0) : 0);
    if (rt) lines.push('Rythme réel (14 j) : ' + (rt.pctWk >= 0 ? '+' : '') + rt.pctWk.toFixed(2).replace('.', ',') + ' %/sem — visé : ' + (targetRate >= 0 ? '+' : '') + targetRate.toFixed(2).replace('.', ',') + ' %/sem.');

    if (!est.obs && ph.type !== 'reverse') {
      res.skip = true;
      res.reason = 'Pas assez de données fiables (il faut environ 10 jours avec au moins 4 pesées et 7 jours d’alimentation notés). Objectifs inchangés.';
      return res;
    }
    var base;
    if (ph.type === 'reverse') {
      var goalK = reverseGoal(state, est.tdee, W);
      var ramp = ph.rampKcal || cur;
      var fast = rt && rt.pctWk > 0.35;
      if (ramp >= goalK - 5) {
        res.newKcal = rnd(goalK, 5); res.newRamp = res.newKcal; res.done = true;
        lines.push('Objectif de récupération atteint : vous pouvez passer en maintien ou prise de masse.');
      } else if (fast) {
        res.hold = true; res.newKcal = cur; res.newRamp = ramp;
        lines.push('Le poids remonte déjà vite (> 0,35 %/sem) : on garde le même apport cette semaine.');
      } else {
        res.newRamp = Math.min(goalK, ramp + (ph.step || 150));
        res.newKcal = rnd(res.newRamp, 5);
        lines.push('Remontée progressive : +' + (ph.step || 150) + ' kcal (glucides) cette semaine.');
      }
    } else {
      base = computeBase(state, est.tdee, W);
      var diff = base.kcal - cur;
      var lim = 200;
      var step = clamp(diff, -lim, lim);
      if (Math.abs(step) < 30) step = 0;
      res.newKcal = rnd(cur + step, 5);
      base.notes.forEach(function (n) { lines.push(n); });
    }
    res.delta = res.newKcal - cur;
    if (res.delta === 0 && !res.hold) lines.push('Les objectifs restent inchangés (écart < 30 kcal).');
    else if (res.delta) lines.push('Nouvel objectif : ' + res.newKcal + ' kcal (' + (res.delta > 0 ? '+' : '') + res.delta + '), via les glucides ; protéines et lipides inchangés.');
    return res;
  }

  function applyCheckin(state, res, todayStr) {
    if (res.skip) return;
    state.targets.kcal = res.newKcal;
    state.targets.tdee = res.est.tdee;
    state.targets.tdeeSrc = res.est.src;
    state.targets.updated = todayStr;
    if (res.newRamp != null) state.phase.rampKcal = res.newRamp;
    state.history.push({
      d: todayStr, kcal: res.newKcal, tdee: res.est.tdee, src: res.est.src,
      rate: res.rate ? +res.rate.pctWk.toFixed(2) : null, phase: state.phase.type, delta: res.delta
    });
    if (state.history.length > 200) state.history.shift();
  }

  /* ---------- Phases ---------- */
  function startPhase(state, type, opts, todayStr) {
    opts = opts || {};
    var prev = state.phase;
    var est = estimateTDEE(state, todayStr);
    var ph = { type: type, start: todayStr, rate: 0, weeks: null, returnTo: null, step: 150, goal: 'maintain', rampKcal: null };
    ph.prevRate = (prev.type === 'minicut' || prev.type === 'dietbreak') ? prev.prevRate : prev.rate;
    if (type === 'cut') ph.rate = opts.rate != null ? opts.rate : 0.6;
    if (type === 'minicut') { ph.rate = Math.min(1.0, opts.rate != null ? opts.rate : 0.9); ph.weeks = opts.weeks || 3; ph.returnTo = opts.returnTo || (prev.type === 'minicut' ? prev.returnTo : prev.type) || 'maintain'; }
    if (type === 'bulk') ph.rate = opts.rate != null ? opts.rate : 0.25;
    if (type === 'dietbreak') { ph.weeks = opts.weeks || 1; ph.returnTo = opts.returnTo || (prev.type === 'dietbreak' ? prev.returnTo : prev.type) || 'cut'; ph.rate = (prev.rate || 0.6); }
    if (opts.rate == null && (type === 'cut' || type === 'bulk') && false) {}
    if (type === 'reverse') { ph.step = opts.step || 150; ph.goal = opts.goal || 'maintain'; ph.rampKcal = state.targets.kcal; ph.rate = 0.25; }
    if (type === 'maintain') ph.rate = 0;
    state.phase = ph;
    var base = computeBase(state, est.tdee, est.W);
    state.targets.tdee = est.tdee;
    state.targets.tdeeSrc = est.src;
    state.targets.kcal = base.kcal;
    state.targets.updated = todayStr;
    return ph;
  }

  function phaseInfo(state, todayStr) {
    var ph = state.phase, days = num(todayStr) - num(ph.start);
    var info = { days: days, week: Math.floor(days / 7) + 1, endsOn: null, over: false };
    if (ph.weeks) {
      info.endsOn = add(ph.start, ph.weeks * 7 - 1);
      info.over = todayStr > info.endsOn;
    }
    return info;
  }

  /* ---------- Alertes ---------- */
  function alerts(state, todayStr) {
    var out = [], ph = state.phase, info = phaseInfo(state, todayStr);
    var series = trendSeries(state.weights);
    var W = weightNow(state), rt = rate(series, todayStr, 14);
    var lastW = series.length ? series[series.length - 1].d : null;
    if (info.over && ph.type === 'minicut') out.push({ lvl: 'info', id: 'minicut-end', text: 'Votre mini-coupure est terminée. Passez à une période de récupération (remontée progressive des calories).', go: 'phase' });
    if (info.over && ph.type === 'dietbreak') out.push({ lvl: 'info', id: 'break-end', text: 'Votre pause (diet break) est terminée. Vous pouvez reprendre la phase précédente.', go: 'phase' });
    if (ph.type === 'cut' && info.days >= 70) out.push({ lvl: 'info', id: 'long-cut', text: 'Cela fait plus de 10 semaines de sèche : une pause de 1 à 2 semaines au maintien peut aider (voir « Modes »).', go: 'phase' });
    if ((ph.type === 'cut' || ph.type === 'minicut') && state.profile.goalWeight && latestTrend(state) && latestTrend(state) <= state.profile.goalWeight) out.push({ lvl: 'info', id: 'goal', text: 'Poids objectif atteint (tendance). Passez en récupération pour remonter doucement.', go: 'phase' });
    if (rt && (ph.type === 'cut' || ph.type === 'minicut') && rt.pctWk < -1.25 && rt.span >= 10) out.push({ lvl: 'warn', id: 'fast', text: 'Perte de poids supérieure à 1,25 %/sem : trop rapide pour préserver le muscle. Les calories vont être relevées au prochain bilan.' });
    if (rt && ph.type === 'bulk' && rt.pctWk > 0.6 && rt.span >= 10) out.push({ lvl: 'warn', id: 'fastgain', text: 'Prise de poids supérieure à 0,6 %/sem : surplus probablement trop élevé.' });
    if (lastW && num(todayStr) - num(lastW) >= 7) out.push({ lvl: 'info', id: 'noweight', text: 'Aucune pesée depuis ' + (num(todayStr) - num(lastW)) + ' jours : la tendance et les ajustements en ont besoin.', go: 'weight' });
    var s0 = state.profile.pWeight || W;
    if (Math.abs(W - s0) / s0 > 0.05) out.push({ lvl: 'info', id: 'recalc', text: 'Votre poids a changé de plus de 5 % depuis le calcul des protéines et lipides. Pensez à les recalculer (Plus › Profil).', go: 'profile' });
    var m = macrosFor(state.targets.kcal, state.profile, W);
    if (m.warn.indexOf('lowcarb') >= 0) out.push({ lvl: 'warn', id: 'lowcarb', text: 'Glucides très bas : envisagez une pause (diet break) ou un rythme de perte plus lent.', go: 'phase' });
    if (state.settings.lastExport == null || num(todayStr) - num(state.settings.lastExport) >= 14) {
      if (Object.keys(state.weights).length + Object.keys(state.log).length > 5) out.push({ lvl: 'info', id: 'backup', text: 'Pensez à exporter une sauvegarde de vos données (Plus › Données).', go: 'data' });
    }
    return out;
  }

  var api = {
    KCAL_KG: KCAL_KG, CARB_MIN: CARB_MIN,
    fmt: fmt, parse: parse, num: num, add: add, today: today, weekday: weekday, mondayOf: mondayOf, clamp: clamp, rnd: rnd,
    trendSeries: trendSeries, trendAt: trendAt, latestTrend: latestTrend, weightNow: weightNow, rate: rate,
    bmr: bmr, formulaTDEE: formulaTDEE, dayTotals: dayTotals, isCounted: isCounted,
    observedTDEE: observedTDEE, estimateTDEE: estimateTDEE, computeBase: computeBase, macrosFor: macrosFor,
    refreshTargets: refreshTargets, pattern: pattern, dayTarget: dayTarget, weekStats: weekStats,
    checkinDue: checkinDue, checkin: checkin, applyCheckin: applyCheckin, startPhase: startPhase,
    phaseInfo: phaseInfo, alerts: alerts, reverseGoal: reverseGoal, floorKcal: floorKcal
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
