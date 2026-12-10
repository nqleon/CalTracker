/* NutriMuscu — interface (partie 2 : Plus, bilan, modes, aliments, profil, données, guide, démarrage) */
(function () {
  'use strict';
  var App = window.App, E = App.E, P = App.P, S = App.S, ui = App.ui, A = App.A, V = App.V, M = App.M, I = App.I;
  var esc = App.esc, fr = App.fr, $ = App.$, parseNum = App.parseNum, commit = App.commit, render = App.render, toast = App.toast, dlabel = App.dlabel, norm = App.norm;
  var PHASES = App.PHASES;

  function back() { return '<button class="back" data-a="back">‹ Retour</button>'; }
  A.back = function () { ui.sub = null; render(); };
  function targetsNow() {
    var W = E.weightNow(S), t = E.dayTarget(S, E.today(), true);
    return { W: W, t: t };
  }
  function seg(name, opts, cur) {
    return '<div class="seg">' + opts.map(function (o) { return '<button class="' + (String(cur) === String(o[0]) ? 'on' : '') + '" data-a="fseg" data-n="' + name + '" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  A.fseg = function (el) { var v = el.dataset.v; ui.f[el.dataset.n] = isNaN(+v) || v === '' ? v : +v; ui.modalKeep = true; render(); };
  I.frm = function (el) {
    ui.f[el.dataset.n] = +el.value;
    var l = $('lbl-' + el.dataset.n); if (l) l.textContent = el.dataset.fmt === 'pct' ? fr(+el.value, 2) + ' %/sem' : el.value;
    var pv = $('pv-' + el.dataset.n); if (pv && el.dataset.pv) pv.textContent = rateHint(+el.value, el.dataset.pv);
  };
  function rateHint(rate, kind) {
    var W = E.weightNow(S), kg = rate / 100 * W, kc = Math.round(kg * E.KCAL_KG / 7);
    return '≈ ' + (kind === 'gain' ? '+' : '−') + fr(kg, 2) + ' kg/sem · ' + (kind === 'gain' ? '+' : '−') + fr(kc) + ' kcal/jour';
  }

  /* ---------- Menu Plus ---------- */
  V.more = function () {
    var q = targetsNow(), ph = S.phase, info = E.phaseInfo(S, E.today());
    var h = '<h1>Plus</h1>';
    h += '<div class="card"><div class="row between"><b>' + PHASES[ph.type] + '</b><span class="tag gray">Semaine ' + info.week + '</span></div>' +
      '<div class="grid4 mt"><div class="stat"><b class="num">' + fr(q.t.kcal) + '</b><span>kcal</span></div><div class="stat"><b class="num">' + q.t.p + '</b><span>Prot. g</span></div><div class="stat"><b class="num">' + q.t.c + '</b><span>Gluc. g</span></div><div class="stat"><b class="num">' + q.t.f + '</b><span>Lip. g</span></div></div>' +
      '<p class="tiny muted mt-s">Dépense estimée : ' + fr(S.targets.tdee) + ' kcal/j (' + esc(S.targets.tdeeSrc) + '). Valeurs d’un jour d’entraînement standard.</p></div>';
    var due = E.checkinDue(S, E.today());
    var items = [
      ['checkin', '📊', 'Bilan hebdomadaire', due ? 'Prêt — ajustement possible' : 'Résumé de la semaine et ajustements'],
      ['modes', '🎚️', 'Objectif et jours spéciaux', 'Sèche, mini-coupure, repos, réalimentation, récupération'],
      ['foods', '🥦', 'Mes aliments', S.foods.filter(function (f) { return f.en; }).length + ' cochés sur ' + S.foods.length],
      ['guide', '📖', 'Guide : comment ça marche', 'Les calculs expliqués simplement'],
      ['profile', '👤', 'Profil et réglages', 'Âge, taille, activité, macros, thème'],
      ['data', '💾', 'Mes données', 'Exporter, importer, sauvegarder']
    ];
    items.forEach(function (it) {
      h += '<button class="list-btn" data-a="sub" data-s="' + it[0] + '"><span class="ic">' + it[1] + '</span><div class="grow"><b>' + it[2] + '</b><div class="small muted">' + it[3] + '</div></div><span class="go">›</span></button>';
    });
    h += '<p class="tiny muted center mt">NutriMuscu · toutes les données restent sur cet appareil</p>';
    return h;
  };
  A.sub = function (el) { ui.sub = el.dataset.s; ui.f = {}; render(); };

  /* ---------- Bilan hebdomadaire ---------- */
  V.checkin = function () {
    var t0 = E.today(), mon = E.add(E.mondayOf(t0), 7 * ui.weekOff), st = E.weekStats(S, mon, t0);
    var h = back() + '<h1>Bilan hebdomadaire</h1>';
    h += '<div class="row between mb"><button class="iconbtn" data-a="weekNav" data-v="-1">‹</button><b>Semaine du ' + esc(dlabel(mon)) + '</b><button class="iconbtn" data-a="weekNav" data-v="1"' + (ui.weekOff >= 0 ? ' disabled style="opacity:.3"' : '') + '>›</button></div>';
    var maxK = 0; st.days.forEach(function (d) { maxK = Math.max(maxK, d.t.k, d.tg.kcal * 1.15); });
    h += '<div class="card"><div class="wkbars">' + st.days.map(function (d, i) {
      var hgt = maxK ? Math.max(3, d.t.k / maxK * 70) : 3, cls = !d.counted ? 'off' : (d.t.k > d.tg.kcal * 1.1 ? 'over' : '');
      return '<div><span class="tiny num">' + (d.t.k ? fr(d.t.k / 100, 0) : '') + '</span><i class="' + cls + '" style="height:' + hgt + 'px"></i>' + App.DAYL[i] + '</div>';
    }).join('') + '</div><p class="tiny muted mt-s">Hauteur = kcal (en centaines). Gris : jour non compté ou en cours.</p></div>';
    var diffW = st.avgW != null && st.prevAvgW != null ? st.avgW - st.prevAvgW : null;
    h += '<div class="grid2 mb">' +
      '<div class="stat"><b class="num">' + st.nLog + ' / 7</b><span>Jours notés</span></div>' +
      '<div class="stat"><b class="num">' + (st.nLog ? fr(st.avgK) : '—') + '</b><span>kcal moyennes</span></div>' +
      '<div class="stat"><b class="num">' + (st.nLog ? fr(st.avgP) + ' g' : '—') + '</b><span>Protéines moyennes</span></div>' +
      '<div class="stat"><b class="num">' + st.nOk + ' / ' + st.nLog + '</b><span>Jours à ±10 % de la cible</span></div>' +
      '<div class="stat"><b class="num">' + (st.avgW != null ? fr(st.avgW, 1) + ' kg' : '—') + '</b><span>Poids moyen' + (diffW != null ? ' (' + (diffW >= 0 ? '+' : '') + fr(diffW, 2) + ' vs sem. préc.)' : '') + '</span></div>' +
      '<div class="stat"><b class="num">' + (st.trendDelta != null ? (st.trendDelta >= 0 ? '+' : '') + fr(st.trendDelta, 2) + ' kg' : '—') + '</b><span>Variation de tendance</span></div></div>';
    if (st.nLog && st.nProt < st.nLog * 0.6) h += '<div class="banner warn"><div class="grow">Protéines sous la cible la plupart des jours : c’est le levier le plus utile pour préserver le muscle.</div></div>';
    // ajustement
    var res = E.checkin(S, t0), due = E.checkinDue(S, t0);
    h += '<h2>Ajustement des objectifs</h2><div class="card">';
    if (res.skip) h += '<p>' + esc(res.reason) + '</p>';
    else {
      h += '<ul style="margin:0 0 10px;padding-left:18px">' + res.lines.map(function (l) { return '<li class="small" style="margin-bottom:4px">' + esc(l) + '</li>'; }).join('') + '</ul>';
    }
    if (!res.skip) {
      h += '<button class="btn primary block" data-a="applyCheckin">' + (res.delta ? 'Appliquer : ' + fr(res.newKcal) + ' kcal (' + (res.delta > 0 ? '+' : '') + res.delta + ')' : (due ? 'Valider le bilan' : 'Recalculer maintenant')) + '</button>';
    }
    h += '<p class="tiny muted mt-s">' + (S.settings.auto ? 'Ajustement automatique actif : le bilan s’applique tout seul tous les 7 jours si les données sont suffisantes.' : 'Ajustement manuel : validez le bilan vous-même.') + ' Dernier changement : ' + (S.targets.updated ? esc(dlabel(S.targets.updated)) : '—') + '.</p></div>';
    if (S.history.length) {
      h += '<h2>Historique</h2><div class="card" style="padding:4px 14px">' + S.history.slice(-8).reverse().map(function (x) {
        return '<div class="item"><div class="grow">' + esc(dlabel(x.d)) + '<div class="tiny muted">' + esc(PHASES[x.phase] || '') + (x.rate != null ? ' · ' + (x.rate >= 0 ? '+' : '') + fr(x.rate, 2) + ' %/sem' : '') + '</div></div><div class="right num"><b>' + fr(x.kcal) + '</b> kcal<div class="tiny muted">' + (x.delta ? (x.delta > 0 ? '+' : '') + x.delta : '=') + ' · dép. ' + fr(x.tdee) + '</div></div></div>';
      }).join('') + '</div>';
    }
    return h;
  };
  A.weekNav = function (el) { ui.weekOff = Math.min(0, ui.weekOff + (+el.dataset.v)); render(); };
  A.applyCheckin = function () {
    var res = E.checkin(S, E.today());
    if (res.skip) { toast('Données insuffisantes'); return; }
    E.applyCheckin(S, res, E.today()); commit();
    toast(res.delta ? 'Objectifs ajustés : ' + res.newKcal + ' kcal' : 'Bilan validé');
  };

  /* ---------- Objectif & jours spéciaux ---------- */
  function ensureForm() {
    var ph = S.phase, f = ui.f;
    if (f.mode == null) f.mode = (ph.type === 'bulk' || ph.type === 'maintain') ? ph.type : 'cut';
    if (f.rate == null) f.rate = f.mode === 'bulk' ? (ph.type === 'bulk' ? ph.rate : 0.25) : (ph.type === 'cut' ? ph.rate : 0.6);
    if (f.mcWeeks == null) f.mcWeeks = 3;
    if (f.mcRate == null) f.mcRate = 0.9;
    if (f.dbWeeks == null) f.dbWeeks = 1;
    if (f.revStep == null) f.revStep = 150;
    if (f.revGoal == null) f.revGoal = 'maintain';
  }
  V.modes = function () {
    ensureForm();
    var f = ui.f, ph = S.phase, info = E.phaseInfo(S, E.today()), W = E.weightNow(S);
    var h = back() + '<h1>Objectif et jours spéciaux</h1>';
    h += '<div class="card"><div class="row between"><b>Phase en cours : ' + PHASES[ph.type] + '</b><span class="tag gray">Semaine ' + info.week + '</span></div>' +
      '<p class="small muted mt-s">Démarrée le ' + esc(dlabel(ph.start || E.today())) + (ph.weeks ? ' · prévue ' + ph.weeks + ' sem. (fin le ' + esc(dlabel(info.endsOn)) + ')' : '') + '</p>';
    if (ph.type === 'minicut' || ph.type === 'dietbreak') {
      h += '<div class="grid2"><button class="btn primary" data-a="startReverse">Récupération progressive</button><button class="btn" data-a="resumePhase">Reprendre : ' + PHASES[ph.returnTo || 'maintain'] + '</button></div>';
    } else if (ph.type === 'reverse') {
      h += '<p class="small">Apport actuel : ' + fr(S.targets.kcal) + ' kcal · objectif : ' + fr(E.reverseGoal(S, S.targets.tdee, W)) + ' kcal (+' + (ph.step || 150) + ' kcal/sem tant que le poids reste stable).</p><button class="btn block" data-a="endReverse">Terminer la récupération</button>';
    }
    h += '</div>';

    // Objectif principal
    var gain = f.mode === 'bulk';
    h += '<h2>Objectif principal</h2><div class="card">' + seg('mode', [['cut', 'Sèche'], ['maintain', 'Maintien'], ['bulk', 'Prise de masse']], f.mode);
    if (f.mode !== 'maintain') {
      h += '<div class="row between mt"><span class="small muted">Rythme de ' + (gain ? 'prise' : 'perte') + '</span><b id="lbl-rate" class="num">' + fr(f.rate, 2) + ' %/sem</b></div>' +
        '<input type="range" min="' + (gain ? 0.1 : 0.3) + '" max="' + (gain ? 0.5 : 1.0) + '" step="0.05" value="' + f.rate + '" data-i="frm" data-n="rate" data-fmt="pct" data-pv="' + (gain ? 'gain' : 'loss') + '">' +
        '<div class="small muted" id="pv-rate">' + rateHint(f.rate, gain ? 'gain' : 'loss') + '</div>' +
        '<p class="tiny muted mt-s">' + (gain ? 'Repère : 0,1 à 0,5 %/sem. Plus le surplus est grand, plus la part de gras augmente.' : 'Repère : 0,5 à 1 %/sem. Plus lent = meilleure préservation du muscle et de la performance.') + '</p>';
    }
    h += '<button class="btn primary block mt" data-a="startMain">Appliquer cet objectif</button></div>';

    // Mini-coupure
    h += '<h2>Mini-coupure</h2><div class="card"><p class="small muted">Courte phase de déficit plus marqué (2 à 4 semaines) pour retirer du gras en pleine prise de masse ou avant une période chargée, puis retour au maintien ou à la récupération. Protéines et lipides restent stables.</p>' +
      '<div class="small muted mb">Durée</div>' + seg('mcWeeks', [[2, '2 sem.'], [3, '3 sem.'], [4, '4 sem.']], f.mcWeeks) +
      '<div class="row between mt"><span class="small muted">Rythme</span><b id="lbl-mcRate" class="num">' + fr(f.mcRate, 2) + ' %/sem</b></div><input type="range" min="0.7" max="1.0" step="0.05" value="' + f.mcRate + '" data-i="frm" data-n="mcRate" data-fmt="pct" data-pv="loss"><div class="small muted" id="pv-mcRate">' + rateHint(f.mcRate, 'loss') + '</div>' +
      '<button class="btn block mt" data-a="startMini">Démarrer la mini-coupure</button></div>';

    // Pause
    h += '<h2>Pause (diet break)</h2><div class="card"><p class="small muted">Une à deux semaines aux calories d’entretien pendant une sèche longue : récupération mentale, énergie à l’entraînement, meilleure adhérence. Les preuves sur un effet métabolique propre restent limitées.</p>' +
      seg('dbWeeks', [[1, '1 semaine'], [2, '2 semaines']], f.dbWeeks) + '<button class="btn block mt" data-a="startBreak">Démarrer la pause</button></div>';

    // Récupération
    h += '<h2>Récupération après une sèche</h2><div class="card"><p class="small muted">Remontée progressive des calories (via les glucides) vers le maintien ou un léger surplus. La remontée s’arrête si le poids augmente trop vite. Une prise de 0,5 à 1,5 kg d’eau et de glycogène dans les premiers jours est normale.</p>' +
      '<div class="small muted mb">Hausse par semaine</div>' + seg('revStep', [[100, '+100 kcal'], [150, '+150 kcal'], [200, '+200 kcal']], f.revStep) +
      '<div class="small muted mt mb">Destination</div>' + seg('revGoal', [['maintain', 'Maintien'], ['bulk', 'Prise de masse']], f.revGoal) +
      '<button class="btn block mt" data-a="startReverse2">Démarrer la récupération</button></div>';

    // Jours de repos
    var sp = S.special, pat = E.pattern(S);
    h += '<h2>Jours de repos</h2><div class="card"><p class="small muted">Les jours sans entraînement ont moins de glucides ; ces calories sont redistribuées sur les jours d’entraînement : le total de la semaine ne change pas.</p>' +
      '<div class="weekpills">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<button class="' + (sp.restDays.indexOf(i) >= 0 ? 'on' : '') + '" data-a="toggleRest" data-i="' + i + '"><span>' + App.DAYL[i] + '</span><b>' + (sp.restDays.indexOf(i) >= 0 ? '😴' : '🏋️') + '</b></button>'; }).join('') + '</div>' +
      '<div class="row between"><span class="small muted">Réduction le jour de repos</span><b id="lbl-restCut" class="num">' + sp.restCut + ' %</b></div><input type="range" min="0" max="15" step="1" value="' + sp.restCut + '" data-i="restLbl" data-c="restCut">' +
      '<p class="small muted">Repos : <b class="num">' + fr(pat.restK) + '</b> kcal · entraînement : <b class="num">' + fr(pat.days.filter(function (d) { return d.type === 'train'; }).map(function (d) { return d.kcal; })[0] || S.targets.kcal) + '</b> kcal</p></div>';

    // Réalimentation
    var inCut = ph.type === 'cut' || ph.type === 'minicut';
    h += '<h2>Jour de réalimentation</h2><div class="card"><p class="small muted">Un jour par semaine aux calories d’entretien (surtout des glucides, un peu moins de lipides), les autres jours sont légèrement abaissés pour garder le même déficit hebdomadaire. Utile surtout en sèche avancée ; les preuves d’un bénéfice physiologique sont minces, le bénéfice pratique est réel pour certains.</p>' +
      (inCut ? '<label class="check' + (sp.refeedOn ? ' on' : '') + '" data-a="toggleRefeed" style="border:0"><span class="box">✓</span><div class="grow">Activer la réalimentation hebdomadaire</div></label>' +
        '<div class="weekpills">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<button class="' + (sp.refeedDay === i ? 'on' : '') + '" data-a="setRefeedDay" data-i="' + i + '"><span>' + App.DAYL[i] + '</span><b>' + (sp.refeedDay === i ? '🍚' : '·') + '</b></button>'; }).join('') + '</div>' +
        (pat.refeedOn ? '<p class="small muted">Réalimentation : <b class="num">' + fr(pat.refK) + '</b> kcal · autres jours : environ <b class="num">' + fr(Math.round(pat.days.filter(function (d) { return d.type === 'train'; }).map(function (d) { return d.kcal; })[0] || S.targets.kcal)) + '</b> kcal.</p>' : (sp.refeedOn ? '<p class="small muted">Inactive : l’objectif est déjà proche de l’entretien.</p>' : '')) :
        '<p class="small" style="color:var(--warn)">Disponible uniquement pendant une sèche ou une mini-coupure.</p>') + '</div>';
    return h;
  };
  I.restLbl = function (el) { $('lbl-restCut').textContent = el.value + ' %'; };
  I.restCut = function (el) { S.special.restCut = +el.value; commit(); };
  A.toggleRest = function (el) {
    var i = +el.dataset.i, a = S.special.restDays, k = a.indexOf(i);
    if (k >= 0) a.splice(k, 1); else a.push(i);
    commit();
  };
  A.toggleRefeed = function () { S.special.refeedOn = !S.special.refeedOn; commit(); };
  A.setRefeedDay = function (el) { S.special.refeedDay = +el.dataset.i; commit(); };
  function startAndGo(type, opts, msg) {
    E.startPhase(S, type, opts, E.today());
    ui.f = {}; commit(); toast(msg);
  }
  A.startMain = function () { var f = ui.f; startAndGo(f.mode, { rate: f.mode === 'maintain' ? 0 : f.rate }, 'Objectif appliqué : ' + PHASES[f.mode]); };
  A.startMini = function () { startAndGo('minicut', { weeks: ui.f.mcWeeks, rate: ui.f.mcRate }, 'Mini-coupure démarrée'); };
  A.startBreak = function () { startAndGo('dietbreak', { weeks: ui.f.dbWeeks }, 'Pause démarrée'); };
  A.startReverse2 = function () { startAndGo('reverse', { step: ui.f.revStep, goal: ui.f.revGoal }, 'Récupération démarrée'); };
  A.startReverse = function () { startAndGo('reverse', { step: 150, goal: 'maintain' }, 'Récupération démarrée'); };
  A.resumePhase = function () { var ph = S.phase, t = ph.returnTo || 'maintain'; startAndGo(t === 'minicut' ? 'cut' : t, { rate: ph.prevRate }, 'Phase reprise : ' + PHASES[t]); };
  A.endReverse = function () { startAndGo(S.phase.goal === 'bulk' ? 'bulk' : 'maintain', {}, 'Récupération terminée'); };

  /* ---------- Mes aliments ---------- */
  V.foods = function () {
    var h = back() + '<h1>Mes aliments</h1><p class="small muted">Cochez ce que vous êtes prêt à manger : le plan de repas et la liste de courses n’utilisent que ces aliments. Valeurs pour 100 g.</p>';
    h += '<div class="row mb"><input id="ff" type="search" placeholder="Rechercher…" data-i="ffilter" class="grow"><button class="btn primary" data-a="newFood">+ Nouveau</button></div>';
    window.SECTIONS.forEach(function (sec) {
      var list = S.foods.filter(function (f) { return f.s === sec[0]; });
      if (!list.length) return;
      h += '<div class="fsec"><h2>' + sec[1] + '</h2><div class="card" style="padding:4px 14px">';
      list.forEach(function (f) {
        h += '<div class="check foodrow' + (f.en ? ' on' : '') + '" data-nm="' + esc(norm(f.n)) + '"><div class="box" data-a="toggleFood" data-id="' + f.id + '">✓</div><div class="grow" data-a="toggleFood" data-id="' + f.id + '">' + esc(f.n) + '<div class="tiny muted num">' + fr(f.k) + ' kcal · P ' + fr(f.p, 1) + ' · G ' + fr(f.c, 1) + ' · L ' + fr(f.f, 1) + '</div></div><button class="iconbtn" data-a="editFood" data-id="' + f.id + '" aria-label="Modifier">✎</button></div>';
      });
      h += '</div></div>';
    });
    h += '<button class="btn danger block mt" data-a="resetFoods">Réinitialiser la liste par défaut</button>';
    return h;
  };
  A.toggleFood = function (el) { var f = P.foodById(S, el.dataset.id); f.en = !f.en; commit(); };
  I.ffilter = function (el) {
    var q = norm(el.value);
    document.querySelectorAll('.foodrow').forEach(function (r) { r.classList.toggle('hidden', !!q && r.dataset.nm.indexOf(q) < 0); });
    document.querySelectorAll('.fsec').forEach(function (s) { s.classList.toggle('hidden', !s.querySelector('.foodrow:not(.hidden)')); });
  };
  A.resetFoods = function () {
    if (!confirm('Remettre la liste d’aliments par défaut ? Vos aliments personnalisés seront supprimés.')) return;
    S.foods = JSON.parse(JSON.stringify(window.FOODS_DEFAULT)); S.plan = null; commit();
  };
  A.newFood = function () { openFood(null); };
  A.editFood = function (el) { openFood(el.dataset.id); };
  function openFood(id) {
    var f = id ? P.foodById(S, id) : { n: '', s: 'au', r: 'P', k: '', p: '', c: '', f: '', pg: 100, sl: 'm', en: true };
    App.openModal({ t: 'food', id: id, f: JSON.parse(JSON.stringify(f)) });
  }
  M.food = function (m) {
    var f = m.f, h = '<h2>' + (m.id ? 'Modifier l’aliment' : 'Nouvel aliment') + '</h2>';
    h += '<label class="field"><span>Nom</span><input id="fn" type="text" value="' + esc(f.n) + '"></label>';
    h += '<div class="grid2"><label class="field"><span>Rayon</span><select id="fs">' + window.SECTIONS.map(function (s) { return '<option value="' + s[0] + '"' + (f.s === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Rôle dans les repas</span><select id="fr">' + Object.keys(window.ROLES).map(function (r) { return '<option value="' + r + '"' + (f.r === r ? ' selected' : '') + '>' + window.ROLES[r] + '</option>'; }).join('') + '</select></label></div>';
    h += '<div class="grid4"><label class="field"><span>kcal</span><input id="fk" type="text" inputmode="decimal" value="' + f.k + '"></label><label class="field"><span>Prot.</span><input id="fp" type="text" inputmode="decimal" value="' + f.p + '"></label><label class="field"><span>Gluc.</span><input id="fc" type="text" inputmode="decimal" value="' + f.c + '"></label><label class="field"><span>Lip.</span><input id="ff2" type="text" inputmode="decimal" value="' + f.f + '"></label></div><p class="tiny muted" style="margin-top:-6px">pour 100 g (poids cru pour viandes, pâtes, riz…)</p>';
    h += '<label class="field"><span>Portion habituelle (g)</span><input id="fg" type="text" inputmode="decimal" value="' + f.pg + '"></label>';
    h += '<div class="small muted mb">Moments où il peut apparaître dans le plan</div><div class="row wrap gap-s mb">' + [['b', 'Petit-déj.'], ['m', 'Repas'], ['s', 'Collation']].map(function (x) { return '<button class="chip' + (f.sl.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="foodSlot" data-s="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="grid2"><label class="field"><span>1 pièce = … g (option)</span><input id="fpc" type="text" inputmode="decimal" value="' + (f.pc || '') + '"></label><label class="field"><span>Nom de la pièce</span><input id="fpn" type="text" value="' + esc(f.pn || '') + '" placeholder="œuf, tranche…"></label></div>';
    h += '<div class="grid2">' + (m.id && m.id.indexOf('c_') === 0 ? '<button class="btn danger" data-a="delFood">Supprimer</button>' : '<button class="btn" data-a="closeModal">Annuler</button>') + '<button class="btn primary" data-a="saveFood">Enregistrer</button></div>';
    return h;
  };
  function syncFoodForm() {
    var f = ui.modal.f; f.n = $('fn').value; f.s = $('fs').value; f.r = $('fr').value; f.k = $('fk').value; f.p = $('fp').value; f.c = $('fc').value; f.f = $('ff2').value; f.pg = $('fg').value; f.pc = $('fpc').value; f.pn = $('fpn').value;
  }
  A.foodSlot = function (el) {
    syncFoodForm(); var f = ui.modal.f, s = el.dataset.s;
    f.sl = f.sl.indexOf(s) >= 0 ? f.sl.replace(s, '') : f.sl + s; ui.modalKeep = true; render();
  };
  A.saveFood = function () {
    syncFoodForm(); var m = ui.modal, f = m.f;
    var p = parseNum(f.p) || 0, c = parseNum(f.c) || 0, l = parseNum(f.f) || 0, k = parseNum(f.k);
    if (!(k >= 0)) k = 4 * p + 4 * c + 9 * l;
    if (!String(f.n).trim()) { toast('Donnez un nom'); return; }
    if (!f.sl) { toast('Choisissez au moins un moment'); return; }
    var pc = parseNum(f.pc);
    var o = { id: m.id || 'c_' + Date.now().toString(36), n: String(f.n).trim(), s: f.s, r: f.r, k: Math.round(k), p: p, c: c, f: l, pg: parseNum(f.pg) > 0 ? parseNum(f.pg) : 100, sl: f.sl, en: f.en !== false };
    if (pc > 0) { o.pc = pc; o.pn = (f.pn || '').trim() || 'pièce'; }
    if (m.id) { var i = S.foods.indexOf(P.foodById(S, m.id)); S.foods[i] = o; } else S.foods.push(o);
    ui.modal = null; commit(); toast('Aliment enregistré');
  };
  A.delFood = function () {
    var i = S.foods.indexOf(P.foodById(S, ui.modal.id)); if (i >= 0) S.foods.splice(i, 1);
    ui.modal = null; commit();
  };

  /* ---------- Profil & réglages ---------- */
  V.profile = function () {
    var p = S.profile, W = E.weightNow(S), f = ui.f;
    if (f.sex == null) f.sex = p.sex;
    var h = back() + '<h1>Profil et réglages</h1><div class="card"><h3>Vous</h3>' +
      '<div class="mb">' + seg('sex', [['m', 'Homme'], ['f', 'Femme']], f.sex) + '</div>' +
      '<div class="grid3"><label class="field"><span>Âge</span><input id="pa" type="text" inputmode="numeric" value="' + p.age + '"></label><label class="field"><span>Taille (cm)</span><input id="ph" type="text" inputmode="numeric" value="' + p.height + '"></label><label class="field"><span>% gras (option)</span><input id="pb" type="text" inputmode="decimal" value="' + (p.bf || '') + '"></label></div>' +
      '<label class="field"><span>Activité hors séances + entraînement</span><select id="pact">' + [[1.375, 'Légère (1 à 3 séances / semaine)'], [1.55, 'Modérée (3 à 5 séances)'], [1.725, 'Élevée (6+ séances ou métier physique)']].map(function (o) { return '<option value="' + o[0] + '"' + (p.activity === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Poids objectif (kg, option)</span><input id="pgw" type="text" inputmode="decimal" value="' + (p.goalWeight || '') + '"></label></div>';
    h += '<div class="card"><h3>Protéines et lipides (fixes)</h3><p class="small muted">Ces deux valeurs ne bougent pas : seuls les glucides s’adaptent aux ajustements.</p>' +
      '<div class="grid2"><label class="field"><span>Protéines (g/jour)</span><input id="ppg" type="text" inputmode="numeric" value="' + p.pG + '" data-i="gkg"></label><label class="field"><span>Lipides (g/jour)</span><input id="pfg" type="text" inputmode="numeric" value="' + p.fG + '" data-i="gkg"></label></div>' +
      '<div class="small muted" id="gkg">≈ ' + fr(p.pG / W, 2) + ' g/kg de protéines · ' + fr(p.fG / W, 2) + ' g/kg de lipides (poids de tendance : ' + fr(W, 1) + ' kg)</div>' +
      '<button class="btn small mt" data-a="recalcMacros">Recalculer : 2,2 g/kg · 0,8 g/kg</button></div>';
    h += '<div class="card"><h3>Application</h3><div class="mb"><span class="small muted">Thème</span>' + seg('theme', [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], S.settings.theme) + '</div>' +
      '<label class="check' + (S.settings.auto ? ' on' : '') + '" data-a="toggleAuto" style="border:0"><span class="box">✓</span><div class="grow">Ajustement automatique chaque semaine<div class="tiny muted">Sinon, vous validez le bilan à la main.</div></div></label></div>';
    h += '<button class="btn primary block" data-a="saveProfile">Enregistrer</button>';
    return h;
  };
  I.gkg = function () {
    var W = E.weightNow(S), p = parseNum($('ppg').value) || 0, f = parseNum($('pfg').value) || 0;
    $('gkg').textContent = '≈ ' + fr(p / W, 2) + ' g/kg de protéines · ' + fr(f / W, 2) + ' g/kg de lipides';
  };
  A.recalcMacros = function () { var W = E.weightNow(S); $('ppg').value = Math.round(2.2 * W); $('pfg').value = Math.round(0.8 * W); I.gkg(); };
  A.toggleAuto = function () { S.settings.auto = !S.settings.auto; ui.modalKeep = true; commit(); };
  var prevFseg = A.fseg;
  A.fseg = function (el) {
    if (el.dataset.n === 'theme') { S.settings.theme = el.dataset.v; commit(); return; }
    if (el.dataset.n === 'sex' && ui.sub === 'profile') { ui.f.sex = el.dataset.v; var keep = readProfileInputs(); ui.f._keep = keep; render(); restoreProfile(); return; }
    prevFseg(el);
  };
  function readProfileInputs() {
    var ids = ['pa', 'ph', 'pb', 'pact', 'pgw', 'ppg', 'pfg'], o = {};
    ids.forEach(function (i) { if ($(i)) o[i] = $(i).value; });
    return o;
  }
  function restoreProfile() { var k = ui.f._keep; if (k) Object.keys(k).forEach(function (i) { if ($(i)) $(i).value = k[i]; }); }
  A.saveProfile = function () {
    var p = S.profile, age = parseNum($('pa').value), h = parseNum($('ph').value), bf = parseNum($('pb').value), gw = parseNum($('pgw').value);
    var pg = parseNum($('ppg').value), fg = parseNum($('pfg').value);
    if (!(age >= 14 && age <= 90) || !(h >= 120 && h <= 230)) { toast('Âge ou taille invalide'); return; }
    if (!(pg >= 60 && pg <= 400) || !(fg >= 20 && fg <= 250)) { toast('Protéines ou lipides invalides'); return; }
    var formulaChanged = p.age !== age || p.height !== h || p.sex !== ui.f.sex || p.activity !== parseNum($('pact').value) || (p.bf || null) !== (bf > 0 ? bf : null);
    p.age = age; p.height = h; p.sex = ui.f.sex; p.activity = parseNum($('pact').value);
    p.bf = bf > 0 ? bf : null; p.goalWeight = gw > 0 ? gw : null;
    if (p.pG !== Math.round(pg) || p.fG !== Math.round(fg)) p.pWeight = E.weightNow(S);
    p.pG = Math.round(pg); p.fG = Math.round(fg);
    if (formulaChanged) E.refreshTargets(S, E.today());
    ui.sub = null; commit(); toast('Profil enregistré');
  };

  /* ---------- Données : export / import ---------- */
  V.data = function () {
    var n = Object.keys(S.weights).length, dd = Object.keys(S.log).length;
    var h = back() + '<h1>Mes données</h1><div class="card"><p>Tout est stocké <b>uniquement sur cet appareil</b> : ' + n + ' pesée(s), ' + dd + ' jour(s) de journal. Sans sauvegarde, effacer les données du navigateur ou perdre le téléphone les efface définitivement.</p>' +
      '<p class="small muted">Dernière sauvegarde : ' + (S.settings.lastExport ? esc(dlabel(S.settings.lastExport, true)) : 'jamais') + '</p>' +
      '<button class="btn primary block mb" data-a="exportFile">Exporter la sauvegarde (fichier)</button>' +
      (navigator.canShare ? '<button class="btn block mb" data-a="exportShare">Partager / enregistrer dans Fichiers…</button>' : '') +
      '<button class="btn block" data-a="exportCopy">Copier la sauvegarde (texte)</button></div>';
    h += '<div class="card"><h3>Importer</h3><p class="small muted">Remplace toutes les données actuelles par celles de la sauvegarde.</p>' +
      '<label class="btn block mb" style="text-align:center">Choisir un fichier de sauvegarde<input id="impfile" type="file" accept=".json,application/json" data-c="impfile" style="display:none"></label>' +
      '<details><summary class="small muted" style="cursor:pointer">Ou coller le texte de la sauvegarde</summary><textarea id="imptext" class="mt-s" placeholder="Collez ici…"></textarea><button class="btn block mt-s" data-a="importText">Importer ce texte</button></details></div>';
    h += '<div class="card"><h3>Tableurs (CSV)</h3><div class="grid2"><button class="btn" data-a="csvW">Poids</button><button class="btn" data-a="csvL">Journal</button></div></div>';
    h += '<div class="card"><h3>Stockage</h3><p class="small muted" id="persist">Vérification…</p><p class="tiny muted">Sur iPhone, installez l’app sur l’écran d’accueil : le stockage y est conservé durablement, contrairement à un onglet Safari.</p></div>';
    h += '<button class="btn danger block" data-a="wipe">Effacer toutes mes données</button>';
    setTimeout(function () {
      var el = $('persist'); if (!el) return;
      if (navigator.storage && navigator.storage.persisted) navigator.storage.persisted().then(function (ok) { var e2 = $('persist'); if (e2) e2.textContent = ok ? 'Stockage protégé par le navigateur : oui.' : 'Stockage non protégé : exportez régulièrement une sauvegarde.'; });
      else el.textContent = 'État du stockage indisponible sur ce navigateur.';
    }, 0);
    return h;
  };
  function stamp() { return E.today(); }
  function exportJson() { return JSON.stringify(Store.exportObject(S)); }
  function markExport() { S.settings.lastExport = E.today(); Store.save(S); }
  function download(name, text, type) {
    var b = new Blob([text], { type: type }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  A.exportFile = function () { download('nutrimuscu-sauvegarde-' + stamp() + '.json', exportJson(), 'application/json'); markExport(); commit(); toast('Sauvegarde exportée'); };
  A.exportShare = function () {
    var file = new File([exportJson()], 'nutrimuscu-sauvegarde-' + stamp() + '.json', { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Sauvegarde NutriMuscu' }).then(function () { markExport(); commit(); toast('Sauvegarde partagée'); }).catch(function () {});
    else toast('Partage de fichier non disponible : utilisez « Exporter ».');
  };
  A.exportCopy = function () {
    var t = exportJson();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { markExport(); commit(); toast('Sauvegarde copiée'); }, function () { toast('Copie refusée'); });
    else toast('Copie non disponible');
  };
  A.csvW = function () { download('poids-' + stamp() + '.csv', '﻿' + Store.csvWeights(S), 'text/csv'); };
  A.csvL = function () { download('journal-' + stamp() + '.csv', '﻿' + Store.csvLog(S), 'text/csv'); };
  function doImport(text) {
    var obj, st;
    try { obj = JSON.parse(text); st = Store.importObject(obj); } catch (e) { toast(e.message && e.message.indexOf('JSON') < 0 ? e.message : 'Fichier illisible.'); return; }
    var msg = 'Remplacer toutes les données actuelles par cette sauvegarde (' + Object.keys(st.weights).length + ' pesées, ' + Object.keys(st.log).length + ' jours de journal) ?';
    if (!confirm(msg)) return;
    Object.keys(S).forEach(function (k) { delete S[k]; });
    Object.assign(S, st);
    ui.tab = 'today'; ui.sub = null; ui.date = E.today(); ui.f = {};
    commit(); toast('Données importées');
  }
  I.impfile = function (el) {
    var f = el.files && el.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function () { doImport(String(r.result)); }; r.onerror = function () { toast('Lecture impossible'); }; r.readAsText(f);
  };
  A.importText = function () { var t = $('imptext').value.trim(); if (!t) { toast('Collez d’abord le texte'); return; } doImport(t); };
  A.wipe = function () {
    if (!confirm('Effacer définitivement toutes vos données ? Pensez à exporter une sauvegarde avant.')) return;
    if (!confirm('Dernière confirmation : tout supprimer ?')) return;
    var fresh = Store.defaultState(); Object.keys(S).forEach(function (k) { delete S[k]; }); Object.assign(S, fresh);
    ui.tab = 'today'; ui.sub = null; ui.onb = { step: 0 }; commit();
  };

  /* ---------- Guide ---------- */
  function det(title, body, open) { return '<details class="g"' + (open ? ' open' : '') + '><summary>' + title + '</summary><div class="b">' + body + '</div></details>'; }
  V.guide = function () {
    var W = E.weightNow(S), p = S.profile, ph = S.phase, T = S.targets;
    var form = Math.round(E.formulaTDEE(p, W)), bmr = Math.round(E.bmr(p, W));
    var rateKg = (ph.rate || 0) / 100 * W, defK = Math.round(rateKg * E.KCAL_KG / 7);
    var m = E.dayTarget(S, E.today(), true);
    var h = back() + '<h1>Guide : comment ça marche</h1>';
    h += '<div class="card"><h3>Vos chiffres, pas à pas</h3><div class="formula">Poids de tendance : ' + fr(W, 1) + ' kg\nMétabolisme de base : ' + bmr + ' kcal (' + (p.bf ? 'Katch-McArdle' : 'Mifflin-St Jeor') + ')\n× activité ' + fr(p.activity, 3) + ' = ' + form + ' kcal (formule)\nDépense retenue : ' + fr(T.tdee) + ' kcal (' + esc(T.tdeeSrc) + ')\n' + (ph.type === 'cut' || ph.type === 'minicut' ? 'Déficit = ' + fr(ph.rate, 2) + ' % × ' + fr(W, 1) + ' kg × 7700 ÷ 7 = −' + defK + ' kcal' : (ph.type === 'bulk' ? 'Surplus = ' + fr(ph.rate, 2) + ' % × ' + fr(W, 1) + ' × 7700 ÷ 7 = +' + defK + ' kcal' : 'Phase : ' + PHASES[ph.type])) + '\nObjectif : ' + fr(T.kcal) + ' kcal\nProtéines : ' + p.pG + ' g × 4 = ' + p.pG * 4 + ' kcal\nLipides : ' + p.fG + ' g × 9 = ' + p.fG * 9 + ' kcal\nGlucides : (' + fr(T.kcal) + ' − ' + p.pG * 4 + ' − ' + p.fG * 9 + ') ÷ 4 = ' + m.c + ' g</div></div>';
    h += det('1. Le poids de tendance', '<p>Votre poids varie chaque jour de 0,5 à 2 kg à cause de l’eau, du sel, du contenu digestif et des glucides stockés (1 g de glycogène retient environ 3 g d’eau). Ces variations ne sont pas du gras.</p><p>L’application calcule donc une <b>moyenne mobile exponentielle</b> :</p><div class="formula">tendance(jour) = tendance(veille) + α × (pesée − tendance(veille))\nα = 1 − 0,9^(jours depuis la dernière pesée) ≈ 10 % par jour</div><p>Résultat : une courbe lisse qui réagit aux vraies évolutions en 1 à 2 semaines. Pesez-vous le matin, à jeun ; peu importe qu’une pesée soit « mauvaise ».</p>', true);
    h += det('2. Votre dépense énergétique', '<p><b>Au départ</b>, on l’estime par une formule (Mifflin-St Jeor, ou Katch-McArdle si vous donnez votre % de gras) multipliée par un coefficient d’activité. C’est une moyenne : l’erreur individuelle peut atteindre ±10 à 15 %.</p><p><b>Ensuite</b>, l’application la mesure avec vos données réelles sur les 3 dernières semaines :</p><div class="formula">dépense = apport moyen − (variation de tendance en kg × 7700) ÷ nombre de jours</div><p>(7700 kcal ≈ l’énergie d’1 kg de tissu corporel perdu ou pris : une approximation raisonnable à l’échelle de quelques semaines.)</p><p>Le résultat est mélangé à la formule selon la confiance (jours notés, pesées), puis limité à ±250 kcal de changement par semaine pour éviter les à-coups. Plus vous notez fidèlement, plus l’estimation devient personnelle.</p>');
    h += det('3. L’objectif calorique', '<p>Le rythme de perte (ou de prise) est exprimé en % du poids par semaine : en sèche, 0,5 à 1 %/sem est la zone usuelle pour préserver le muscle ; en prise de masse, 0,1 à 0,5 %/sem limite le gras gagné.</p><div class="formula">écart quotidien = rythme % × poids × 7700 ÷ 7\nobjectif = dépense − déficit (ou + surplus)</div><p>Garde-fous : déficit plafonné à 25 % de la dépense (30 % en mini-coupure), et plancher de sécurité (jamais sous le métabolisme de base ni 1 500 kcal pour un homme / 1 200 pour une femme).</p>');
    h += det('4. Protéines, lipides, glucides', '<p><b>Protéines</b> : fixes, environ 2,2 g par kg (la recherche situe le bénéfice maximal vers 1,6 g/kg, avec une marge confortable jusqu’à 2,2 g/kg ; en sèche, les recommandations pour athlètes montent plus haut).</p><p><b>Lipides</b> : fixes, environ 0,8 g par kg (au moins 0,5 g/kg, soit 15 à 30 % des calories, pour les hormones et la santé).</p><p><b>Glucides</b> : tout le reste. C’est la seule variable qui bouge quand les calories sont ajustées.</p><div class="formula">glucides (g) = (kcal − 4 × protéines − 9 × lipides) ÷ 4</div><p>Si les glucides tombent sous 80 g, les lipides baissent un peu (jusqu’à 0,5 g/kg) ; en dessous de 40 g, l’app vous suggère une pause.</p>');
    h += det('5. Le bilan hebdomadaire', '<p>Tous les 7 jours, l’application recalcule votre dépense réelle puis le nouvel objectif. Règles :</p><ul><li>Il faut au moins ~10 jours, 4 pesées et 7 jours d’alimentation notés ; sinon rien ne change.</li><li>Le changement est limité à ±200 kcal par semaine ; moins de 30 kcal d’écart = pas de changement.</li><li>Les 5 premiers jours d’une nouvelle phase sont ignorés (l’eau bouge beaucoup).</li><li>Un jour compte s’il dépasse 800 kcal et 45 % de l’objectif ; vous pouvez exclure un jour incomplet (« Type de jour »).</li></ul><p>En pratique : si vous perdez moins vite que prévu, l’objectif baisse ; trop vite, il remonte. Seuls les glucides changent.</p>');
    h += det('6. Repos et réalimentation', '<p><b>Jours de repos</b> : −8 % de calories par défaut (pris sur les glucides) ; ces calories sont ajoutées aux jours d’entraînement. Votre total hebdomadaire est identique.</p><p><b>Réalimentation</b> : 1 jour par semaine aux calories d’entretien (lipides réduits à 70 %, glucides élevés). Les autres jours baissent un peu pour conserver le même déficit sur la semaine. Utile pour certains sur le plan du moral et de l’énergie ; l’avantage physiologique n’est pas démontré clairement.</p>');
    h += det('7. Restaurant', '<p>Notez le repas avec une estimation (petit/normal/copieux) : l’erreur d’estimation est souvent de 20 à 30 %, sans importance sur une occasion isolée. Vous pouvez aussi <b>planifier</b> le resto dans l’onglet Repas : le plan du jour se recompose autour.</p><p>Si le jour dépasse l’objectif de plus de 150 kcal, <b>la moitié</b> de l’excès (maximum 500 kcal) est répartie sur les 2 jours suivants, sans dépasser −250 kcal par jour. Pas de jeûne ni de « punition ».</p>');
    h += det('8. Mini-coupure', '<p>Phase courte (2 à 4 semaines) à environ 0,9 %/sem, plus serrée qu’une sèche classique, utile pour reprendre un peu de gras pendant une prise de masse. Les protéines restent hautes pour protéger le muscle. À la fin : retour au maintien, ou récupération progressive. Au-delà de 4 semaines, mieux vaut une vraie sèche.</p>');
    h += det('9. Pause (diet break)', '<p>1 à 2 semaines aux calories d’entretien au milieu d’une sèche longue. L’app la propose après ~10 semaines de déficit continu. Les études sur les pauses sont encore peu nombreuses et mitigées : le bénéfice le mieux établi est la tenue psychologique.</p>');
    h += det('10. Récupération après une sèche', '<p>Plutôt qu’un retour brutal, les calories remontent de +100 à +200 kcal par semaine (via les glucides) jusqu’au maintien (ou léger surplus). Si la tendance monte à plus de 0,35 %/sem, la montée est suspendue. Les 0,5 à 1,5 premiers kilos pris sont surtout de l’eau et du glycogène qui se reconstituent : c’est normal et sain.</p>');
    h += det('11. Plan de repas et courses', '<p>Pour chaque repas, l’application choisit une source de protéines, un féculent, des légumes et, si besoin, un peu de lipides parmi les aliments que vous avez cochés, puis calcule les grammes pour atteindre les macros du repas. Les quantités sont arrondies, puis les féculents sont réajustés pour coller aux calories du jour. La liste de courses additionne les quantités de la semaine, regroupées par rayon.</p>');
    h += det('12. Limites et sécurité', '<p>Cette application est un outil d’aide à la décision, <b>pas un avis médical</b>. Elle est destinée aux adultes en bonne santé. Ne l’utilisez pas pour perdre du poids si votre IMC est inférieur à 18,5, en cas d’antécédents de troubles alimentaires, de grossesse ou d’allaitement, ou de pathologie : demandez l’avis d’un professionnel de santé. Les valeurs nutritionnelles intégrées sont des moyennes ; modifiez-les selon vos emballages.</p>');
    h += det('13. Vos données', '<p>Aucun compte, aucun serveur : tout reste dans le stockage local de ce téléphone, même hors ligne. Exportez régulièrement une sauvegarde (Plus › Mes données). Sur iPhone, ouvrez l’app depuis l’écran d’accueil (Partager › Sur l’écran d’accueil).</p>');
    h += '<h2>Sources</h2><div class="card small"><ul style="margin:0;padding-left:18px">' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/24864135/" target="_blank" rel="noopener">Helms et al. 2014 — Recommandations fondées sur les preuves pour la préparation de compétition de bodybuilding naturel : nutrition (JISSN)</a></li>' +
      '<li><a href="https://link.springer.com/article/10.1186/1550-2783-11-7" target="_blank" rel="noopener">Trexler et al. 2014 — Adaptation métabolique à la perte de poids : implications pour l’athlète (JISSN)</a></li>' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/31247944/" target="_blank" rel="noopener">Iraki et al. 2019 — Recommandations nutritionnelles pour bodybuilders en intersaison (Sports)</a></li>' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/28698222/" target="_blank" rel="noopener">Morton et al. 2018 — Méta-analyse protéines et gains de force/masse musculaire (BJSM)</a></li>' +
      '<li><a href="https://pubmed.ncbi.nlm.nih.gov/21872750/" target="_blank" rel="noopener">Hall et al. 2011 — Quantification de l’effet du déséquilibre énergétique sur le poids (Lancet)</a></li>' +
      '<li><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10170537/" target="_blank" rel="noopener">Pauses intermittentes pendant une restriction de 25 % chez des femmes entraînées en résistance (essai randomisé)</a></li></ul>' +
      '<p class="tiny muted mt-s">Liens consultables uniquement avec une connexion ; l’application elle-même fonctionne sans.</p></div>';
    return h;
  };

  /* ---------- Premier lancement ---------- */
  function onbDots() { var n = ui.onb.step; return '<div class="dots">' + [0, 1, 2, 3, 4].map(function (i) { return '<i class="' + (i <= n ? 'on' : '') + '"></i>'; }).join('') + '</div>'; }
  V.onb = function () {
    var o = ui.onb, st = o.step, h = onbDots();
    if (!o.d) o.d = { sex: 'm', age: '', height: '', weight: '', activity: 1.55, bf: '', mode: 'cut', rate: 0.6, goal: '', sel: null };
    var d = o.d;
    if (st === 0) {
      h += '<h1>Bienvenue 👋</h1><p>NutriMuscu vous aide à <b>manger pour progresser</b> en musculation : objectifs calculés pour vous, ajustés chaque semaine d’après vos résultats réels.</p>' +
        '<div class="card"><p>✔ Fonctionne <b>sans connexion</b>, sans compte</p><p>✔ Données <b>uniquement sur votre téléphone</b></p><p>✔ Protéines et lipides stables, glucides qui s’adaptent</p><p style="margin:0">✔ Plan de repas, courses, tendance de poids</p></div>' +
        '<p class="small muted">Outil pour adultes en bonne santé, ne remplace pas un avis médical. Déconseillé en cas de troubles alimentaires, de grossesse ou de pathologie sans avis d’un professionnel.</p><button class="btn primary block" data-a="onbNext">Commencer</button>';
    } else if (st === 1) {
      h += '<h1>Votre profil</h1><div class="mb">' + seg('osex', [['m', 'Homme'], ['f', 'Femme']], d.sex) + '</div>' +
        '<div class="grid2"><label class="field"><span>Âge</span><input id="oa" type="text" inputmode="numeric" value="' + esc(d.age) + '"></label><label class="field"><span>Taille (cm)</span><input id="oh" type="text" inputmode="numeric" value="' + esc(d.height) + '"></label>' +
        '<label class="field"><span>Poids du jour (kg)</span><input id="ow" type="text" inputmode="decimal" value="' + esc(d.weight) + '" placeholder="80,4"></label><label class="field"><span>% de gras (option)</span><input id="ob" type="text" inputmode="decimal" value="' + esc(d.bf) + '"></label></div>' +
        '<label class="field"><span>Niveau d’activité</span><select id="oact">' + [[1.375, 'Légère (1 à 3 séances / semaine)'], [1.55, 'Modérée (3 à 5 séances) — fréquent'], [1.725, 'Élevée (6+ séances ou métier physique)']].map(function (x) { return '<option value="' + x[0] + '"' + (d.activity === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label>' +
        '<div class="grid2"><button class="btn" data-a="onbBack">Retour</button><button class="btn primary" data-a="onbNext">Suivant</button></div>';
    } else if (st === 2) {
      var W = parseNum(d.weight) || 80, bmi = W / Math.pow((parseNum(d.height) || 175) / 100, 2), gain = d.mode === 'bulk';
      h += '<h1>Votre objectif</h1>' + seg('omode', [['cut', 'Sèche'], ['maintain', 'Maintien'], ['bulk', 'Prise de masse']], d.mode);
      if (d.mode === 'cut' && bmi < 18.5) h += '<div class="banner warn mt"><div class="grow">Votre IMC (' + fr(bmi, 1) + ') est sous 18,5 : une sèche n’est pas conseillée. Choisissez maintien ou prise de masse.</div></div>';
      if (d.mode !== 'maintain') h += '<div class="card mt"><div class="row between"><span class="small muted">Rythme de ' + (gain ? 'prise' : 'perte') + '</span><b id="lbl-orate" class="num">' + fr(d.rate, 2) + ' %/sem</b></div><input type="range" min="' + (gain ? 0.1 : 0.3) + '" max="' + (gain ? 0.5 : 1.0) + '" step="0.05" value="' + d.rate + '" data-i="orate"><div class="small muted" id="pv-orate">' + rateHint(d.rate, gain ? 'gain' : 'loss') + '</div><p class="tiny muted mt-s">' + (gain ? 'Conseillé : 0,25 %/sem.' : 'Conseillé : 0,5 à 0,75 %/sem.') + '</p></div>';
      h += '<label class="field mt"><span>Poids objectif (kg, option)</span><input id="og" type="text" inputmode="decimal" value="' + esc(d.goal) + '"></label><div class="grid2"><button class="btn" data-a="onbBack">Retour</button><button class="btn primary" data-a="onbNext">Suivant</button></div>';
    } else if (st === 3) {
      if (!d.sel) { d.sel = {}; S.foods.forEach(function (f) { d.sel[f.id] = f.en; }); }
      var np = 0, nc = 0; S.foods.forEach(function (f) { if (d.sel[f.id]) { if (f.r === 'P') np++; if (f.r === 'C') nc++; } });
      h += '<h1>Vos aliments</h1><p class="small muted">Cochez ce que vous mangez volontiers. Le plan de repas n’utilisera que cela. Vous pourrez tout modifier plus tard.</p><div class="small mb"><span class="tag' + (np ? '' : ' warn') + '">' + np + ' protéines</span> <span class="tag' + (nc ? '' : ' warn') + '">' + nc + ' féculents</span></div>';
      window.SECTIONS.forEach(function (sec) {
        var list = S.foods.filter(function (f) { return f.s === sec[0]; }); if (!list.length) return;
        h += '<h2>' + sec[1] + '</h2><div class="card" style="padding:4px 14px">' + list.map(function (f) { return '<div class="check' + (d.sel[f.id] ? ' on' : '') + '" data-a="onbFood" data-id="' + f.id + '"><span class="box">✓</span><div class="grow">' + esc(f.n) + '</div><span class="tiny muted num">' + fr(f.k) + ' kcal</span></div>'; }).join('') + '</div>';
      });
      h += '<div class="grid2 mt"><button class="btn" data-a="onbBack">Retour</button><button class="btn primary" data-a="onbNext"' + (np && nc ? '' : ' disabled') + '>Suivant</button></div>';
    } else {
      var pf = onbPreview();
      h += '<h1>Vos objectifs de départ</h1><div class="card"><div class="grid4"><div class="stat"><b class="num">' + fr(pf.kcal) + '</b><span>kcal</span></div><div class="stat"><b class="num">' + pf.p + '</b><span>Prot. g</span></div><div class="stat"><b class="num">' + pf.c + '</b><span>Gluc. g</span></div><div class="stat"><b class="num">' + pf.f + '</b><span>Lip. g</span></div></div>' +
        '<p class="small muted mt">Dépense estimée par formule : ' + fr(pf.tdee) + ' kcal/jour. Après 2 semaines de pesées et de journal, elle sera remplacée par votre dépense réelle, et les glucides seront ajustés chaque semaine.</p></div>' +
        '<div class="card flat"><h3>Installer l’application</h3><p class="small muted"><b>iPhone</b> (Safari) : Partager ▸ Sur l’écran d’accueil.<br><b>Android</b> (Chrome) : menu ⋮ ▸ Installer l’application.<br>Elle fonctionnera ensuite sans connexion.</p></div>' +
        '<div class="grid2"><button class="btn" data-a="onbBack">Retour</button><button class="btn primary" data-a="onbDone">Terminer</button></div>';
    }
    return h;
  };
  function onbPreview() {
    var d = ui.onb.d, W = parseNum(d.weight) || 80, tmp = Store.defaultState();
    tmp.profile.sex = d.sex; tmp.profile.age = parseNum(d.age) || 30; tmp.profile.height = parseNum(d.height) || 175; tmp.profile.weight0 = W; tmp.profile.activity = d.activity; tmp.profile.bf = parseNum(d.bf) > 0 ? parseNum(d.bf) : null;
    tmp.profile.pG = Math.round(2.2 * W); tmp.profile.fG = Math.round((d.mode === 'bulk' ? 1.0 : 0.8) * W);
    tmp.weights[E.today()] = W;
    E.startPhase(tmp, d.mode, { rate: d.mode === 'maintain' ? 0 : d.rate }, E.today());
    var t = E.dayTarget(tmp, E.today(), true);
    return { kcal: t.kcal, p: t.p, c: t.c, f: t.f, tdee: tmp.targets.tdee };
  }
  function readOnbStep() {
    var d = ui.onb.d, st = ui.onb.step;
    if (st === 1) {
      var a = parseNum($('oa').value), h = parseNum($('oh').value), w = parseNum($('ow').value);
      d.age = $('oa').value; d.height = $('oh').value; d.weight = $('ow').value; d.bf = $('ob').value; d.activity = parseNum($('oact').value);
      if (!(a >= 18 && a <= 90)) { toast('Application réservée aux adultes (18 ans et plus).'); return false; }
      if (!(h >= 120 && h <= 230)) { toast('Taille invalide'); return false; }
      if (!(w >= 30 && w <= 300)) { toast('Poids invalide'); return false; }
    }
    if (st === 2) {
      d.goal = $('og').value;
      var W = parseNum(d.weight), bmi = W / Math.pow(parseNum(d.height) / 100, 2);
      if (d.mode === 'cut' && bmi < 18.5) { toast('Sèche déconseillée avec un IMC < 18,5'); return false; }
    }
    return true;
  }
  A.onbNext = function () { if (!readOnbStep()) return; ui.onb.step++; render(); window.scrollTo(0, 0); };
  A.onbBack = function () { try { readOnbStep(); } catch (e) {} ui.onb.step = Math.max(0, ui.onb.step - 1); render(); };
  I.orate = function (el) { var d = ui.onb.d; d.rate = +el.value; $('lbl-orate').textContent = fr(d.rate, 2) + ' %/sem'; $('pv-orate').textContent = rateHint(d.rate, d.mode === 'bulk' ? 'gain' : 'loss'); };
  A.onbFood = function (el) { var d = ui.onb.d; d.sel[el.dataset.id] = !d.sel[el.dataset.id]; render(); };
  var baseFseg = A.fseg;
  A.fseg = function (el) {
    var n = el.dataset.n;
    if (n === 'osex') { ui.onb.d.sex = el.dataset.v; render(); return; }
    if (n === 'omode') { var d = ui.onb.d; readOnbStep(); d.mode = el.dataset.v; d.rate = d.mode === 'bulk' ? 0.25 : 0.6; render(); return; }
    baseFseg(el);
  };
  A.onbDone = function () {
    var d = ui.onb.d, W = parseNum(d.weight), t = E.today();
    S.profile.sex = d.sex; S.profile.age = parseNum(d.age); S.profile.height = parseNum(d.height); S.profile.weight0 = W; S.profile.activity = d.activity;
    S.profile.bf = parseNum(d.bf) > 0 ? parseNum(d.bf) : null; S.profile.goalWeight = parseNum(d.goal) > 0 ? parseNum(d.goal) : null;
    S.profile.pG = Math.round(2.2 * W); S.profile.fG = Math.round((d.mode === 'bulk' ? 1.0 : 0.8) * W); S.profile.pWeight = W;
    S.weights[t] = Math.round(W * 10) / 10;
    S.foods.forEach(function (f) { f.en = !!d.sel[f.id]; });
    E.startPhase(S, d.mode, { rate: d.mode === 'maintain' ? 0 : d.rate }, t);
    S.onboarded = true; ui.tab = 'today'; ui.onb = { step: 0 };
    commit(); toast('Bienvenue ! Notez votre premier repas.');
  };

  /* ---------- Démarrage ---------- */
  function autoAdjust() {
    if (!S.onboarded || !S.settings.auto) return;
    var t = E.today();
    if (!E.checkinDue(S, t)) return;
    var res = E.checkin(S, t);
    if (res.skip) return;
    E.applyCheckin(S, res, t);
    Store.save(S);
    ui.toast = res.delta ? 'Bilan hebdomadaire : objectif ' + res.newKcal + ' kcal (' + (res.delta > 0 ? '+' : '') + res.delta + ')' : 'Bilan hebdomadaire : objectifs inchangés';
    setTimeout(function () { ui.toast = null; var el = document.querySelector('.toast'); if (el) el.remove(); }, 4500);
  }
  function boot() {
    autoAdjust();
    render();
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        var t = E.today();
        if (ui.date !== t && !ui._userNav) ui.date = t;
        autoAdjust(); render();
      }
    });
  }
  window.__App = App;
  boot();
})();
