/* CalTracker — interface (partie 2 : Plus, bilan, modes, aliments, profil, données, guide, démarrage) */
(function () {
  'use strict';
  var App = window.App, E = App.E, P = App.P, S = App.S, ui = App.ui, A = App.A, V = App.V, M = App.M, I = App.I;
  var esc = App.esc, fr = App.fr, $ = App.$, parseNum = App.parseNum, commit = App.commit, render = App.render, toast = App.toast, dlabel = App.dlabel, norm = App.norm;
  var PHASES = App.PHASES;

  var Ic = window.Icons;
  function back() { return '<button class="back" data-a="back">' + Ic('chevron-left') + 'Retour</button>'; }
  A.back = function () { if (ui.sub === 'social' && ui.socFrom) { ui.tab = ui.socFrom; } ui.socFrom = null; ui.sub = null; render(); };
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
    var q = targetsNow(), ph = S.phase, info = E.phaseInfo(S, E.today()), th = S.settings.theme;
    var thLab = th === 'light' ? 'Clair' : (th === 'dark' ? 'Sombre' : 'Système');
    var due = E.checkinDue(S, E.today());
    var row = function (ic, label, val, act) { return '<button class="srow" ' + act + '><span class="si2">' + ic + '</span><span class="grow">' + label + '</span>' + (val ? '<span class="sv muted">' + val + '</span>' : '') + '<span class="go">' + Ic('chevron-right') + '</span></button>'; };
    var h = '<div class="pagehd"><h1>Plus</h1></div>';
    h += '<div class="card idcard"><div class="appic">' + App.LOGO + '</div><div class="grow"><b class="idn">CalTracker</b><div class="small muted">' + PHASES[ph.type] + ' · semaine ' + info.week + '</div></div><button class="iconbtn" data-a="sub" data-s="profile" aria-label="Profil et réglages">' + App.ICON.gear + '</button></div>';
    if (App.Trade) h += '<div class="card grp">' + row(Ic('chart-candlestick'), 'Journal de trading', '', 'data-a="calSwitch"') + row(Ic('house'), 'Accueil des applis', '', 'data-a="calHub"') + '</div>';
    if (App.Soc && App.Soc.enabled) {
      var nreq = (App.Soc.friends || []).filter(function (f) { return f.kind === 'in'; }).length;
      h += '<div class="card grp">' + row(Ic('users'), 'Amis &amp; photos', nreq ? nreq + ' demande' + (nreq > 1 ? 's' : '') : '', 'data-a="sub" data-s="social"') + '</div>';
    }
    h += '<div class="card grp">' +
      row(Ic('target'), 'Objectif quotidien', fr(q.t.kcal) + ' kcal', 'data-a="sub" data-s="modes"') +
      row(Ic('leaf'), 'Infos nutritionnelles', '', 'data-a="openMicro"') +
      row(Ic('sun-moon'), 'Apparence', '<i class="acdot"></i>' + App.accentName(), 'data-a="sub" data-s="look"') +
      '<div class="srow"><span class="si2">' + Ic('bell') + '</span><span class="grow">Notifications</span><button class="sw' + (S.settings.remind !== false ? ' on' : '') + '" data-a="toggleRemindMore" role="switch" aria-checked="' + (S.settings.remind !== false) + '" aria-label="Rappels dans l’application"><i></i></button></div></div>';
    h += '<div class="card grp">' +
      row(Ic('sparkles'), 'Wrapped', App.Wrapped && App.Wrapped.pending(E.today()) ? 'Prêt' : '', 'data-a="sub" data-s="wrapped"') +
      row(Ic('chart-column'), 'Bilan hebdomadaire', due ? 'Prêt' : '', 'data-a="sub" data-s="checkin"') +
      row(Ic('ruler'), 'Mesures, photos et pas', '', 'data-a="sub" data-s="body"') +
      row(Ic('utensils-crossed'), 'Mes repas', (S.recipes || []).length ? String(S.recipes.length) : '', 'data-a="sub" data-s="recipes"') +
      row(Ic('apple'), 'Mes aliments', Object.keys(S.prefs.fav).length + ' favori' + (Object.keys(S.prefs.fav).length > 1 ? 's' : ''), 'data-a="sub" data-s="foods"') +
      row(Ic('database'), 'Mes données', 'Export / import', 'data-a="sub" data-s="data"') + '</div>';
    h += '<div class="card grp">' +
      row(Ic('circle-help'), 'Aide &amp; support', '', 'data-a="sub" data-s="guide"') +
      row(Ic('info'), 'À propos', '', 'data-a="openAbout"') + '</div>';
    h += '<p class="tiny muted center mt">CalTracker · vos données restent sur cet appareil' + (App.Soc && App.Soc.enabled ? '<br>Seules les photos que vous postez dans « Amis » sont envoyées en ligne.' : '') + '</p>';
    return h;
  };
  /* ---------- Apparence : couleur de l'appli + thème ---------- */
  V.look = function () {
    var cur = (S.settings.accent || '').toLowerCase(), preset = !cur || App.ACCENTS.some(function (a) { return a[0] === cur; });
    var h = back() + '<h1>Apparence</h1><div class="card"><h3>Couleur</h3><div class="swgrid">' +
      App.ACCENTS.map(function (a) {
        var on = a[0] ? cur === a[0] : !cur;
        return '<button class="swc' + (on ? ' on' : '') + '" style="--sw:' + a[2] + '" data-a="accent" data-col="' + (a[0] || '') + '" aria-label="' + a[1] + '" aria-pressed="' + on + '"><i></i></button>';
      }).join('') +
      '<label class="swc custom' + (preset ? '' : ' on') + '" aria-label="Couleur personnalisée"><input type="color" id="acpick" value="' + (preset ? '#0a84ff' : cur) + '" data-i="acpick" data-c="acpickEnd"><i></i></label></div>' +
      '<div class="small muted" id="acname">' + esc(App.accentName()) + '</div>' +
      '<div class="acprev"><div class="bar"><i style="width:68%"></i></div><span class="btn primary small" aria-hidden="true">Aperçu</span></div></div>' +
      '<div class="card"><h3>Thème</h3>' + seg('theme', [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], S.settings.theme) + '</div>';
    return h;
  };
  A.calHub = function () { App.setApp('hub'); };
  A.accent = function (el) { S.settings.accent = el.dataset.col || null; commit(); };
  /* sélecteur libre : on applique la couleur en direct sans redessiner la page (sinon le sélecteur se fermerait) */
  I.acpick = function (el) { S.settings.accent = el.value; App.applyAccent(); App.save(); var n = $('acname'); if (n) n.textContent = 'Perso'; };
  I.acpickEnd = function () { commit(); };
  A.cycleTheme = function () { var o = ['auto', 'light', 'dark'], i = o.indexOf(S.settings.theme || 'auto'); S.settings.theme = o[(i + 1) % 3]; commit(); };
  A.toggleRemindMore = function () { S.settings.remind = S.settings.remind === false; commit(); };
  A.openAbout = function () { App.openModal({ t: 'about' }); };
  App.M.about = function () {
    return '<div class="foodhero"><div class="appic big">' + App.LOGO + '</div><div class="fhn">CalTracker</div><p class="muted small">Suivi nutritionnel pour la musculation.<br>Application web gratuite, open source, 100 % hors ligne.<br>Vos données restent sur cet appareil (stockage local) ; pensez à les exporter dans « Mes données ».</p></div><button class="btn block mt" data-a="closeModal">Fermer</button>';
  };
  A.sub = function (el) { ui.sub = el.dataset.s; ui.socFrom = null; ui.f = {}; if (ui.sub === 'social' && App.Soc) App.Soc.enter(); render(); };

  /* ---------- Bilan hebdomadaire ---------- */
  V.checkin = function () {
    var t0 = E.today(), mon = E.add(E.mondayOf(t0), 7 * ui.weekOff), st = E.weekStats(S, mon, t0);
    var h = back() + '<h1>Bilan hebdomadaire</h1>';
    h += '<div class="row between mb"><button class="iconbtn" data-a="weekNav" data-v="-1" aria-label="Semaine précédente">' + Ic('chevron-left') + '</button><b>Semaine du ' + esc(dlabel(mon)) + '</b><button class="iconbtn" data-a="weekNav" data-v="1"' + (ui.weekOff >= 0 ? ' disabled style="opacity:.3"' : '') + ' aria-label="Semaine suivante">' + Ic('chevron-right') + '</button></div>';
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
    var mf = 0, mn = 0, mc = 0, sp = 0, sc = 0;
    for (var di = 0; di < 7; di++) { var dd = E.add(mon, di), mdx = App.microDay(dd); if (mdx.n) { mf += mdx.t[0]; mn += mdx.t[1]; mc++; } if (S.steps[dd]) { sp += S.steps[dd]; sc++; } }
    if (mc || sc) h += '<div class="grid2 mb">' + (mc ? '<div class="stat"><b class="num">' + fr(mf / mc) + ' g</b><span>Fibres / jour (cible 30)</span></div><div class="stat"><b class="num">' + fr(mn / mc) + ' mg</b><span>Sodium / jour (≤ 2 300)</span></div>' : '') + (sc ? '<div class="stat"><b class="num">' + fr(sp / sc) + '</b><span>Pas / jour</span></div>' : '') + '</div>';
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
      '<div class="weekpills">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<button class="' + (sp.restDays.indexOf(i) >= 0 ? 'on' : '') + '" data-a="toggleRest" data-i="' + i + '"><span>' + App.DAYL[i] + '</span><b>' + (sp.restDays.indexOf(i) >= 0 ? Ic('bed-double') : Ic('dumbbell')) + '</b></button>'; }).join('') + '</div>' +
      '<div class="row between"><span class="small muted">Réduction le jour de repos</span><b id="lbl-restCut" class="num">' + sp.restCut + ' %</b></div><input type="range" min="0" max="15" step="1" value="' + sp.restCut + '" data-i="restLbl" data-c="restCut">' +
      '<p class="small muted">Repos : <b class="num">' + fr(pat.restK) + '</b> kcal · entraînement : <b class="num">' + fr(pat.days.filter(function (d) { return d.type === 'train'; }).map(function (d) { return d.kcal; })[0] || S.targets.kcal) + '</b> kcal</p></div>';

    // Réalimentation
    var inCut = ph.type === 'cut' || ph.type === 'minicut';
    h += '<h2>Jour de réalimentation</h2><div class="card"><p class="small muted">Un jour par semaine aux calories d’entretien (surtout des glucides, un peu moins de lipides), les autres jours sont légèrement abaissés pour garder le même déficit hebdomadaire. Utile surtout en sèche avancée ; les preuves d’un bénéfice physiologique sont minces, le bénéfice pratique est réel pour certains.</p>' +
      (inCut ? '<label class="check' + (sp.refeedOn ? ' on' : '') + '" data-a="toggleRefeed" style="border:0"><span class="box">' + Ic('check') + '</span><div class="grow">Activer la réalimentation hebdomadaire</div></label>' +
        '<div class="weekpills">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<button class="' + (sp.refeedDay === i ? 'on' : '') + '" data-a="setRefeedDay" data-i="' + i + '"><span>' + App.DAYL[i] + '</span><b>' + (sp.refeedDay === i ? Ic('wheat') : '·') + '</b></button>'; }).join('') + '</div>' +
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
  var DIETS = [['veg', 'Végétarien'], ['vegan', 'Végétalien'], ['nolact', 'Sans lactose'], ['noglu', 'Sans gluten'], ['nonut', 'Sans fruits à coque'], ['noegg', 'Sans œuf']];
  function dietChips(sel, act) {
    return '<div class="row wrap gap-s">' + DIETS.map(function (d) { return '<button class="chip' + (sel[d[0]] ? ' on' : '') + '" data-a="' + act + '" data-k="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div>';
  }
  function frow(f) {
    var fv = !!S.prefs.fav[f.id], ex = !!S.prefs.ex[f.id];
    return '<div class="frow' + (ex ? ' ex' : '') + '"><div class="grow">' + esc(f.n) + (f.cu ? ' <span class="tag gray">perso</span>' : '') + '<div class="tiny muted num">' + fr(f.k) + ' kcal · P ' + fr(f.p, 1) + ' · G ' + fr(f.c, 1) + ' · L ' + fr(f.f, 1) + '</div></div>' +
      '<button class="iconbtn" data-a="editFood" data-id="' + f.id + '" aria-label="Modifier">' + Ic('pencil') + '</button>' +
      '<button class="iconbtn star' + (fv ? ' on' : '') + '" data-a="favToggle" data-id="' + f.id + '" aria-label="Favori">' + Ic('star') + '</button>' +
      '<button class="iconbtn nope' + (ex ? ' on' : '') + '" data-a="exToggle" data-id="' + f.id + '" aria-label="Exclure">' + Ic('ban') + '</button></div>';
  }
  function foodsListHtml(q) {
    var qn = norm(q || '').trim(), h = '';
    var byName = function (a, b) { return a.n.localeCompare(b.n, 'fr'); };
    if (qn) {
      var res = App.searchFoods(q, { incl: true }).slice(0, 60);
      if (!res.length) return '<p class="muted small center" style="padding:14px 0">Aucun résultat.</p>';
      return '<div class="card" style="padding:4px 14px">' + res.map(frow).join('') + '</div>' + (res.length >= 60 ? '<p class="tiny muted center">Affinez la recherche pour voir plus de résultats.</p>' : '');
    }
    var favs = S.foods.filter(function (f) { return S.prefs.fav[f.id]; }).sort(byName);
    var exs = S.foods.filter(function (f) { return S.prefs.ex[f.id]; }).sort(byName);
    var cus = S.foods.filter(function (f) { return f.cu; }).sort(byName);
    h += '<h2>Favoris (' + favs.length + ')</h2>' + (favs.length ? '<div class="card" style="padding:4px 14px">' + favs.map(frow).join('') + '</div>' : '<div class="card muted small">Aucun favori pour l’instant. Cherchez un aliment ci-dessus et touchez l’étoile : le plan de repas privilégiera vos favoris. Les aliments que vous ajoutez 3 fois deviennent favoris tout seuls.</div>');
    if (exs.length) h += '<h2>Exclus (' + exs.length + ')</h2><div class="card" style="padding:4px 14px">' + exs.map(frow).join('') + '</div>';
    if (cus.length) h += '<h2>Mes aliments créés ou modifiés (' + cus.length + ')</h2><div class="card" style="padding:4px 14px">' + cus.map(frow).join('') + '</div>';
    return h;
  }
  V.foods = function () {
    var h = back() + '<h1>Mes aliments</h1><p class="small muted">Base de ' + S.foods.length + ' aliments intégrée, valeurs pour 100 g. L’étoile marque un favori (le plan de repas le privilégie), l’icône d’interdiction exclut un aliment des propositions.</p>';
    h += '<div class="card"><h3>Préférences alimentaires</h3><p class="tiny muted">Les aliments qui ne conviennent pas ne sont jamais utilisés dans le plan de repas (ils restent cherchables).</p>' + dietChips(S.diet, 'dietToggle') + '</div>';
    h += '<div class="row mb"><input id="ffq" type="search" placeholder="Rechercher un aliment…" data-i="ffq" class="grow" autocomplete="off" value="' + esc(ui.ffq || '') + '"><button class="btn primary" data-a="newFood">+ Nouveau</button></div>';
    h += '<div id="fres">' + foodsListHtml(ui.ffq || '') + '</div>';
    return h;
  };
  App.refreshFoods = function () {
    if (ui.sub === 'foods' && !ui.modal && $('fres')) { $('fres').innerHTML = foodsListHtml(ui.ffq || ''); return true; }
    return false;
  };
  I.ffq = function (el) { ui.ffq = el.value; $('fres').innerHTML = foodsListHtml(el.value); };
  A.dietToggle = function (el) { S.diet[el.dataset.k] = !S.diet[el.dataset.k]; if (!S.diet[el.dataset.k]) delete S.diet[el.dataset.k]; commit(); toast('Régénérez le plan pour appliquer'); };
  A.exToggle = function (el) {
    var id = el.dataset.id;
    if (S.prefs.ex[id]) delete S.prefs.ex[id]; else { S.prefs.ex[id] = 1; delete S.prefs.fav[id]; }
    Store.save(S); App.refreshFoods();
  };
  A.newFood = function () { openFood(null); };
  A.createFromSearch = function (el) { openFood(null, (el.dataset.q || '').trim()); };
  A.editFood = function (el) { openFood(el.dataset.id); };
  function openFood(id, name) {
    var f = id ? P.foodById(S, id) : { n: name || '', s: 'au', r: 'P', k: '', p: '', c: '', f: '', pg: 100, sl: 'm' };
    var copy = {}; Object.keys(f).forEach(function (k) { if (k !== '_n') copy[k] = f[k]; });
    if (f.mi) { copy.mi = f.mi.slice(); copy.fi = f.mi[0]; copy.na = f.mi[1]; }
    App.openModal({ t: 'food', id: id, f: copy });
  }
  M.food = function (m) {
    var f = m.f, h = '<h2>' + (m.id ? 'Modifier l’aliment' : 'Nouvel aliment') + '</h2>';
    h += '<label class="field"><span>Nom</span><input id="fn" type="text" value="' + esc(f.n) + '"></label>';
    h += '<div class="grid2"><label class="field"><span>Rayon</span><select id="fs">' + window.SECTIONS.map(function (s) { return '<option value="' + s[0] + '"' + (f.s === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Rôle dans les repas</span><select id="fr">' + Object.keys(window.ROLES).map(function (r) { return '<option value="' + r + '"' + (f.r === r ? ' selected' : '') + '>' + window.ROLES[r] + '</option>'; }).join('') + '</select></label></div>';
    h += '<div class="grid4"><label class="field"><span>kcal</span><input id="fk" type="text" inputmode="decimal" value="' + f.k + '"></label><label class="field"><span>Prot.</span><input id="fp" type="text" inputmode="decimal" value="' + f.p + '"></label><label class="field"><span>Gluc.</span><input id="fc" type="text" inputmode="decimal" value="' + f.c + '"></label><label class="field"><span>Lip.</span><input id="ff2" type="text" inputmode="decimal" value="' + f.f + '"></label></div><p class="tiny muted" style="margin-top:-6px">pour 100 g (poids cru pour viandes, pâtes, riz…)</p>';
    h += '<div class="grid2"><label class="field"><span>Fibres (g /100 g)</span><input id="ffi" type="text" inputmode="decimal" value="' + (f.fi != null ? f.fi : '') + '"></label><label class="field"><span>Sodium (mg /100 g)</span><input id="fna" type="text" inputmode="decimal" value="' + (f.na != null ? f.na : '') + '"></label></div>';
    h += '<label class="field"><span>Portion habituelle (g)</span><input id="fg" type="text" inputmode="decimal" value="' + f.pg + '"></label>';
    h += '<div class="small muted mb">Moments où il peut apparaître dans le plan</div><div class="row wrap gap-s mb">' + [['b', 'Petit-déj.'], ['m', 'Repas'], ['s', 'Collation']].map(function (x) { return '<button class="chip' + (f.sl.indexOf(x[0]) >= 0 ? ' on' : '') + '" data-a="foodSlot" data-s="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="grid2"><label class="field"><span>1 pièce = … g (option)</span><input id="fpc" type="text" inputmode="decimal" value="' + (f.pc || '') + '"></label><label class="field"><span>Nom de la pièce</span><input id="fpn" type="text" value="' + esc(f.pn || '') + '" placeholder="œuf, tranche…"></label></div>';
    var cur = m.id && P.foodById(S, m.id), isCustom = m.id && String(m.id).indexOf('c_') === 0;
    h += '<div class="grid2">' + (isCustom ? '<button class="btn danger" data-a="delFood">Supprimer</button>' : (cur && cur.ov ? '<button class="btn" data-a="resetFood">Rétablir l’original</button>' : '<button class="btn" data-a="closeModal">Annuler</button>')) + '<button class="btn primary" data-a="saveFood">Enregistrer</button></div>';
    return h;
  };
  function syncFoodForm() {
    var f = ui.modal.f; f.n = $('fn').value; f.s = $('fs').value; f.r = $('fr').value; f.k = $('fk').value; f.p = $('fp').value; f.c = $('fc').value; f.f = $('ff2').value; f.pg = $('fg').value; f.pc = $('fpc').value; f.pn = $('fpn').value; f.fi = $('ffi').value; f.na = $('fna').value;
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
    var o = { id: m.id || 'c_' + Date.now().toString(36), n: String(f.n).trim(), s: f.s, r: f.r, k: Math.round(k), p: p, c: c, f: l, pg: parseNum(f.pg) > 0 ? parseNum(f.pg) : 100, sl: f.sl };
    if (pc > 0) { o.pc = pc; o.pn = (f.pn || '').trim() || 'pièce'; }
    if (f.t) o.t = f.t;
    if (f.bc) o.bc = f.bc;
    var fiv = parseNum(f.fi), nav = parseNum(f.na);
    if (fiv >= 0 || nav >= 0 || f.mi) {
      var mi = f.mi ? f.mi.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      if (fiv >= 0) mi[0] = fiv; if (nav >= 0) mi[1] = nav;
      o.mi = mi;
    }
    var i = -1; S.custom.forEach(function (x, j) { if (x.id === o.id) i = j; });
    if (i >= 0) S.custom[i] = o; else S.custom.push(o);
    if (!m.id && !m.fromScan) S.prefs.fav[o.id] = 1;
    Store.rebuildFoods(S);
    ui.modal = null; commit(); toast('Aliment enregistré');
  };
  A.delFood = function () {
    var id = ui.modal.id;
    S.custom = S.custom.filter(function (x) { return x.id !== id; }); delete S.prefs.fav[id]; delete S.prefs.ex[id];
    Store.rebuildFoods(S); ui.modal = null; commit();
  };
  A.resetFood = function () {
    var id = ui.modal.id; S.custom = S.custom.filter(function (x) { return x.id !== id; });
    Store.rebuildFoods(S); ui.modal = null; commit(); toast('Valeurs d’origine rétablies');
  };

  /* ---------- Mes repas (repas enregistrés) ---------- */
  var RSLOT = { b: 'Petit-déj.', m: 'Repas', s: 'Collation' };
  V.recipes = function () {
    var rs = S.recipes, h = back() + '<h1>Mes repas</h1><p class="small muted">Vos repas habituels, ajoutables au journal en un geste (onglet « Repas » du bouton Ajouter). Ils peuvent aussi servir au plan de la semaine.</p>';
    h += '<button class="btn primary block mb" data-a="newRecipe">+ Nouveau repas</button>';
    if (!rs.length) return h + '<div class="card center muted small">Aucun repas enregistré. Astuce : dans le journal, touchez « Enregistrer comme repas » sous un repas déjà noté.</div>';
    rs.forEach(function (r) {
      var t = App.recipeTotals(r), ok = r.items.every(function (it) { return it.id && P.foodById(S, it.id); });
      h += '<div class="card"><div class="row between"><b>' + esc(r.n) + '</b><span class="tag gray">' + RSLOT[r.slot] + '</span></div>' +
        '<div class="small muted mt-s">' + esc(r.items.map(function (it) { var f = it.id ? P.foodById(S, it.id) : null; return it.id ? (f ? f.n.replace(/ \(.*\)/, '') + ' ' + it.g + ' g' : '?') : it.n; }).join(' · ')) + '</div>' +
        '<div class="num small mt-s"><b>' + fr(t.k) + '</b> kcal · P ' + fr(t.p) + ' · G ' + fr(t.c) + ' · L ' + fr(t.f) + '</div>' +
        '<div class="row between mt"><label class="check' + (r.plan && ok ? ' on' : '') + '" data-a="rPlanList" data-id="' + r.id + '" style="border:0;padding:0"><span class="box">' + Ic('check') + '</span><div class="grow small">Utiliser dans le plan' + (ok ? '' : ' <span class="tiny muted">(impossible : saisie manuelle)</span>') + '</div></label><button class="btn small" data-a="editRecipe" data-id="' + r.id + '">Modifier</button></div></div>';
    });
    return h;
  };
  A.newRecipe = function () { App.openModal({ t: 'recipe', id: null, d: { n: '', slot: 'm', items: [], plan: false } }); };
  A.editRecipe = function (el) {
    var r = S.recipes.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return;
    App.openModal({ t: 'recipe', id: r.id, d: JSON.parse(JSON.stringify(r)) });
  };
  A.rPlanList = function (el) {
    var r = S.recipes.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!r) return;
    if (!r.items.every(function (it) { return it.id && P.foodById(S, it.id); })) { toast('Ce repas contient une saisie manuelle : non utilisable dans le plan'); return; }
    r.plan = !r.plan; commit();
  };
  function rItemsHtml(d) {
    if (!d.items.length) return '<p class="small muted center" style="padding:8px 0">Aucun aliment. Ajoutez-en ci-dessous.</p>';
    return d.items.map(function (it, i) {
      var f = it.id ? P.foodById(S, it.id) : null;
      if (it.id && !f) return '<div class="item"><div class="grow muted">Aliment introuvable</div><button class="iconbtn" data-a="rDel" data-ix="' + i + '" aria-label="Retirer">' + Ic('x') + '</button></div>';
      return '<div class="item"><div class="grow">' + esc(it.id ? f.n : it.n) + (it.id ? '' : '<div class="tiny muted num">' + fr(it.k) + ' kcal (saisie manuelle)</div>') + '</div>' +
        (it.id ? '<input class="rgi" type="text" inputmode="decimal" value="' + it.g + '" data-i="rg" data-ix="' + i + '" style="width:70px;text-align:center"><span class="muted small">g</span>' : '') +
        '<button class="iconbtn" data-a="rDel" data-ix="' + i + '" aria-label="Retirer">' + Ic('x') + '</button></div>';
    }).join('');
  }
  function rTotText(d) { var t = App.recipeTotals(d); return fr(t.k) + ' kcal · P ' + fr(t.p) + ' g · G ' + fr(t.c) + ' g · L ' + fr(t.f) + ' g'; }
  M.recipe = function (m) {
    var d = m.d, allId = d.items.every(function (it) { return it.id; });
    return '<h2>' + (m.id ? 'Modifier le repas' : 'Nouveau repas') + '</h2>' +
      '<label class="field"><span>Nom du repas</span><input id="rn" type="text" value="' + esc(d.n) + '" placeholder="ex. Mon petit-déj habituel"></label>' +
      '<div class="small muted mb">Moment</div><div class="row wrap gap-s mb">' + ['b', 'm', 's'].map(function (x) { return '<button class="chip' + (d.slot === x ? ' on' : '') + '" data-a="rSlot" data-s="' + x + '">' + RSLOT[x] + '</button>'; }).join('') + '</div>' +
      '<div class="card" style="padding:4px 14px">' + rItemsHtml(d) + '</div>' +
      '<button class="btn block mb" data-a="rAdd">+ Ajouter un aliment</button>' +
      '<div class="num small mb" id="rtot"><b>Total :</b> ' + rTotText(d) + '</div>' +
      '' +
      '<div class="grid2">' + (m.id ? '<button class="btn danger" data-a="rDelete">Supprimer</button>' : '<button class="btn" data-a="closeModal">Annuler</button>') + '<button class="btn primary" data-a="rSave">Enregistrer</button></div>';
  };
  function syncRecipe() {
    var m = ui.modal; if (!m || m.t !== 'recipe') return;
    if ($('rn')) m.d.n = $('rn').value;
    document.querySelectorAll('.rgi').forEach(function (el) { var it = m.d.items[+el.dataset.ix]; var g = parseNum(el.value); if (it && g >= 0) it.g = g; });
  }
  I.rg = function (el) { var m = ui.modal, it = m.d.items[+el.dataset.ix], g = parseNum(el.value); if (it && g >= 0) it.g = g; if ($('rtot')) $('rtot').innerHTML = '<b>Total :</b> ' + rTotText(m.d); };
  A.rSlot = function (el) { syncRecipe(); ui.modal.d.slot = el.dataset.s; ui.modalKeep = true; render(); };
  A.rDel = function (el) { syncRecipe(); ui.modal.d.items.splice(+el.dataset.ix, 1); ui.modalKeep = true; render(); };
  A.rPlanToggle = function () { syncRecipe(); ui.modal.d.plan = !ui.modal.d.plan; ui.modalKeep = true; render(); };
  A.rAdd = function () { syncRecipe(); ui.draft = ui.modal; App.openModal({ t: 'rpick', q: '' }); };
  M.rpick = function (m) {
    return '<h2>Ajouter à « ' + esc((ui.draft && ui.draft.d.n) || 'ce repas') + ' »</h2><input id="rq" type="search" placeholder="Rechercher parmi ' + S.foods.length + ' aliments…" data-i="rq" autocomplete="off" value="' + esc(m.q || '') + '"><div id="rrows" class="mt">' + rpickRows(m.q || '') + '</div><button class="btn block mt" data-a="rBack">Retour au repas</button>';
  };
  function rpickRows(q) {
    var list = q.trim() ? App.searchFoods(q).slice(0, 60) : S.recents.map(function (id) { return P.foodById(S, id); }).filter(function (f) { return f && !S.prefs.ex[f.id]; }).concat(S.foods.filter(function (f) { return S.prefs.fav[f.id]; })).filter(function (f, i, a) { return a.indexOf(f) === i; }).slice(0, 40);
    if (!list.length) return '<p class="muted small center" style="padding:14px 0">' + (q.trim() ? 'Aucun résultat.' : 'Tapez le nom d’un aliment.') + '</p>';
    return list.map(function (f) { return '<div class="foodpick" data-a="rPick" data-id="' + f.id + '"><div class="grow">' + esc(f.n) + '<div class="tiny muted num">' + fr(f.k) + ' kcal · P ' + fr(f.p, 1) + ' · G ' + fr(f.c, 1) + ' · L ' + fr(f.f, 1) + ' /100 g</div></div><span class="go">+</span></div>'; }).join('');
  }
  I.rq = function (el) { ui.modal.q = el.value; $('rrows').innerHTML = rpickRows(el.value); };
  A.rPick = function (el) {
    var f = P.foodById(S, el.dataset.id), dr = ui.draft; if (!f || !dr) return;
    dr.d.items.push({ id: f.id, g: f.pg || 100 });
    ui.modal = dr; ui.draft = null; render(); toast(f.n + ' ajouté');
  };
  A.rBack = function () { if (ui.draft) { ui.modal = ui.draft; ui.draft = null; render(); } else App.closeModal(); };
  A.rSave = function () {
    syncRecipe(); var m = ui.modal, d = m.d;
    if (!String(d.n).trim()) { toast('Donnez un nom au repas'); return; }
    if (!d.items.length) { toast('Ajoutez au moins un aliment'); return; }
    d.items = d.items.filter(function (it) { return !it.id || P.foodById(S, it.id); });
    if (!d.items.every(function (it) { return it.id; })) d.plan = false;
    var rec = { id: m.id || 'r_' + Date.now().toString(36), n: String(d.n).trim(), slot: d.slot, items: d.items.map(function (it) { return it.id ? { id: it.id, g: Math.round(it.g * 10) / 10 } : { raw: 1, n: it.n, k: it.k, p: it.p, c: it.c, f: it.f }; }), plan: !!d.plan };
    var i = -1; S.recipes.forEach(function (x, j) { if (x.id === rec.id) i = j; });
    if (i >= 0) S.recipes[i] = rec; else S.recipes.push(rec);
    ui.modal = null; commit(); toast('Repas enregistré : ' + rec.n);
  };
  A.rDelete = function () {
    var id = ui.modal.id, old = S.recipes.slice();
    S.recipes = S.recipes.filter(function (x) { return x.id !== id; }); ui.modal = null; commit();
    toast('Repas supprimé', function () { S.recipes = old; commit(); });
  };

  /* ---------- Plans enregistrés ---------- */
  M.plans = function () {
    var t0 = E.today(), mon = E.add(E.mondayOf(t0), 7 * ui.pw), cur = S.plan && S.plan.week === mon ? S.plan : null;
    var h = '<h2>Mes plans de la semaine</h2>';
    if (cur) h += '<div class="card"><b>Enregistrer le plan affiché</b><div class="row mt-s"><input id="spn" type="text" class="grow" placeholder="Nom (ex. Semaine type sèche)"><button class="btn primary" data-a="savePlan">Enregistrer</button></div></div>';
    else h += '<p class="small muted">Générez d’abord un plan pour pouvoir l’enregistrer.</p>';
    var sp = S.savedPlans;
    if (!sp.length) return h + '<p class="muted small center" style="padding:10px 0">Aucun plan enregistré.</p>';
    h += '<p class="small muted mt">Appliquer à : <b>' + (ui.pw === 0 ? 'cette semaine' : 'la semaine prochaine') + '</b> (remplace le plan actuel de cette semaine)</p>';
    sp.forEach(function (p) {
      var nm = p.days.reduce(function (a, d) { return a + d.length; }, 0);
      h += '<div class="card"><div class="row between"><div class="grow"><b>' + esc(p.n) + '</b><div class="tiny muted">Créé le ' + esc(dlabel(p.created)) + ' · ' + nm + ' repas</div></div></div>' +
        '<div class="grid2 mt-s"><button class="btn primary small" data-a="applyPlan" data-id="' + p.id + '">Appliquer</button><button class="btn danger small" data-a="delPlan" data-id="' + p.id + '">Supprimer</button></div></div>';
    });
    return h;
  };
  A.openPlans = function () { App.openModal({ t: 'plans' }); };
  A.savePlan = function () {
    var mon = E.add(E.mondayOf(E.today()), 7 * ui.pw); if (!S.plan || S.plan.week !== mon) return;
    var name = ($('spn').value || '').trim() || ('Plan du ' + dlabel(mon));
    S.savedPlans.unshift(P.planToSaved(S.plan, name, E.today()));
    commit(); toast('Plan enregistré');
  };
  A.applyPlan = function (el) {
    var p = S.savedPlans.filter(function (x) { return x.id === el.dataset.id; })[0]; if (!p) return;
    var mon = E.add(E.mondayOf(E.today()), 7 * ui.pw);
    S.plan = P.fromSaved(S, p, mon, S.plan ? S.plan.seed : 1);
    S.grocery.checked = {}; ui.planDay = null; ui.modal = null; commit(); toast('Plan appliqué : ' + p.n);
  };
  A.delPlan = function (el) {
    var old = S.savedPlans.slice();
    S.savedPlans = S.savedPlans.filter(function (x) { return x.id !== el.dataset.id; }); ui.modalKeep = true; commit();
    toast('Plan supprimé', function () { S.savedPlans = old; ui.modalKeep = true; commit(); });
  };

  /* ---------- Mesures, photos, pas ---------- */
  var SITES = [['waist', 'Taille'], ['hips', 'Hanches'], ['chest', 'Poitrine'], ['shoulders', 'Épaules'], ['arm', 'Bras'], ['thigh', 'Cuisse'], ['calf', 'Mollet']];
  var POSES = [['face', 'Face'], ['side', 'Profil'], ['back', 'Dos']];
  function loadPhotos() {
    if (ui.photos || ui._pl) return;
    ui._pl = true;
    window.Body.all().then(function (l) { ui.photos = l; ui._pl = false; render(); }).catch(function () { ui.photos = []; ui.photoErr = true; ui._pl = false; render(); });
  }
  function lineSvg(pts, unit) {
    if (pts.length < 2) return '<p class="muted small center" style="padding:20px 0">Deux mesures minimum pour voir la courbe.</p>';
    var W = 340, H = 160, pl = 36, pr = 8, pt = 10, pb = 22, x0 = E.num(pts[0].d), x1 = Math.max(E.num(pts[pts.length - 1].d), x0 + 1);
    var vals = pts.map(function (p) { return p.v; }), lo = Math.min.apply(null, vals) - 0.5, hi = Math.max.apply(null, vals) + 0.5;
    var X = function (d) { return pl + (E.num(d) - x0) / (x1 - x0) * (W - pl - pr); }, Y = function (v) { return pt + (hi - v) / (hi - lo) * (H - pt - pb); };
    var o = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '">';
    for (var i = 0; i <= 3; i++) { var v = lo + (hi - lo) * i / 3, y = Y(v); o += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" style="stroke:var(--line)"/><text x="' + (pl - 5) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + fr(v, 1) + '</text>'; }
    o += '<polyline class="draw" pathLength="1" fill="none" style="stroke:var(--accent)" stroke-width="2.6" stroke-linejoin="round" points="' + pts.map(function (p) { return X(p.d).toFixed(1) + ',' + Y(p.v).toFixed(1); }).join(' ') + '"/>';
    pts.forEach(function (p) { o += '<circle cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3" style="fill:var(--accent)"/>'; });
    return o + '<text x="' + pl + '" y="' + (H - 5) + '">' + dlabel(pts[0].d).replace('.', '') + '</text><text x="' + (W - pr) + '" y="' + (H - 5) + '" text-anchor="end">' + dlabel(pts[pts.length - 1].d).replace('.', '') + '</text></svg>';
  }
  V.body = function () {
    var tab = ui.bt || 'meas', t0 = E.today();
    var h = back() + '<h1>Mesures, photos et pas</h1><div class="seg mb"><button class="' + (tab === 'meas' ? 'on' : '') + '" data-a="bTab" data-v="meas">Mesures</button><button class="' + (tab === 'photo' ? 'on' : '') + '" data-a="bTab" data-v="photo">Photos</button><button class="' + (tab === 'steps' ? 'on' : '') + '" data-a="bTab" data-v="steps">Pas</button></div>';
    if (tab === 'meas') {
      var dates = Object.keys(S.body).sort(), last = {};
      dates.forEach(function (d) { SITES.forEach(function (x) { if (S.body[d][x[0]]) last[x[0]] = S.body[d][x[0]]; }); });
      h += '<div class="card"><h3>Nouvelles mesures</h3><p class="tiny muted">En cm, détendu, même heure et mêmes repères à chaque fois (taille : au niveau du nombril ; bras : au milieu, détendu). Laissez vide ce que vous ne mesurez pas.</p><label class="field"><span>Date</span><input id="bd" type="date" value="' + t0 + '" max="' + t0 + '"></label><div class="grid2">' +
        SITES.map(function (x) { return '<label class="field"><span>' + x[1] + ' (cm)</span><input id="bm-' + x[0] + '" type="text" inputmode="decimal" placeholder="' + (last[x[0]] ? fr(last[x[0]], 1) : '') + '"></label>'; }).join('') + '</div><button class="btn primary block" data-a="saveMeas">Enregistrer</button></div>';
      var site = ui.bsite || 'waist';
      h += '<div class="card"><div class="row wrap gap-s mb">' + SITES.map(function (x) { return '<button class="chip' + (site === x[0] ? ' on' : '') + '" data-a="bSite" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        lineSvg(dates.filter(function (d) { return S.body[d][site]; }).map(function (d) { return { d: d, v: S.body[d][site] }; })) + '</div>';
      if (dates.length) {
        h += '<h2>Historique</h2><div class="card" style="padding:4px 14px">' + dates.slice().reverse().slice(0, 12).map(function (d, ix, arr) {
          var prevD = dates[dates.indexOf(d) - 1];
          return '<div class="item"><div class="grow"><b>' + esc(dlabel(d)) + '</b><div class="tiny muted num">' + SITES.filter(function (x) { return S.body[d][x[0]]; }).map(function (x) {
            var v = S.body[d][x[0]], pv = null; for (var j = dates.indexOf(d) - 1; j >= 0; j--) if (S.body[dates[j]][x[0]]) { pv = S.body[dates[j]][x[0]]; break; }
            return x[1] + ' ' + fr(v, 1) + (pv != null ? ' (' + (v - pv >= 0 ? '+' : '') + fr(v - pv, 1) + ')' : '');
          }).join(' · ') + '</div></div><button class="iconbtn" data-a="delMeas" data-d="' + d + '" aria-label="Supprimer">' + Ic('x') + '</button></div>';
        }).join('') + '</div>';
      }
      h += '<div class="card flat"><h3>Pourquoi mesurer ?</h3><p class="small muted">Le poids seul ne dit pas où vous gagnez ou perdez. Une taille qui baisse avec un poids stable, ou des bras et cuisses qui montent en prise de masse, confirment que le travail paie. Comparez des tendances sur 3 à 4 semaines, pas d’un jour à l’autre.</p></div>';
    } else if (tab === 'photo') {
      loadPhotos();
      var pose = ui.pose || 'face';
      h += '<div class="card"><h3>Photo de progression</h3><p class="tiny muted">Stockée uniquement sur cet appareil, jamais envoyée. Même lumière, même distance, même pose à chaque fois.</p><div class="row wrap gap-s mb">' + POSES.map(function (x) { return '<button class="chip' + (pose === x[0] ? ' on' : '') + '" data-a="bPose" data-v="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
        '<div class="grid2"><label class="btn block" style="text-align:center">' + Ic('camera') + 'Prendre une photo<input type="file" accept="image/*" capture="environment" data-c="photoIn" style="display:none"></label><label class="btn block" style="text-align:center">' + Ic('image') + 'Photothèque<input type="file" accept="image/*" data-c="photoIn" style="display:none"></label></div></div>';
      var ph = ui.photos;
      if (!ph) h += '<p class="muted small center">Chargement…</p>';
      else if (ui.photoErr) h += '<div class="banner warn"><div class="grow">Le stockage des photos n’est pas disponible sur ce navigateur.</div></div>';
      else if (!ph.length) h += '<div class="card center muted small">Aucune photo pour l’instant.</div>';
      else {
        var cnt = ph.filter(function (p) { return p.pose === pose; }).length;
        if (cnt >= 2) h += '<button class="btn block mb" data-a="cmpPhotos">Comparer la première et la dernière (' + POSES.filter(function (x) { return x[0] === pose; })[0][1].toLowerCase() + ')</button>';
        var byDate = {}; ph.forEach(function (p) { (byDate[p.date] = byDate[p.date] || []).push(p); });
        Object.keys(byDate).sort().reverse().forEach(function (d) {
          h += '<h2>' + esc(dlabel(d)) + '</h2><div class="pgrid">' + byDate[d].map(function (p) { return '<div class="pth" data-a="viewPhoto" data-id="' + p.id + '"><img src="' + p.data + '" alt="" loading="lazy"><span>' + POSES.filter(function (x) { return x[0] === p.pose; })[0][1] + '</span></div>'; }).join('') + '</div>';
        });
      }
    } else {
      var sg = S.profile.stepGoal || 8000, days = [], i;
      for (i = 0; i < 14; i++) days.push(E.add(t0, -i));
      var vals = days.map(function (d) { return S.steps[d] || 0; }), n7 = vals.slice(0, 7).filter(Boolean), n14 = vals.filter(Boolean);
      var avg = function (a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; };
      h += '<div class="grid2 mb"><div class="stat"><b class="num">' + (avg(n7) != null ? fr(avg(n7)) : '—') + '</b><span>Moyenne 7 jours</span></div><div class="stat"><b class="num">' + (avg(n14) != null ? fr(avg(n14)) : '—') + '</b><span>Moyenne 14 jours</span></div></div>';
      h += '<div class="card"><h3>Saisir des pas</h3><p class="tiny muted">Recopiez le chiffre de l’app Santé (iPhone) ou Google Fit. Une app web ne peut pas lire Santé directement.</p><div class="row wrap"><input id="sd" type="date" value="' + t0 + '" max="' + t0 + '" style="max-width:160px"><input id="sv" type="text" inputmode="numeric" placeholder="ex. 8 500" class="grow"><button class="btn primary" data-a="saveStepsDay">Enregistrer</button></div>' +
        '<div class="row mt"><span class="small muted grow">Objectif quotidien</span><input id="sg" type="text" inputmode="numeric" value="' + sg + '" style="max-width:100px;text-align:center"><button class="btn small" data-a="saveStepGoal">OK</button></div></div>';
      h += '<div class="card"><div class="stepbars">' + days.slice().reverse().map(function (d, ix) {
        var v = S.steps[d] || 0, hh = v ? Math.max(4, Math.min(1, v / (sg * 1.5)) * 80) : 3;
        return '<div><i class="' + (v >= sg ? '' : 'off') + '" style="height:' + hh + 'px"></i><span>' + E.parse(d).getDate() + '</span></div>';
      }).join('') + '</div><p class="tiny muted mt-s">14 derniers jours · barre pleine = objectif atteint.</p></div>';
      h += '<div class="card flat"><p class="small muted">Les pas ne modifient pas vos objectifs : votre dépense réelle est déjà mesurée par l’évolution de votre poids. Ils servent à repérer une baisse d’activité (souvent la vraie cause d’une perte qui ralentit).</p></div>';
    }
    return h;
  };
  A.bTab = function (el) { ui.bt = el.dataset.v; render(); };
  A.bSite = function (el) { ui.bsite = el.dataset.v; render(); };
  A.bPose = function (el) { ui.pose = el.dataset.v; render(); };
  A.saveMeas = function () {
    var d = $('bd').value || E.today(), o = {}, any = false;
    SITES.forEach(function (x) { var v = parseNum($('bm-' + x[0]).value); if (v > 10 && v < 250) { o[x[0]] = Math.round(v * 10) / 10; any = true; } });
    if (!any) { toast('Saisissez au moins une mesure (en cm)'); return; }
    S.body[d] = Object.assign(S.body[d] || {}, o); commit(); toast('Mesures enregistrées');
  };
  A.delMeas = function (el) {
    var d = el.dataset.d, v = S.body[d]; delete S.body[d]; commit();
    if (v) toast('Mesures supprimées', function () { S.body[d] = v; commit(); });
  };
  A.saveStepsDay = function () {
    var d = $('sd').value || E.today(), v = Math.round(parseNum($('sv').value));
    if (!(v >= 0 && v <= 100000)) { toast('Nombre de pas invalide'); return; }
    if (v === 0) delete S.steps[d]; else S.steps[d] = v; commit(); toast('Pas enregistrés');
  };
  A.saveStepGoal = function () { var v = Math.round(parseNum($('sg').value)); if (!(v >= 1000 && v <= 50000)) { toast('Objectif invalide'); return; } S.profile.stepGoal = v; commit(); toast('Objectif mis à jour'); };
  I.photoIn = function (el) {
    var f = el.files && el.files[0]; if (!f) return;
    var pose = ui.pose || 'face';
    toast('Enregistrement de la photo…');
    window.Body.compress(f).then(function (data) {
      return window.Body.add({ id: 'ph_' + Date.now().toString(36), date: E.today(), pose: pose, data: data, t: Date.now() });
    }).then(function () { ui.photos = null; ui.photoErr = false; render(); toast('Photo enregistrée'); }).catch(function () { toast('Photo impossible à enregistrer'); });
    el.value = '';
  };
  M.photo = function (m) {
    var p = (ui.photos || []).filter(function (x) { return x.id === m.id; })[0]; if (!p) return '';
    var w = E.trendAt ? null : null, ser = E.trendSeries(S.weights), tr = E.trendAt(ser, p.date);
    return '<h2>' + esc(dlabel(p.date, true)) + '</h2><p class="small muted">' + POSES.filter(function (x) { return x[0] === p.pose; })[0][1] + (tr != null ? ' · poids de tendance ' + fr(tr, 1) + ' kg' : '') + '</p><img src="' + p.data + '" alt="" style="width:100%;border-radius:12px;display:block"><div class="grid2 mt"><button class="btn danger" data-a="delPhoto" data-id="' + p.id + '">Supprimer</button><button class="btn" data-a="closeModal">Fermer</button></div>';
  };
  A.viewPhoto = function (el) { App.openModal({ t: 'photo', id: el.dataset.id }); };
  A.delPhoto = function (el) {
    if (!confirm('Supprimer cette photo définitivement ?')) return;
    window.Body.del(el.dataset.id).then(function () { ui.photos = null; ui.modal = null; render(); }).catch(function () { toast('Suppression impossible'); });
  };
  A.cmpPhotos = function () { App.openModal({ t: 'cmp', pose: ui.pose || 'face' }); };
  M.cmp = function (m) {
    var l = (ui.photos || []).filter(function (x) { return x.pose === m.pose; }).sort(function (a, b) { return a.date < b.date ? -1 : (a.date > b.date ? 1 : a.t - b.t); });
    if (l.length < 2) return '<h2>Comparer</h2><p class="muted small">Il faut deux photos de la même pose.</p>';
    var a = l[0], b = l[l.length - 1], ser = E.trendSeries(S.weights);
    function cap(p) { var tr = E.trendAt(ser, p.date); return '<div class="center"><img src="' + p.data + '" alt="" style="width:100%;border-radius:10px"><div class="small"><b>' + esc(dlabel(p.date)) + '</b></div>' + (tr != null ? '<div class="tiny muted">' + fr(tr, 1) + ' kg</div>' : '') + '</div>'; }
    return '<h2>Avant / maintenant</h2><div class="grid2">' + cap(a) + cap(b) + '</div><p class="tiny muted mt">' + Math.round((E.num(b.date) - E.num(a.date))) + ' jours d’écart.</p><button class="btn block mt" data-a="closeModal">Fermer</button>';
  };

  /* ---------- Profil & réglages ---------- */
  V.profile = function () {
    var p = S.profile, W = E.weightNow(S), f = ui.f;
    if (f.sex == null) f.sex = p.sex;
    var h = back() + '<h1>Profil et réglages</h1><div class="card"><h3>Vous</h3>' +
      '<label class="field"><span>Prénom (affiché sur l’accueil)</span><input id="pn" type="text" maxlength="30" value="' + esc(p.name || '') + '"></label><div class="mb">' + seg('sex', [['m', 'Homme'], ['f', 'Femme']], f.sex) + '</div>' +
      '<div class="grid3"><label class="field"><span>Âge</span><input id="pa" type="text" inputmode="numeric" value="' + p.age + '"></label><label class="field"><span>Taille (cm)</span><input id="ph" type="text" inputmode="numeric" value="' + p.height + '"></label><label class="field"><span>% gras (option)</span><input id="pb" type="text" inputmode="decimal" value="' + (p.bf || '') + '"></label></div>' +
      '<label class="field"><span>Activité hors séances + entraînement</span><select id="pact">' + [[1.375, 'Légère (1 à 3 séances / semaine)'], [1.55, 'Modérée (3 à 5 séances)'], [1.725, 'Élevée (6+ séances ou métier physique)']].map(function (o) { return '<option value="' + o[0] + '"' + (p.activity === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Poids objectif (kg, option)</span><input id="pgw" type="text" inputmode="decimal" value="' + (p.goalWeight || '') + '"></label></div>';
    h += '<div class="card"><h3>Protéines et lipides (fixes)</h3><p class="small muted">Ces deux valeurs ne bougent pas : seuls les glucides s’adaptent aux ajustements.</p>' +
      '<div class="grid2"><label class="field"><span>Protéines (g/jour)</span><input id="ppg" type="text" inputmode="numeric" value="' + p.pG + '" data-i="gkg"></label><label class="field"><span>Lipides (g/jour)</span><input id="pfg" type="text" inputmode="numeric" value="' + p.fG + '" data-i="gkg"></label></div>' +
      '<div class="small muted" id="gkg">≈ ' + fr(p.pG / W, 2) + ' g/kg de protéines · ' + fr(p.fG / W, 2) + ' g/kg de lipides (poids de tendance : ' + fr(W, 1) + ' kg)</div>' +
      '<button class="btn small mt" data-a="recalcMacros">Recalculer : 2,2 g/kg · 0,8 g/kg</button></div>';
    h += '<div class="card"><h3>Application</h3><div class="mb"><span class="small muted">Thème</span>' + seg('theme', [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']], S.settings.theme) + '</div>' +
      '<label class="check' + (S.settings.auto ? ' on' : '') + '" data-a="toggleAuto" style="border:0"><span class="box">' + Ic('check') + '</span><div class="grow">Ajustement automatique chaque semaine<div class="tiny muted">Sinon, vous validez le bilan à la main.</div></div></label>' +
      '<label class="check' + (S.settings.remind !== false ? ' on' : '') + '" data-a="toggleRemind" style="border:0"><span class="box">' + Ic('check') + '</span><div class="grow">Rappel mesures et photo (dans l’app)<div class="tiny muted">Un bandeau apparaît dans « Aujourd’hui » tous les ' + (S.settings.bodyEvery || 14) + ' jours. Pas de notification système : une app sans serveur ne peut pas en envoyer.</div></div></label></div>';
    h += '<button class="btn primary block" data-a="saveProfile">Enregistrer</button>';
    return h;
  };
  I.gkg = function () {
    var W = E.weightNow(S), p = parseNum($('ppg').value) || 0, f = parseNum($('pfg').value) || 0;
    $('gkg').textContent = '≈ ' + fr(p / W, 2) + ' g/kg de protéines · ' + fr(f / W, 2) + ' g/kg de lipides';
  };
  A.recalcMacros = function () { var W = E.weightNow(S); $('ppg').value = Math.round(2.2 * W); $('pfg').value = Math.round(0.8 * W); I.gkg(); };
  A.toggleRemind = function () { S.settings.remind = S.settings.remind === false; ui.modalKeep = true; commit(); };
  A.toggleAuto = function () { S.settings.auto = !S.settings.auto; ui.modalKeep = true; commit(); };
  var prevFseg = A.fseg;
  A.fseg = function (el) {
    if (el.dataset.n === 'theme') { S.settings.theme = el.dataset.v; commit(); return; }
    if (el.dataset.n === 'sex' && ui.sub === 'profile') { ui.f.sex = el.dataset.v; var keep = readProfileInputs(); ui.f._keep = keep; render(); restoreProfile(); return; }
    prevFseg(el);
  };
  function readProfileInputs() {
    var ids = ['pn', 'pa', 'ph', 'pb', 'pact', 'pgw', 'ppg', 'pfg'], o = {};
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
    p.name = ($('pn') ? $('pn').value : '').trim().slice(0, 30);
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
    h += '<div class="card"><h3>Photos de progression</h3><p class="small muted">Les photos sont stockées à part (elles pèsent plus lourd) et ne sont pas dans la sauvegarde principale. Exportez-les aussi si vous changez de téléphone.</p><div class="grid2"><button class="btn" data-a="exportPhotos">Exporter les photos</button><label class="btn" style="text-align:center">Importer<input type="file" accept=".json,application/json" data-c="impPhotos" style="display:none"></label></div></div>';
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
  A.exportFile = function () { download('caltracker-sauvegarde-' + stamp() + '.json', exportJson(), 'application/json'); markExport(); commit(); toast('Sauvegarde exportée'); };
  A.exportShare = function () {
    var file = new File([exportJson()], 'caltracker-sauvegarde-' + stamp() + '.json', { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Sauvegarde CalTracker' }).then(function () { markExport(); commit(); toast('Sauvegarde partagée'); }).catch(function () {});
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
    Object.assign(S, st); Store.rebuildFoods(S);
    ui.tab = 'today'; ui.sub = null; ui.date = E.today(); ui.f = {};
    commit(); toast('Données importées');
  }
  I.impfile = function (el) {
    var f = el.files && el.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function () { doImport(String(r.result)); }; r.onerror = function () { toast('Lecture impossible'); }; r.readAsText(f);
  };
  A.importText = function () { var t = $('imptext').value.trim(); if (!t) { toast('Collez d’abord le texte'); return; } doImport(t); };
  A.exportPhotos = function () {
    window.Body.all().then(function (l) {
      if (!l.length) { toast('Aucune photo à exporter'); return; }
      download('caltracker-photos-' + stamp() + '.json', JSON.stringify({ app: 'muscu-nutri-photos', photos: l }), 'application/json'); toast(l.length + ' photo(s) exportée(s)');
    }).catch(function () { toast('Export impossible'); });
  };
  I.impPhotos = function (el) {
    var f = el.files && el.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(String(r.result)); if (!o || o.app !== 'muscu-nutri-photos' || !Array.isArray(o.photos)) throw 0;
        var ok = o.photos.filter(function (p) { return p && p.id && p.data && /^data:image\//.test(p.data) && /^\d{4}-\d{2}-\d{2}$/.test(p.date); });
        Promise.all(ok.map(function (p) { return window.Body.add({ id: String(p.id), date: p.date, pose: p.pose || 'face', data: p.data, t: p.t || 0 }); })).then(function () { ui.photos = null; toast(ok.length + ' photo(s) importée(s)'); });
      } catch (e) { toast('Fichier de photos invalide'); }
    };
    r.readAsText(f); el.value = '';
  };
  A.wipe = function () {
    if (!confirm('Effacer définitivement toutes vos données ? Pensez à exporter une sauvegarde avant.')) return;
    if (!confirm('Dernière confirmation : tout supprimer ?')) return;
    var fresh = Store.defaultState(); Object.keys(S).forEach(function (k) { delete S[k]; }); Object.assign(S, fresh); Store.rebuildFoods(S); try { window.Body.clear(); } catch (e) {} ui.photos = null;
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
    h += det('11. Plan de repas et courses', '<p>Pour chaque repas, l’application choisit une source de protéines, un féculent, des légumes et, si besoin, un peu de lipides, puis calcule les grammes pour atteindre les macros du repas. Les quantités sont arrondies, puis les féculents sont réajustés pour coller aux calories du jour. La liste de courses additionne les quantités de la semaine, regroupées par rayon.</p><p>Les aliments viennent de la base intégrée : vos <b>favoris</b> (l’étoile) passent en premier (si vous en avez au moins 4 pour un rôle, seuls eux sont utilisés), sinon l’application complète avec des aliments courants. Les aliments <b>exclus</b> et ceux qui ne respectent pas vos <b>préférences</b> (végétarien, sans lactose…) ne sont jamais proposés.</p>');
    h += det('12. Base d’aliments, favoris et repas enregistrés', '<p>La base intègre plus de 300 aliments (valeurs moyennes pour 100 g, ordre de grandeur des tables Ciqual/ANSES et USDA : elles varient selon les marques et la cuisson). Une valeur ne vous convient pas ? Ouvrez l’aliment (Plus › Mes aliments, bouton Modifier) et corrigez-la ; vous pouvez revenir à l’original. Vous pouvez aussi créer vos aliments ou scanner un code-barres.</p><p><b>Favoris</b> : touchez l’étoile à côté d’un aliment. Un aliment que vous ajoutez 3 fois à votre journal devient favori tout seul. <b>Exclus</b> : l’icône d’interdiction pour ne plus jamais le voir dans les propositions du plan.</p><p><b>Mes repas</b> : enregistrez un repas habituel (« Enregistrer comme repas » sous un repas du journal) puis ajoutez-le en un geste, avec un multiplicateur de portion. Activez « Utiliser dans le plan » pour qu’il apparaisse dans la semaine, quantités adaptées à vos objectifs. <b>Plans enregistrés</b> : dans l’onglet Repas, enregistrez le plan de la semaine et réappliquez-le plus tard.</p>');
    h += det('13. Micronutriments, mesures, photos et pas', '<p><b>Micronutriments</b> : chaque aliment de la base porte des valeurs pour 11 éléments (fibres, sodium, calcium, fer, magnésium, potassium, zinc, vitamines C, D, B12 et A). Le journal les additionne ; le détail s’ouvre depuis « Aujourd’hui ». Ce sont des <b>moyennes par aliment</b> (ordre de grandeur) : fiez-vous aux tendances sur plusieurs jours. Les repères sont ceux d’un adulte (ANSES/EFSA) ; le sodium est une <b>limite</b> (≈ 6 g de sel). Les lignes sans données (saisie rapide, resto) ne sont pas comptées : le total est alors un minimum.</p><p><b>Mesures et photos</b> : la balance ne montre pas où le corps change. Mesurez au même endroit, dans les mêmes conditions, toutes les 2 à 4 semaines ; comparez des tendances. Les photos restent sur votre téléphone.</p><p><b>Pas</b> : saisis à la main (une app web ne peut pas lire Santé). Ils n’ajustent pas vos objectifs, ils aident à repérer une baisse d’activité.</p>');
    h += det('14. Limites et sécurité', '<p>Cette application est un outil d’aide à la décision, <b>pas un avis médical</b>. Elle est destinée aux adultes en bonne santé. Ne l’utilisez pas pour perdre du poids si votre IMC est inférieur à 18,5, en cas d’antécédents de troubles alimentaires, de grossesse ou d’allaitement, ou de pathologie : demandez l’avis d’un professionnel de santé. Les valeurs nutritionnelles intégrées sont des moyennes ; modifiez-les selon vos emballages.</p>');
    h += det('15. Vos données', '<p>Aucun compte, aucun serveur : tout reste dans le stockage local de ce téléphone, même hors ligne. Exportez régulièrement une sauvegarde (Plus › Mes données). Sur iPhone, ouvrez l’app depuis l’écran d’accueil (Partager › Sur l’écran d’accueil).</p>');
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
    if (!o.d) o.d = { sex: 'm', age: '', height: '', weight: '', activity: 1.55, bf: '', mode: 'cut', rate: 0.6, goal: '', diet: {} };
    var d = o.d;
    if (st === 0) {
      h += '<h1>Manger pour progresser</h1><p>CalTracker calcule vos objectifs pour la musculation et les ajuste chaque semaine d’après vos résultats réels.</p>' +
        '<div class="card okcard"><p class="okl">' + Ic('check') + '<span>Fonctionne <b>sans connexion</b>, sans compte</span></p><p class="okl">' + Ic('check') + '<span>Données <b>uniquement sur votre téléphone</b></span></p><p class="okl">' + Ic('check') + '<span>Protéines et lipides stables, glucides qui s’adaptent</span></p><p class="okl">' + Ic('check') + '<span>Plan de repas, courses, tendance de poids</span></p></div>' +
        '<p class="small muted">Outil pour adultes en bonne santé, ne remplace pas un avis médical. Déconseillé en cas de troubles alimentaires, de grossesse ou de pathologie sans avis d’un professionnel.</p><button class="btn primary block" data-a="onbNext">Commencer</button>' + (App.Trade ? '<button class="cal-swp onb-swp" data-a="calSwitch">' + Ic('arrow-left-right') + 'Journal de trading</button>' : '');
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
      h += '<h1>Vos préférences</h1><p class="small muted">Une seule question : y a-t-il des aliments que vous évitez ? Le plan de repas en tiendra compte. Plus besoin de cocher des aliments : la base en contient déjà plus de 300, et vous pourrez ajouter des favoris ou en exclure plus tard.</p>' +
        '<div class="card">' + dietChips(d.diet, 'onbDiet') + '<p class="tiny muted mt-s">Rien à cocher si vous mangez de tout.</p></div>' +
        '<div class="grid2 mt"><button class="btn" data-a="onbBack">Retour</button><button class="btn primary" data-a="onbNext">Suivant</button></div>';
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
  A.onbDiet = function (el) { var d = ui.onb.d; d.diet[el.dataset.k] = !d.diet[el.dataset.k]; render(); };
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
    S.diet = {}; Object.keys(d.diet || {}).forEach(function (k) { if (d.diet[k]) S.diet[k] = true; });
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
    /* Raccourcis : ?a=add (repas), ?a=water (eau), ?a=weight (poids) */
    var dl = (String(location.search).match(/[?&]a=(add|water|weight|trade)\b/) || [])[1];
    if (dl === 'trade' && App.Trade) { ui.splash = false; ui.enter = true; ui.app = 'trade'; try { history.replaceState(null, '', location.pathname); localStorage.setItem('ct-app', 'trade'); } catch (e) {} dl = null; }
    else if (dl === 'trade') dl = null;
    if (dl && S.onboarded) { ui.splash = false; ui.enter = true; ui.app = 'cal'; }
    render();
    if (dl && S.onboarded) {
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      if (dl === 'add') A.fab(); else if (dl === 'water') A.openWater(); else { ui.tab = 'weight'; ui.sub = null; render(); }
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') {
        var t = E.today();
        ui.bnSess = {}; /* nouvelle ouverture : la bannière déjà montrée aujourd'hui ne revient pas */
        if (ui.date !== t && !ui._userNav) ui.date = t;
        autoAdjust(); render();
      }
    });
  }
  window.__App = App;
  boot();
})();
