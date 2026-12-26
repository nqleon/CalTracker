/* CalTracker — Wrapped : le bilan du mois en diapositives animées.
   Tout est calculé sur l'appareil à partir du journal ; rien n'est envoyé. */
(function () {
  'use strict';
  var App = window.App, E = App.E, A = App.A, V = App.V, esc = App.esc, Ic = window.Icons;
  var MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  var SLOT = { b: 'Petit-déjeuner', m: 'Déjeuner', s: 'Collation', d: 'Dîner', s2: 'Collation du soir' };
  var SLOT_COL = { b: '#ff9f0a', m: '#30d158', s: '#ff375f', d: '#7d7aff', s2: '#bf5af2' };
  var THEMES = {
    intro: ['#0a84ff', '#bf5af2', '#ff375f'], days: ['#30d158', '#0a84ff', '#64d2ff'], prot: ['#ff9f0a', '#ff375f', '#bf5af2'],
    food: ['#bf5af2', '#5e5ce6', '#0a84ff'], slot: ['#ff9f0a', '#ffd60a', '#ff375f'], goal: ['#30d158', '#ffd60a', '#0a84ff'],
    water: ['#0a84ff', '#64d2ff', '#5e5ce6'], weight: ['#ff375f', '#ff9f0a', '#bf5af2'], streak: ['#ff9f0a', '#ff375f', '#ffd60a'],
    persona: ['#bf5af2', '#ff375f', '#ff9f0a'], end: ['#0a84ff', '#30d158', '#bf5af2']
  };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var nf = function (n, d) { return App.fr(n, d || 0); };
  var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var clean = function (s) { return String(s || '').replace(/ \(.*\)/, ''); };
  var reduced = function () { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

  /* ---------- Calculs ---------- */
  function monthDays(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), n = new Date(y, m, 0).getDate(), out = [];
    for (var i = 1; i <= n; i++) out.push(ym + '-' + pad(i));
    return out;
  }
  function prevMonth(today) { var y = +today.slice(0, 4), m = +today.slice(5, 7) - 1; if (m < 1) { m = 12; y--; } return y + '-' + pad(m); }
  function countedIn(ym, today) {
    var S = App.S, n = 0;
    monthDays(ym).forEach(function (d) { if (d <= today && S.log[d] && E.isCounted(S, d)) n++; });
    return n;
  }
  function persona(r) {
    var n = r.n;
    if (n >= 10 && r.nOkK / n >= 0.8) return { t: 'Le Métronome', d: 'Vos calories tombent pile dans la cible, jour après jour.' };
    if (n >= 8 && r.avgTgP && r.avgP >= r.avgTgP * 0.95 && r.nOkP / n >= 0.7) return { t: 'La Machine à protéines', d: 'Vous avez tenu vos protéines presque tous les jours.' };
    if (r.elapsed >= 20 && n / r.elapsed >= 0.9) return { t: 'L’Assidu', d: 'Presque aucun jour sans noter vos repas.' };
    if (r.waterDays >= 10 && r.waterOk / r.waterDays >= 0.7) return { t: 'L’Hydraté', d: 'Vous avez bu votre eau comme on tient un entraînement.' };
    if (r.slotList.length && r.slotList[0].s === 'b' && r.slotList[0].pct >= 0.3) return { t: 'Le Roi du petit-déj', d: 'Votre journée se joue dès le matin.' };
    if (r.distinct >= 40) return { t: 'L’Explorateur', d: 'Vous avez goûté plus de ' + (Math.floor(r.distinct / 10) * 10) + ' aliments différents.' };
    if (r.streak >= 7) return { t: 'Le Régulier', d: 'Une série de ' + r.streak + ' jours sans lâcher.' };
    return { t: 'Le Challenger', d: 'Chaque repas noté compte. Le mois prochain, on monte d’un cran.' };
  }
  function compute(ym, todayStr) {
    var S = App.S, today = todayStr || E.today(), all = monthDays(ym), days = all.filter(function (d) { return d <= today; });
    var goalW = App.waterGoal ? App.waterGoal() : 2000;
    var r = {
      ym: ym, y: +ym.slice(0, 4), mo: +ym.slice(5, 7), label: MONTHS[+ym.slice(5, 7) - 1], all: all, nDays: all.length, elapsed: days.length, today: today,
      counted: [], foods: {}, slots: {}, nOkK: 0, nOkP: 0, sumK: 0, sumP: 0, sumTgP: 0, streak: 0, water: 0, waterDays: 0, waterOk: 0, weights: [], best: null
    };
    var run = 0;
    days.forEach(function (d) {
      var wl = (S.water && S.water[d]) || [], ml = wl.reduce(function (a, x) { return a + (x.ml || 0); }, 0);
      if (ml > 0) { r.water += ml; r.waterDays++; if (ml >= goalW * 0.9) r.waterOk++; }
      if (S.weights && S.weights[d] != null) r.weights.push({ d: d, w: S.weights[d] });
      if (!S.log[d] || !E.isCounted(S, d)) { run = 0; return; }
      run++; if (run > r.streak) r.streak = run;
      var t = E.dayTotals(S, d), tg = E.dayTarget(S, d, true);
      r.counted.push(d); r.sumK += t.k; r.sumP += t.p; r.sumTgP += tg.p;
      if (Math.abs(t.k - tg.kcal) <= 0.1 * tg.kcal) r.nOkK++;
      if (t.p >= 0.9 * tg.p) r.nOkP++;
      var dev = Math.abs(t.k - tg.kcal) / (tg.kcal || 1);
      if (t.p >= 0.9 * tg.p && (!r.best || dev < r.best.dev)) r.best = { d: d, k: t.k, p: t.p, dev: dev };
      (S.log[d].e || []).forEach(function (e) {
        var key = e.id || e.n, f = r.foods[key] || (r.foods[key] = { n: e.n, c: 0, g: 0, k: 0 });
        f.c++; f.g += e.g || 0; f.k += e.k || 0;
        r.slots[e.s] = (r.slots[e.s] || 0) + (e.k || 0);
      });
    });
    var n = r.n = r.counted.length;
    r.avgK = n ? r.sumK / n : 0; r.avgP = n ? r.sumP / n : 0; r.avgTgP = n ? r.sumTgP / n : 0;
    r.top = Object.keys(r.foods).map(function (k) { return r.foods[k]; }).sort(function (a, b) { return b.c - a.c || b.k - a.k; });
    r.distinct = r.top.length;
    var totK = 0; Object.keys(r.slots).forEach(function (k) { totK += r.slots[k]; });
    r.slotList = Object.keys(r.slots).map(function (k) { return { s: k, k: r.slots[k], pct: totK ? r.slots[k] / totK : 0 }; }).sort(function (a, b) { return b.k - a.k; });
    r.persona = persona(r);
    return r;
  }
  function months() {
    var S = App.S, today = E.today(), seen = {}, out = [];
    Object.keys(S.log).forEach(function (d) { seen[d.slice(0, 7)] = 1; });
    Object.keys(seen).forEach(function (ym) {
      if (!/^\d{4}-\d{2}$/.test(ym)) return;
      var n = countedIn(ym, today);
      if (n >= 3) out.push({ ym: ym, y: +ym.slice(0, 4), label: MONTHS[+ym.slice(5, 7) - 1], n: n, cur: ym === today.slice(0, 7) });
    });
    return out.sort(function (a, b) { return a.ym < b.ym ? 1 : -1; });
  }
  /* Bandeau « prêt » : mois précédent, 5 jours notés minimum, pendant les 14 premiers jours du mois */
  function pending(todayStr) {
    var S = App.S, t = todayStr || E.today();
    if (+t.slice(8, 10) > 14) return null;
    var ym = prevMonth(t), seen = (S.settings && S.settings.wrapSeen) || {};
    if (seen[ym] || countedIn(ym, t) < 5) return null;
    return { ym: ym, label: MONTHS[+ym.slice(5, 7) - 1] };
  }
  function markSeen(ym) {
    var S = App.S; S.settings = S.settings || {}; S.settings.wrapSeen = S.settings.wrapSeen || {};
    if (!S.settings.wrapSeen[ym]) { S.settings.wrapSeen[ym] = 1; App.commit(); }
  }

  /* ---------- Diapositives ---------- */
  function rv(i, cls, inner) { return '<div class="rv ' + cls + '" style="--i:' + i + '">' + inner + '</div>'; }
  function cnt(to, d) { return '<span class="cnt" data-to="' + to + '" data-d="' + (d || 0) + '">' + (reduced() ? nf(to, d) : nf(0, d)) + '</span>'; }
  function mass(g) { return g >= 1000 ? nf(g / 1000, 1) + ' kg' : nf(g) + ' g'; }

  function build(r) {
    var s = [], n = r.n, S = App.S;
    // 1. Intro
    s.push({ th: 'intro', dur: 4200, html: rv(0, 'wk', 'CalTracker Wrapped') + rv(1, 'wbig w-grad', '<span>' + esc(r.label) + '</span>') + rv(2, 'wsub', esc(r.y) + ' · votre mois en chiffres') + rv(5, 'whint', 'Touchez pour continuer') });
    // 2. Jours notés + calendrier
    var off = (new Date(r.y, r.mo - 1, 1).getDay() + 6) % 7, dots = '', j = 0, i;
    for (i = 0; i < off; i++) dots += '<i class="wdt e" style="--j:' + (j++) + '"></i>';
    r.all.forEach(function (d) { dots += '<i class="wdt' + (r.counted.indexOf(d) >= 0 ? ' on' : '') + '" style="--j:' + (j++) + '"></i>'; });
    s.push({ th: 'days', dur: 5600, html: rv(0, 'wk', 'Vous avez noté vos repas') + rv(1, 'wnum', cnt(n)) + rv(2, 'wsub', 'jour' + (n > 1 ? 's' : '') + ' sur ' + r.elapsed) + '<div class="wcal">' + dots + '</div>' });
    // 3. Protéines
    var kgP = r.sumP / 1000, big = r.sumP >= 1000 ? cnt(kgP, 1) : cnt(Math.round(r.sumP)), unit = r.sumP >= 1000 ? 'kg de protéines' : 'g de protéines';
    var chick = Math.round(r.sumP / 33);
    s.push({ th: 'prot', dur: 5600, html: rv(0, 'wk', 'Vous avez avalé') + rv(1, 'wnum', big) + rv(2, 'wsub', unit) +
      (chick >= 3 ? rv(4, 'wsub soft', 'soit environ ' + nf(chick) + ' blancs de poulet') : '') + rv(5, 'wsub soft', nf(r.avgP) + ' g par jour en moyenne') });
    // 4. Aliment n°1
    if (r.top.length) {
      var t0 = r.top[0], rows = '', mx = t0.c;
      r.top.slice(1, 5).forEach(function (f, k) {
        rows += '<div class="wr rv" style="--i:' + (4 + k) + '"><span class="wn">' + esc(clean(f.n)) + '</span><span class="wcn">' + f.c + '×</span><i class="wrbar" style="--w:' + Math.max(8, Math.round(f.c / mx * 100)) + '%"></i></div>';
      });
      s.push({ th: 'food', dur: 6000, html: rv(0, 'wk', 'Votre aliment du mois') + rv(1, 'wname', esc(clean(t0.n))) +
        rv(2, 'wsub', 'noté ' + t0.c + ' fois · ' + mass(t0.g) + ' au total') + (rows ? rv(3, 'wk small', 'Puis') + '<div class="wlist">' + rows + '</div>' : '') });
    }
    // 5. Repas phare
    if (r.slotList.length >= 2) {
      var tp = r.slotList[0], seg = '', leg = '';
      r.slotList.forEach(function (x, k) {
        seg += '<i style="--w:' + (x.pct * 100).toFixed(1) + '%;--c:' + (SLOT_COL[x.s] || '#fff') + ';--k:' + k + '"></i>';
        if (x.pct >= 0.05) leg += '<span><u style="background:' + (SLOT_COL[x.s] || '#fff') + '"></u>' + esc(SLOT[x.s] || 'Repas') + ' ' + Math.round(x.pct * 100) + ' %</span>';
      });
      s.push({ th: 'slot', dur: 5600, html: rv(0, 'wk', 'Votre repas phare') + rv(1, 'wbig', esc(SLOT[tp.s] || 'Repas')) +
        rv(2, 'wsub', Math.round(tp.pct * 100) + ' % de vos calories') + rv(3, 'wstack', '<div class="wseg">' + seg + '</div>') + rv(4, 'wleg', leg) });
    }
    // 6. Dans la cible
    if (n >= 3) {
      var pct = Math.round(r.nOkK / n * 100);
      s.push({ th: 'goal', dur: 5800, html: rv(0, 'wk', 'Vos calories dans la cible') +
        rv(1, 'wringw', '<svg class="wring" viewBox="0 0 160 160" aria-hidden="true"><circle class="tr" cx="80" cy="80" r="68"/><circle class="pg" cx="80" cy="80" r="68" pathLength="100" style="--o:' + (100 - pct) + '"/></svg><div class="rc"><span>' + cnt(pct) + ' %</span></div>') +
        rv(3, 'wsub', r.nOkK + ' jour' + (r.nOkK > 1 ? 's' : '') + ' sur ' + n + ' (à ± 10 %)') +
        rv(4, 'wsub soft', 'Protéines atteintes ' + r.nOkP + ' jour' + (r.nOkP > 1 ? 's' : '')) });
    }
    // 7. Eau
    if (r.waterDays >= 3) {
      var L = r.water / 1000, g = App.waterGoal ? App.waterGoal() : 2000, avg = r.water / r.waterDays, lvl = Math.max(14, Math.min(86, Math.round(avg / g * 86))), bt = Math.round(L / 1.5);
      s.push({ th: 'water', dur: 5600, html: rv(0, 'wk', 'Vous avez bu') + rv(1, 'wnum', cnt(L, (L >= 100 || Math.abs(L - Math.round(L)) < 0.05) ? 0 : 1)) + rv(2, 'wsub', 'litres d’eau') +
        '<div class="wtank rv" style="--i:3;--h:' + lvl + '%"><i class="wfill"></i></div>' +
        (bt >= 2 ? rv(4, 'wsub soft', 'soit ' + nf(bt) + ' bouteilles de 1,5 L') : rv(4, 'wsub soft', nf(avg / 1000, 1) + ' L par jour en moyenne')) });
    }
    // 8. Poids
    if (r.weights.length >= 2) {
      var w0 = r.weights[0].w, w1 = r.weights[r.weights.length - 1].w, dl = Math.round((w1 - w0) * 10) / 10, mn = Infinity, mxw = -Infinity, pts = [];
      r.weights.forEach(function (x) { mn = Math.min(mn, x.w); mxw = Math.max(mxw, x.w); });
      var rg = Math.max(0.4, mxw - mn);
      r.weights.forEach(function (x) { var di = +x.d.slice(8, 10) - 1; pts.push([8 + di / Math.max(1, r.nDays - 1) * 284, 100 - (x.w - mn) / rg * 84]); });
      var path = pts.map(function (p, k) { return (k ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' '), lp = pts[pts.length - 1];
      var area = path + ' L' + lp[0].toFixed(1) + ' 116 L' + pts[0][0].toFixed(1) + ' 116 Z';
      s.push({ th: 'weight', dur: 5800, html: rv(0, 'wk', 'Sur la balance') +
        rv(1, 'wnum', dl === 0 ? 'Stable' : '<span class="sg">' + (dl < 0 ? '−' : '+') + '</span>' + cnt(Math.abs(dl), 1)) + rv(2, 'wsub', (dl === 0 ? 'autour de ' + nf(w1, 1) + ' kg' : 'kg · de ' + nf(w0, 1) + ' à ' + nf(w1, 1) + ' kg')) +
        '<svg class="wspark rv" style="--i:3" viewBox="0 0 300 120" aria-hidden="true"><path class="ar" d="' + area + '"/><path class="ln" pathLength="100" d="' + path + '"/><circle cx="' + lp[0].toFixed(1) + '" cy="' + lp[1].toFixed(1) + '" r="6"/></svg>' });
    }
    // 9. Série
    if (r.streak >= 3) {
      s.push({ th: 'streak', dur: 5200, html: rv(0, 'wk', 'Votre meilleure série') + rv(1, 'wflame', Ic('flame')) + rv(2, 'wnum', cnt(r.streak)) + rv(3, 'wsub', 'jours d’affilée') });
    }
    // 10. Personnalité
    var p = r.persona;
    s.push({ th: 'persona', dur: 6200, html: rv(0, 'wk', 'Ce mois-ci, vous êtes') + rv(1, 'wspark2', Ic('sparkles')) + rv(2, 'wbig' + (p.t.length > 14 ? ' long' : ''), esc(p.t)) + rv(3, 'wsub', esc(p.d)) +
      rv(5, 'wchips', '<span class="wchip">' + n + ' jours notés</span><span class="wchip">' + nf(r.avgK) + ' kcal/jour</span><span class="wchip">' + nf(r.avgP) + ' g de protéines/jour</span>') });
    // 11. Récap
    var rowsH = '<div class="wrrow"><span>Jours notés</span><b>' + n + ' / ' + r.elapsed + '</b></div>' +
      '<div class="wrrow"><span>Protéines</span><b>' + (r.sumP >= 1000 ? nf(kgP, 1) + ' kg' : nf(r.sumP) + ' g') + '</b></div>' +
      (r.top.length ? '<div class="wrrow"><span>Aliment n°1</span><b>' + esc(clean(r.top[0].n)) + '</b></div>' : '') +
      '<div class="wrrow"><span>Calories dans la cible</span><b>' + r.nOkK + ' jour' + (r.nOkK > 1 ? 's' : '') + '</b></div>' +
      (r.streak >= 2 ? '<div class="wrrow"><span>Meilleure série</span><b>' + r.streak + ' jours</b></div>' : '');
    s.push({ th: 'end', dur: 0, html: rv(0, 'wk', cap(r.label) + ' ' + r.y) + rv(1, 'wname', esc(p.t)) + rv(2, 'wrcard', rowsH) +
      rv(4, 'wbtns', '<button class="wbtn p" data-w="share">Partager</button><button class="wbtn" data-w="close">Fermer</button>') });
    return s;
  }

  /* ---------- Lecteur ---------- */
  var st = null;
  function bars(n) { var h = ''; for (var i = 0; i < n; i++) h += '<i><b></b></i>'; return h; }
  function animCnt(el, token) {
    var to = +el.dataset.to, d = +el.dataset.d || 0, t0 = null, DUR = 1500, DELAY = 450;
    if (reduced()) { el.textContent = nf(to, d); return; }
    function step(ts) {
      if (!st || st.token !== token) return;
      if (t0 === null) t0 = ts;
      var p = Math.min(1, Math.max(0, (ts - t0 - DELAY) / DUR)), e = 1 - Math.pow(1 - p, 4);
      el.textContent = nf(to * e, d);
      if (p < 1) requestAnimationFrame(step); else el.textContent = nf(to, d);
    }
    requestAnimationFrame(step);
  }
  function goTo(i) {
    if (!st) return;
    i = Math.max(0, Math.min(st.slides.length - 1, i));
    var sl = st.slides[i], th = THEMES[sl.th] || THEMES.intro, host = st.root.querySelector('.wst'), old = host.querySelector('.wsl:not(.out)');
    st.i = i; st.token = (st.token || 0) + 1;
    if (old) { old.classList.add('out'); setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 450); }
    var el = document.createElement('section');
    el.className = 'wsl'; el.style.cssText = '--w1:' + th[0] + ';--w2:' + th[1] + ';--w3:' + th[2];
    el.innerHTML = '<i class="wb b1"></i><i class="wb b2"></i><i class="wb b3"></i><div class="wc">' + sl.html + '</div>';
    host.appendChild(el);
    var prog = st.root.querySelector('.wprog'), bs = prog.children;
    prog.style.setProperty('--dur', (sl.dur || 5000) + 'ms');
    for (var k = 0; k < bs.length; k++) bs[k].className = k < i ? 'done' : '';
    void prog.offsetWidth;
    bs[i].className = sl.dur ? 'cur' : 'done';
    var token = st.token;
    [].forEach.call(el.querySelectorAll('.cnt'), function (c) { animCnt(c, token); });
    st.root.setAttribute('data-slide', sl.th);
  }
  function next() { if (st && st.i < st.slides.length - 1) goTo(st.i + 1); }
  function prev() { if (st) goTo(st.i > 0 ? st.i - 1 : 0); }
  function close() {
    if (!st) return;
    document.removeEventListener('keydown', onKey, true);
    if (st.root.parentNode) st.root.parentNode.removeChild(st.root);
    st = null;
  }
  function onKey(e) {
    if (!st) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if ((e.key === ' ' || e.key === 'Enter') && !(document.activeElement && document.activeElement.tagName === 'BUTTON')) { e.preventDefault(); next(); }
  }
  function open(ym, opts) {
    if (!/^\d{4}-\d{2}$/.test(ym || '')) return false;
    var r = compute(ym, opts && opts.today);
    if (r.n < 1) { App.toast('Pas assez de repas notés ce mois-ci'); return false; }
    close();
    var slides = build(r), root = document.createElement('div');
    root.id = 'wrap'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Wrapped de ' + r.label); root.tabIndex = -1;
    root.innerHTML = '<div class="wback"></div><div class="wstory"><div class="wprog">' + bars(slides.length) + '</div><button class="wx" data-w="close" aria-label="Fermer">' + Ic('x') + '</button><div class="wst"></div></div>';
    document.body.appendChild(root);
    st = { r: r, slides: slides, i: 0, root: root, token: 0, hold: null, held: false, down: null };
    var story = root.querySelector('.wstory');
    root.addEventListener('pointerdown', function (e) {
      if (!st || e.target.closest('button')) return;
      st.held = false; st.down = { x: e.clientX, y: e.clientY };
      clearTimeout(st.hold); st.hold = setTimeout(function () { if (st) { st.held = true; root.classList.add('paused'); } }, 240);
    });
    root.addEventListener('pointermove', function (e) {
      if (!st || !st.down || st.held) return;
      if (Math.abs(e.clientX - st.down.x) > 14 || Math.abs(e.clientY - st.down.y) > 14) clearTimeout(st.hold);
    });
    root.addEventListener('pointerup', function (e) {
      if (!st) return;
      clearTimeout(st.hold);
      var was = st.held, d = st.down; st.held = false; st.down = null; root.classList.remove('paused');
      if (!d || e.target.closest('button')) return;
      var dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (dy > 110 && dy > Math.abs(dx) * 1.5) { close(); return; }
      if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) { if (dx < 0) next(); else prev(); return; }
      if (was) return;
      if (Math.abs(dx) < 14 && Math.abs(dy) < 14) { var b = story.getBoundingClientRect(); if (e.clientX - b.left < b.width * 0.33) prev(); else next(); }
    });
    root.addEventListener('pointercancel', function () { if (!st) return; clearTimeout(st.hold); st.held = false; st.down = null; root.classList.remove('paused'); });
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-w]'); if (!b) return;
      if (b.dataset.w === 'close') close(); else if (b.dataset.w === 'share') share();
    });
    root.addEventListener('animationend', function (e) { if (st && e.target.tagName === 'B' && e.target.parentNode.className === 'cur') next(); });
    document.addEventListener('keydown', onKey, true);
    goTo(0);
    try { root.focus({ preventScroll: true }); } catch (e) {}
    markSeen(ym);
    return true;
  }

  /* ---------- Image à partager ---------- */
  function rrect(g, x, y, w, h, rad) { g.beginPath(); g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad); g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath(); }
  function drawShare(r) {
    var W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d'), F = '-apple-system, "SF Pro Display", "Geist Variable", "Segoe UI", system-ui, sans-serif';
    var bg = g.createLinearGradient(0, 0, W * 0.7, H); bg.addColorStop(0, '#2a1466'); bg.addColorStop(0.55, '#0b3d91'); bg.addColorStop(1, '#08142e');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    [[160, 300, 760, 'rgba(191,90,242,.65)'], [960, 1500, 860, 'rgba(10,132,255,.6)'], [920, 360, 520, 'rgba(255,55,95,.45)'], [200, 1700, 520, 'rgba(48,209,88,.35)']].forEach(function (b) {
      var rg = g.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]); rg.addColorStop(0, b[3]); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(0, 0, W, H);
    });
    function fit(txt, x, y, maxW, size, weight, alpha) {
      g.globalAlpha = alpha == null ? 1 : alpha; g.fillStyle = '#fff';
      do { g.font = weight + ' ' + size + 'px ' + F; size -= 4; } while (g.measureText(txt).width > maxW && size > 24);
      g.fillText(txt, x, y); g.globalAlpha = 1;
    }
    fit('CalTracker Wrapped', 80, 150, 900, 46, 600, 0.85);
    fit(cap(r.label) + ' ' + r.y, 80, 330, 920, 170, 800);
    fit(r.persona.t, 80, 450, 920, 78, 700, 0.95);
    var kg = r.sumP >= 1000 ? nf(r.sumP / 1000, 1) + ' kg' : nf(r.sumP) + ' g';
    var cells = [[String(r.n), 'jours notés'], [kg, 'de protéines'], [String(r.nOkK), 'jours dans la cible'], [String(r.streak), 'jours de série max']], cw = 450, ch = 320;
    cells.forEach(function (cl, k) {
      var x = 80 + (k % 2) * (cw + 20), y = 600 + Math.floor(k / 2) * (ch + 20);
      g.fillStyle = 'rgba(255,255,255,.14)'; rrect(g, x, y, cw, ch, 56); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 2; rrect(g, x, y, cw, ch, 56); g.stroke();
      fit(cl[0], x + 40, y + 170, cw - 80, 128, 800); fit(cl[1], x + 40, y + 250, cw - 80, 40, 500, 0.85);
    });
    var y3 = 600 + 2 * (ch + 20);
    g.fillStyle = 'rgba(255,255,255,.14)'; rrect(g, 80, y3, 920, 220, 56); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; rrect(g, 80, y3, 920, 220, 56); g.stroke();
    fit('Aliment n°1', 120, y3 + 80, 840, 40, 500, 0.85);
    fit(r.top.length ? clean(r.top[0].n) : '—', 120, y3 + 170, 840, 84, 800);
    fit('caltracker · nqleon.github.io/CalTracker', 80, 1840, 920, 36, 500, 0.6);
    return c;
  }
  function share() {
    if (!st) return;
    var r = st.r, c;
    try { c = drawShare(r); } catch (e) { App.toast('Image impossible à créer'); return; }
    c.toBlob(function (blob) {
      if (!blob) { App.toast('Image impossible à créer'); return; }
      var name = 'caltracker-wrapped-' + r.ym + '.png', file;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (e) { file = null; }
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: 'Mon Wrapped CalTracker' }).catch(function () {});
      } else {
        var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
        App.toast('Image enregistrée');
      }
    }, 'image/png');
  }

  /* ---------- Intégration à l'appli ---------- */
  A.wrapOpen = function (el) { open(el.dataset.m); };
  A.wrapSkip = function (el) { markSeen(el.dataset.m); };
  V.wrapped = function () {
    var ms = months(), h = '<button class="back" data-a="back">' + Ic('chevron-left') + 'Retour</button><h1>Wrapped</h1><p class="small muted">Le bilan de chaque mois en quelques diapositives : votre aliment n°1, vos records, votre style. Calculé sur votre appareil.</p>';
    if (!ms.length) return h + '<div class="card center muted small">Notez au moins 3 jours de repas dans un même mois pour voir votre premier Wrapped.</div>';
    return h + '<div class="card grp">' + ms.map(function (m) {
      return '<button class="list-btn" data-a="wrapOpen" data-m="' + m.ym + '"><span class="fi">' + Ic('sparkles') + '</span><span class="grow"><b>' + cap(m.label) + ' ' + m.y + '</b><div class="small muted">' + m.n + ' jours notés' + (m.cur ? ' · en cours' : '') + '</div></span><span class="go">' + Ic('chevron-right') + '</span></button>';
    }).join('') + '</div>';
  };
  App.Wrapped = { open: open, close: close, compute: compute, months: months, pending: pending, build: build, drawShare: drawShare, go: goTo, index: function () { return st ? st.i : -1; }, isOpen: function () { return !!st; } };
})();
