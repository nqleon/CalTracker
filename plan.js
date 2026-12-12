/* Génération du plan de repas hebdomadaire + liste de courses. */
(function (root) {
  'use strict';
  var E = root.Engine;

  var SLOT_LABEL = { b: 'Petit-déjeuner', m: 'Déjeuner', s: 'Collation', d: 'Dîner', s2: 'Collation du soir' };
  var SLOT_TYPE = { b: 'b', m: 'm', d: 'm', s: 's', s2: 's' };

  function slotsFor(n) {
    if (n <= 3) return [['b', 0.28], ['m', 0.36], ['d', 0.36]];
    if (n === 4) return [['b', 0.25], ['m', 0.30], ['s', 0.15], ['d', 0.30]];
    return [['b', 0.22], ['m', 0.27], ['s', 0.12], ['d', 0.27], ['s2', 0.12]];
  }

  function foodById(state, id) {
    var by = state.foods && state.foods._by;
    if (by) return by[id] || null;
    for (var i = 0; i < state.foods.length; i++) if (state.foods[i].id === id) return state.foods[i];
    return null;
  }
  var DIET_TAGS = { veg: 'mp', vegan: 'mpola', nolact: 'l', noglu: 'g', nonut: 'n', noegg: 'o' };
  function dietOk(state, f) {
    var d = state.diet || {}, t = f.t || '';
    for (var k in DIET_TAGS) if (d[k]) for (var i = 0; i < DIET_TAGS[k].length; i++) if (t.indexOf(DIET_TAGS[k].charAt(i)) >= 0) return false;
    return true;
  }
  function isFav(state, f) { return !!(state.prefs && state.prefs.fav[f.id]); }
  function isEx(state, f) { return !!(state.prefs && state.prefs.ex[f.id]); }
  function eligible(state, f) { return !isEx(state, f) && dietOk(state, f); }

  function macrosOf(food, g) {
    var m = g / 100;
    return { k: food.k * m, p: food.p * m, c: food.c * m, f: food.f * m };
  }

  /* Aliments utilisables par le plan : favoris d'abord (s'il y en a au moins 4 pour ce rôle), sinon favoris + aliments « courants » de la base.
     Les exclus et ceux qui ne respectent pas les préférences alimentaires ne sont jamais proposés. */
  function pools(state, slotType) {
    var ok = state.foods.filter(function (f) { return eligible(state, f); });
    function pick(roles, useSlot) {
      var base = ok.filter(function (f) { return roles.indexOf(f.r) >= 0 && (!useSlot || f.sl.indexOf(slotType) >= 0); });
      var fav = base.filter(function (f) { return isFav(state, f); });
      var common = base.filter(function (f) { return !isFav(state, f) && (f.t || '').indexOf('c') >= 0; });
      var list = fav.length >= 4 ? fav : fav.concat(common);
      if (!list.length) list = base.filter(function (f) { return (f.t || '').indexOf('x') < 0; });
      return list;
    }
    var P = pick(['P'], true); if (!P.length) P = pick(['P'], false);
    var C, F = pick(['F'], true);
    if (slotType === 'm') C = pick(['C'], true);
    else C = pick(['C', 'R'], true);
    if (!C.length) C = pick(['C'], false);
    if (!F.length) F = pick(['F'], false);
    var V = slotType === 'm' ? pick(['V'], true) : [];
    var R = slotType === 'b' ? pick(['R'], true) : [];
    return { P: P, C: C, F: F, V: V, R: R };
  }
  function canPlan(state) {
    var a = pools(state, 'm'), b = pools(state, 'b');
    return !!(a.P.length && a.C.length && b.P.length && b.C.length);
  }

  function pickIdx(arr, i) { return arr.length ? arr[((i % arr.length) + arr.length) % arr.length] : null; }

  function roundQty(food, g) {
    if (food.pc && food.pc >= 25) {
      var n = Math.round(g / food.pc);
      if (n < 1) n = g > 0.4 * food.pc ? 1 : 0;
      return n * food.pc;
    }
    var step = g < 15 ? 1 : (g >= 200 ? 10 : 5);
    return Math.max(0, Math.round(g / step) * step);
  }

  /* Construit un repas qui vise tgt = {k,p,c,f}. v = variante (pour la rotation) */
  function buildMeal(state, slot, tgt, v) {
    var st = SLOT_TYPE[slot], pl = pools(state, st);
    var items = [], warn = [];
    var pr = pickIdx(pl.P, v), cr = pickIdx(pl.C, v + (st === 'm' ? 1 : 0)), ft = pickIdx(pl.F, v);
    var vg = pickIdx(pl.V, v);
    if (!pr) warn.push('Aucune source de protéines cochée');
    if (!cr) warn.push('Aucun féculent coché');
    var P = tgt.p, C = tgt.c, F = tgt.f;
    var vgG = 0;
    if (vg) { vgG = vg.pg; var vm = macrosOf(vg, vgG); P -= vm.p; C -= vm.c; F -= vm.f; }
    var gp = 0, gc = 0, gf = 0, i;
    for (i = 0; i < 8; i++) {
      if (cr) gc = Math.max(0, (C - (pr ? pr.c * gp / 100 : 0) - (ft ? ft.c * gf / 100 : 0)) / (cr.c / 100 || 1));
      if (pr) gp = Math.max(0, (P - (cr ? cr.p * gc / 100 : 0) - (ft ? ft.p * gf / 100 : 0)) / (pr.p / 100 || 1));
      if (ft) gf = Math.max(0, (F - (pr ? pr.f * gp / 100 : 0) - (cr ? cr.f * gc / 100 : 0)) / (ft.f / 100 || 1));
    }
    function cap(food, g) { return Math.min(g, Math.max(food.pg * 2.6, 60)); }
    if (pr) gp = cap(pr, gp);
    if (cr) gc = cap(cr, gc);
    if (ft) gf = Math.min(gf, Math.max(ft.pg * 2, 20));
    if (pr && gp > 0) { var q = roundQty(pr, gp); if (q > 0) items.push({ id: pr.id, g: q, role: 'P' }); }
    if (cr && gc > 0) { var q2 = roundQty(cr, gc); if (q2 > 0) items.push({ id: cr.id, g: q2, role: 'C' }); }
    if (vg && vgG > 0) items.push({ id: vg.id, g: roundQty(vg, vgG), role: 'V' });
    if (ft && gf >= 3) { var q3 = roundQty(ft, gf); if (q3 > 0) items.push({ id: ft.id, g: q3, role: 'F' }); }
    return { slot: slot, label: SLOT_LABEL[slot], tgt: { k: tgt.k, p: tgt.p, c: tgt.c, f: tgt.f }, items: items, v: v, warn: warn };
  }

  function mealTotals(state, meal) {
    var t = { k: 0, p: 0, c: 0, f: 0 };
    meal.items.forEach(function (it) {
      var f = foodById(state, it.id); if (!f) return;
      var m = macrosOf(f, it.g); t.k += m.k; t.p += m.p; t.c += m.c; t.f += m.f;
    });
    return t;
  }
  function dayPlanTotals(state, meals) {
    var t = { k: 0, p: 0, c: 0, f: 0 };
    meals.forEach(function (m) { var x = mealTotals(state, m); t.k += x.k; t.p += x.p; t.c += x.c; t.f += x.f; });
    return t;
  }

  /* Ajuste les féculents pour coller aux calories du jour */
  function balanceDay(state, meals, targetK) {
    for (var pass = 0; pass < 2; pass++) {
      var tot = dayPlanTotals(state, meals);
      var diff = targetK - tot.k;
      var ck = 0;
      meals.forEach(function (m) { m.items.forEach(function (it) { if (it.role === 'C') { var f = foodById(state, it.id); if (f) ck += macrosOf(f, it.g).k; } }); });
      if (ck < 50) break;
      var factor = E.clamp((ck + diff) / ck, 0.6, 1.7);
      meals.forEach(function (m) {
        m.items.forEach(function (it) {
          if (it.role === 'C') {
            var f = foodById(state, it.id);
            var g = roundQty(f, it.g * factor);
            if (g > 0) it.g = g;
          }
        });
      });
    }
  }

  /* Repas enregistrés par l'utilisateur : un repas sur deux environ, adapté en quantité à la cible du repas */
  function recipeKcal(state, r) {
    var k = 0;
    for (var i = 0; i < r.items.length; i++) { var f = r.items[i].id && foodById(state, r.items[i].id); if (!f) return 0; k += f.k * r.items[i].g / 100; }
    return k;
  }
  function recipeMeal(state, slot, tgt, n) {
    if (!state.profile.useRecipes) return null;
    var st = SLOT_TYPE[slot];
    var recs = (state.recipes || []).filter(function (r) { return r.plan && r.slot === st && r.items.length && recipeKcal(state, r) > 50; });
    if (!recs.length || ((n % 2) + 2) % 2 !== 0) return null;
    var r = recs[Math.floor(Math.abs(n) / 2) % recs.length], k0 = recipeKcal(state, r);
    var fac = E.clamp(tgt.k / k0, 0.5, 2.2), items = [];
    r.items.forEach(function (it) { var f = foodById(state, it.id), g = roundQty(f, it.g * fac); if (g > 0) items.push({ id: it.id, g: g }); });
    return { slot: slot, label: SLOT_LABEL[slot], tgt: { k: tgt.k, p: tgt.p, c: tgt.c, f: tgt.f }, items: items, v: 0, warn: [], recipe: r.n };
  }

  /* Plans enregistrés */
  function planToSaved(plan, name, date) {
    return {
      id: 'p_' + Date.now().toString(36), n: name, created: date,
      days: plan.days.map(function (d) {
        return d.meals.map(function (m) {
          var o = { slot: m.slot, items: m.items.map(function (it) { var x = { id: it.id, g: it.g }; if (it.role) x.role = it.role; return x; }) };
          if (m.recipe) o.recipe = m.recipe;
          return o;
        });
      })
    };
  }
  function fromSaved(state, saved, monday, seed) {
    var days = [];
    for (var i = 0; i < 7; i++) {
      var meals = (saved.days[i] || []).map(function (m) {
        var items = m.items.filter(function (it) { return foodById(state, it.id); }).map(function (it) { var x = { id: it.id, g: it.g }; if (it.role) x.role = it.role; return x; });
        var meal = { slot: m.slot, label: SLOT_LABEL[m.slot] || m.slot, items: items, v: 0, warn: [] };
        if (m.recipe) meal.recipe = m.recipe;
        var t = mealTotals(state, meal); meal.tgt = { k: t.k, p: t.p, c: t.c, f: t.f };
        return meal;
      });
      days.push({ date: E.add(monday, i), meals: meals, resto: null });
    }
    return { week: monday, seed: seed, days: days, saved: saved.n };
  }

  function generateDay(state, date, seed, dayIdx) {
    var tg = E.dayTarget(state, date);
    var L = state.log[date] || {};
    var slots = slotsFor(state.profile.meals);
    var rep = state.profile.repeat || 1;
    var rp = null, rest = { k: tg.kcal, p: tg.p, c: tg.c, f: tg.f };
    var rpl = L.restoPlan;
    if (rpl) {
      rp = rpl;
      rest = { k: Math.max(0, tg.kcal - rpl.k), p: Math.max(0, tg.p - rpl.p), c: Math.max(0, tg.c - rpl.c), f: Math.max(0, tg.f - rpl.f) };
      slots = slots.filter(function (s) { return s[0] !== rpl.slot; });
    }
    var sumShare = slots.reduce(function (a, s) { return a + s[1]; }, 0);
    var base = Math.floor(dayIdx / rep);
    var meals = slots.map(function (s, i) {
      var sh = s[1] / sumShare;
      var tgt = { k: rest.k * sh, p: rest.p * sh, c: rest.c * sh, f: rest.f * sh };
      var rm = recipeMeal(state, s[0], tgt, base + i + seed);
      return rm || buildMeal(state, s[0], tgt, seed * 7 + base * 3 + i * 2 + (s[0] === 'd' ? 1 : 0));
    });
    balanceDay(state, meals, rest.k);
    return { date: date, meals: meals, resto: rp };
  }

  function generate(state, monday, seed) {
    var days = [];
    for (var i = 0; i < 7; i++) days.push(generateDay(state, E.add(monday, i), seed, i));
    return { week: monday, seed: seed, days: days };
  }

  function regenMeal(state, plan, dayIdx, mealIdx) {
    var day = plan.days[dayIdx], m = day.meals[mealIdx];
    var nm = buildMeal(state, m.slot, m.tgt, (m.v || 0) + 1);
    day.meals[mealIdx] = nm;
    var total = day.meals.reduce(function (a, x) { return a + x.tgt.k; }, 0);
    balanceDay(state, day.meals, total);
  }

  /* Liste de courses */
  function groceryList(state, plan, fromDate) {
    var acc = {};
    plan.days.forEach(function (d) {
      if (fromDate && d.date < fromDate) return;
      d.meals.forEach(function (m) {
        m.items.forEach(function (it) { acc[it.id] = (acc[it.id] || 0) + it.g; });
      });
    });
    var bySection = {};
    Object.keys(acc).forEach(function (id) {
      var f = foodById(state, id); if (!f) return;
      (bySection[f.s] = bySection[f.s] || []).push({ id: id, food: f, g: acc[id] });
    });
    Object.keys(bySection).forEach(function (s) { bySection[s].sort(function (a, b) { return a.food.n.localeCompare(b.food.n, 'fr'); }); });
    return bySection;
  }

  function fr(n, d) { return Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function qtyText(food, g) {
    var s = g >= 1000 ? fr(g / 1000, 2).replace(/,?0+$/, '') + ' kg' : Math.round(g) + ' g';
    if (food.pc && food.pn) {
      var n = Math.round(g / food.pc);
      if (n >= 1) s = n + ' ' + food.pn + (n > 1 && !/s$/.test(food.pn) ? 's' : '') + ' (' + s + ')';
    }
    return s;
  }

  root.Plan = {
    SLOT_LABEL: SLOT_LABEL, canPlan: canPlan, dietOk: dietOk, eligible: eligible, isFav: isFav, planToSaved: planToSaved, fromSaved: fromSaved, recipeKcal: recipeKcal, slotsFor: slotsFor, foodById: foodById, macrosOf: macrosOf,
    generate: generate, generateDay: generateDay, regenMeal: regenMeal, mealTotals: mealTotals,
    dayPlanTotals: dayPlanTotals, groceryList: groceryList, qtyText: qtyText, roundQty: roundQty
  };
})(window);
