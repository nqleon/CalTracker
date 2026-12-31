/* CalTracker — interface (partie 1 : socle, Aujourd'hui, Plan, Courses, Poids) */
(function () {
  'use strict';
  var E = window.Engine, P = window.Plan;
  var App = window.App = { E: E, P: P, A: {}, I: {}, V: {}, M: {} };
  var S = App.S = Store.load();
  var ui = App.ui = { tab: 'today', sub: null, date: E.today(), modal: null, pw: 0, planDay: null, weightRange: 30, grocAll: true, toast: null, dismissed: {}, f: {}, weekOff: 0, onb: { step: 0 }, splash: (function () { try { return !sessionStorage.getItem('ct_splash') && localStorage.getItem('ct-hub') !== '0'; } catch (e) { return true; } })(),
    app: (function () { try { return localStorage.getItem('ct-app') === 'trade' ? 'trade' : 'cal'; } catch (e) { return 'cal'; } })() };

  /* ---------- Utilitaires ---------- */
  var esc = App.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fr = App.fr = function (n, d) { return Number(n).toLocaleString('fr-FR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var parseNum = App.parseNum = function (v) { var x = parseFloat(String(v).replace(',', '.').replace(/\s/g, '')); return isFinite(x) ? x : NaN; };
  var norm = App.norm = function (s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
  var $ = App.$ = function (id) { return document.getElementById(id); };
  var r1 = function (x) { return Math.round(x * 10) / 10; };
  var DAYN = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  var DAYL = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  App.DAYN = DAYN; App.DAYL = DAYL;
  var dlabel = App.dlabel = function (d, long) {
    var s = E.parse(d).toLocaleDateString('fr-FR', long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  var PHASES = App.PHASES = { cut: 'Sèche', maintain: 'Maintien', bulk: 'Prise de masse', minicut: 'Mini-coupure', dietbreak: 'Pause (diet break)', reverse: 'Récupération' };
  var TYPES = App.TYPES = { train: 'Entraînement', rest: 'Repos', refeed: 'Réalimentation', normal: 'Normal' };

  var commit = App.commit = function () { Store.save(S); render(); };
  var save = App.save = function () { Store.save(S); };
  var buzz = App.buzz = function (ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} };
  var toast = App.toast = function (msg, undo) {
    ui.toast = msg; ui.toastUndo = typeof undo === 'function' ? undo : null;
    var rt = document.getElementById('app');
    if (rt) {
      var ot = rt.querySelector('.toast'); if (ot) ot.remove();
      var nt = document.createElement('div'); nt.className = 'toast'; nt.appendChild(document.createTextNode(msg));
      if (ui.toastUndo) { var ub = document.createElement('button'); ub.className = 'tundo'; ub.setAttribute('data-a', 'undo'); ub.textContent = 'Annuler'; nt.appendChild(ub); }
      rt.appendChild(nt);
    } else render();
    clearTimeout(App._tt);
    App._tt = setTimeout(function () { ui.toast = null; ui.toastUndo = null; var t = document.querySelector('.toast'); if (t) t.remove(); }, undo ? 6000 : 2600);
  };
  var logOf = App.logOf = function (d, create) {
    if (!S.log[d]) { if (!create) return null; S.log[d] = { e: [] }; }
    return S.log[d];
  };
  var slotIds = App.slotIds = function () { return P.slotsFor(S.profile.meals).map(function (x) { return x[0]; }); };
  var SL = P.SLOT_LABEL;
  var I_ = window.Icons;
  var ICON = {
    today: I_('calendar-check'), plan: I_('utensils'), meals: I_('utensils'), groc: I_('shopping-cart'), weight: I_('trending-up'), more: I_('ellipsis'),
    add: I_('plus'), flame: I_('flame'), copy: I_('copy'), gear: I_('settings'), steps: I_('footprints'), scale: I_('scale'), ruler: I_('ruler'),
    bookmark: I_('bookmark'), cal: I_('calendar'), people: I_('users'), chev: I_('chevron-right'), drop: I_('droplet'), search: I_('search'), target: I_('target'),
    x: I_('x'), check: I_('check'), star: I_('star'), ban: I_('ban'), pencil: I_('pencil'), trash: I_('trash-2'), camera: I_('camera'), image: I_('image'),
    left: I_('chevron-left'), right: I_('chevron-right')
  };
  ICON.cart = ICON.groc; App.ICON = ICON;

  /* ---------- Rendu principal ---------- */
  var LOGO = App.LOGO = '<svg viewBox="0 0 64 64" class="logo" fill="currentColor"><rect x="10" y="34" width="12" height="20" rx="4"/><rect x="26" y="22" width="12" height="32" rx="4"/><rect x="42" y="10" width="12" height="44" rx="4"/></svg>';
  var SECICON = { fl: 'apple', bo: 'wheat', vp: 'beef', cr: 'milk', ep: 'package', su: 'snowflake', hn: 'nut', bq: 'cup-soda', pr: 'chef-hat', co: 'pill', au: 'utensils' };
  var secIcon = function (k) { return I_(SECICON[k] || 'utensils'); };
  /* ---------- Couleur de l'appli ----------
     Une seule couleur de base (S.settings.accent, "#rrggbb") : tout le reste en est déduit (accent, boutons, halos du fond, anneau des calories).
     Sans choix, rien n'est écrit et les couleurs d'origine de liquid.css s'appliquent. */
  var ACCENTS = App.ACCENTS = [[null, 'Bleu', '#0a84ff'], ['#5e5ce6', 'Indigo', '#5e5ce6'], ['#af52de', 'Violet', '#af52de'], ['#ff2d78', 'Rose', '#ff2d78'], ['#ff8a1f', 'Orange', '#ff8a1f'], ['#2fb457', 'Vert', '#2fb457'], ['#14b8a6', 'Turquoise', '#14b8a6'], ['#8a8a93', 'Graphite', '#8a8a93']];
  var AC_KEYS = ['--accent', '--accent2', '--accent-ink', '--btn-ink', '--ac-rgb', '--ac-dk', '--ac-top', '--ac-mid', '--ac-bot', '--ac-lo', '--ah1', '--ah2', '--ah3', '--k1', '--k2', '--kg'];
  var Col = App.Col = {
    rgb: function (hex) { var h = String(hex).replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); var n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; },
    hsl: function (c) {
      var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, h = 0, s = 0, d = mx - mn;
      if (d) { s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
      return [h, s * 100, l * 100];
    },
    fromHsl: function (h, s, l) {
      h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
      var a = s * Math.min(l, 1 - l), f = function (n) { var k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
      return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
    },
    hex: function (c) { return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); },
    lum: function (c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); },
    contrast: function (a, b) { var x = Col.lum(a), y = Col.lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  };
  function isDarkNow() {
    var t = S.settings.theme;
    return t === 'dark' || (t !== 'light' && !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches));
  }
  /* Calcule toutes les variables de couleur à partir de la couleur de base (rien n'est écrit dans le DOM) */
  Col.palette = function (hex, dark) {
    var hs = Col.hsl(Col.rgb(hex)), h = hs[0], s = hs[1], l = hs[2], H = Col.fromHsl, X = Col.hex, cl = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
    var aL = cl(l, dark ? 56 : 34, dark ? 68 : 48), ac = H(h, s, aL), bg = dark ? [0, 0, 0] : [242, 242, 247], need = dark ? 4.6 : 3.6;
    /* l'accent sert aussi de texte (Retour, onglet actif…) : on l'éclaircit ou l'assombrit jusqu'à un contraste lisible sur le fond */
    while (Col.contrast(ac, bg) < need && (dark ? aL < 82 : aL > 14)) { aL += dark ? 2 : -2; ac = H(h, s, aL); }
    var ac2 = H(h, s, Math.min(84, aL + 14));
    var mL = cl(l, 44, 54), mid = H(h, s, mL), top = H(h - 6, s, mL + 13), bot = H(h + 3, s, mL - 8), dk = H(h, s, 22), lo = H(h - 10, s, mL + 15);
    var white = [255, 255, 255], dark1 = [11, 11, 13], hsA = Math.min(100, s * 0.92);
    var k1 = H(h, s, cl(l, 46, 56)), k2 = H(h - 14, s, cl(l, 46, 56) + 18);
    return {
      '--accent': X(ac), '--accent2': X(ac2), '--accent-ink': Col.contrast(white, ac) >= 3 ? '#fff' : '#0b0b0d',
      '--btn-ink': Col.contrast(white, mid) >= 2.9 ? '#fff' : '#0b0b0d',
      '--ac-rgb': mid.join(','), '--ac-dk': dk.join(','), '--ac-top': X(top), '--ac-mid': X(mid), '--ac-bot': X(bot), '--ac-lo': X(lo),
      '--ah1': H(h - 32, hsA, 54).join(','), '--ah2': H(h, s, 54).join(','), '--ah3': H(h + 34, hsA, 62).join(','),
      '--k1': X(k1), '--k2': X(k2), '--kg': 'rgba(' + k1.join(',') + ',.5)'
    };
  };
  function applyAccent() {
    var el = document.documentElement, st = el.style, hex = S.settings.accent, i;
    if (!/^#[0-9a-f]{6}$/i.test(hex || '')) { for (i = 0; i < AC_KEYS.length; i++) st.removeProperty(AC_KEYS[i]); el.removeAttribute('data-ac'); return; }
    var pal = Col.palette(hex, isDarkNow());
    for (i = 0; i < AC_KEYS.length; i++) st.setProperty(AC_KEYS[i], pal[AC_KEYS[i]]);
    el.setAttribute('data-ac', '1');
  }
  App.applyAccent = applyAccent;
  function accentName() {
    var a = S.settings.accent; if (!a) return 'Bleu';
    for (var i = 0; i < ACCENTS.length; i++) if (ACCENTS[i][0] && ACCENTS[i][0].toLowerCase() === a.toLowerCase()) return ACCENTS[i][1];
    return 'Perso';
  }
  App.accentName = accentName;
  var dmq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  if (dmq && dmq.addEventListener) dmq.addEventListener('change', function () { applyAccent(); });
  function applyTheme() {
    var t = S.settings.theme;
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    applyAccent();
  }
  var lastKey = null;
  /* Largeur utile d'un graphique : le viewBox suit la carte, le texte garde donc sa vraie taille (mobile comme bureau) */
  function chartW(full) {
    var wide = window.innerWidth >= 1024, v = $('view'), vw = v ? v.clientWidth : window.innerWidth - (wide ? 232 : 0);
    var inner = Math.min(vw - (wide ? 80 : 32), 1040), col = (wide && !full) ? (inner - 16) / 2 : inner;
    return Math.max(280, Math.min(1000, Math.round(col - 34)));
  }
  function render() {
    applyTheme();
    var root = $('app'); if (!root) return;
    var oldView = $('view'), sc = oldView ? oldView.scrollTop : 0;
    var trade = !ui.splash && ui.app === 'trade' && App.Trade;
    var key = ui.splash ? 'hub' : trade ? App.Trade.key() : ui.tab + '|' + ui.sub + '|' + ui.date + '|' + (S.onboarded ? 1 : ui.onb.step);
    var html;
    if (ui.splash) html = splashHtml();
    else if (trade) html = App.Trade.html();
    else if (!S.onboarded) html = '<div id="view" class="onb">' + App.V.onb() + '</div>';
    else {
      var v = App.V[ui.tab === 'more' && ui.sub ? ui.sub : ui.tab]();
      html = '<div id="view" class="v-' + ui.tab + (ui.tab === 'more' && ui.sub ? ' sub' : '') + '">' + v + '</div>' + tabbar();
    }
    html += (ui.modal ? modalHtml() : '') + (ui.toast ? '<div class="toast">' + esc(ui.toast) + (ui.toastUndo ? '<button class="tundo" data-a="undo">Annuler</button>' : '') + '</div>' : '');
    var keepSheet = null;
    if (ui.modal && document.querySelector('.sheet')) keepSheet = document.querySelector('.sheet').scrollTop;
    root.innerHTML = html;
    var nv = $('view'), isNew = lastKey !== key;
    /* Restauration instantanée du défilement : #view est en scroll-behavior: smooth (glass.css), ce qui faisait « remonter en haut puis redescendre » à chaque rendu */
    if (nv && lastKey === key) { nv.style.scrollBehavior = 'auto'; nv.scrollTop = sc; nv.style.scrollBehavior = ''; }
    if (nv) nv.classList.toggle('scrolled', nv.scrollTop > 8);
    if (nv && isNew) nv.classList.add('enter');
    lastKey = key;
    var sh = document.querySelector('.sheet'), mk = ui.modal ? ui.modal.t : null;
    if (sh && mk && mk === lastModal) { sh.classList.add('still'); var sbg = document.querySelector('.sheet-bg'); if (sbg) sbg.classList.add('still'); }
    if (mk === 'cats' && lastModal !== 'cats') { var fb = document.querySelector('.tab.fab'); if (fb) fb.classList.add('spin'); }
    lastModal = mk;
    if (sh && keepSheet != null && ui.modalKeep) sh.scrollTop = keepSheet;
    ui.modalKeep = false;
    try { postRender(isNew); } catch (e) {}
  }
  App.render = render;
  document.addEventListener('scroll', function (e) { var t = e.target; if (t && t.id === 'view') { var on = t.scrollTop > 8; if (on !== t.classList.contains('scrolled')) t.classList.toggle('scrolled', on); } }, true);
  var scrubT = null;
  function scrubAt(svg, cx) {
    var d; try { d = JSON.parse(svg.getAttribute('data-sc') || '[]'); } catch (e) { return; }
    if (!d.length) return;
    var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, x = (cx - r.left) / Math.max(1, r.width) * vb.width, b = d[0];
    d.forEach(function (q) { if (Math.abs(q[0] - x) < Math.abs(b[0] - x)) b = q; });
    var g = svg.querySelector('.scrub'), xh = g.querySelector('.xh'), xp = g.querySelector('.xp'), rc = g.querySelector('rect'), tx = g.querySelector('text');
    xh.setAttribute('x1', b[0]); xh.setAttribute('x2', b[0]); xp.setAttribute('cx', b[0]); xp.setAttribute('cy', b[1]);
    tx.textContent = b[2]; g.style.display = '';
    var w = tx.getBBox().width + 16, x0 = Math.max(2, Math.min(vb.width - w - 2, b[0] - w / 2));
    tx.setAttribute('x', x0 + 8); tx.setAttribute('y', 17); rc.setAttribute('x', x0); rc.setAttribute('y', 2); rc.setAttribute('width', w);
    clearTimeout(scrubT);
  }
  function scrubHide(svg, delay) {
    clearTimeout(scrubT);
    scrubT = setTimeout(function () { var g = svg.querySelector('.scrub'); if (g) g.style.display = 'none'; }, delay || 0);
  }
  function scrubSvg(e) { return e.target && e.target.closest ? e.target.closest('svg.scrubbable') : null; }
  document.addEventListener('pointerdown', function (e) { var v = scrubSvg(e); if (v) scrubAt(v, e.clientX); });
  document.addEventListener('pointermove', function (e) { var v = scrubSvg(e); if (v && (e.pointerType === 'mouse' || e.buttons)) scrubAt(v, e.clientX); });
  document.addEventListener('pointerup', function (e) { var v = scrubSvg(e); if (v && e.pointerType !== 'mouse') scrubHide(v, 1400); });
  document.addEventListener('pointerout', function (e) { var v = scrubSvg(e); if (v && e.pointerType === 'mouse' && !(e.relatedTarget && v.contains(e.relatedTarget))) scrubHide(v, 0); });
  var rsT = null, lastIW = window.innerWidth;
  window.addEventListener('resize', function () {
    clearTimeout(rsT);
    rsT = setTimeout(function () {
      var w = window.innerWidth;
      if (Math.abs(w - lastIW) < 40 && (w >= 1024) === (lastIW >= 1024)) return;
      lastIW = w;
      var a = document.activeElement;
      if (ui.modal || ui.splash || (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) || (App.Trade && App.Trade.tx.sh)) return;
      render();
    }, 200);
  });

  /* ---------- Animations ---------- */
  var lastModal = null, ringPrev = null, RD = 700, barsPrev = null, entPrev = null;
  var reduce = function () { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  var MILES = [3, 7, 14, 30, 60, 100, 200, 365];
  var indPrev = null;
  function placeInd() {
    var bar = document.querySelector('.tabbar'), ind = bar && bar.querySelector('.tabind'), on = bar && bar.querySelector('.tab.on');
    if (!ind || !on) return;
    var set = function (r) { ind.style.setProperty('--ix', r.x + 'px'); ind.style.setProperty('--iy', r.y + 'px'); ind.style.setProperty('--iw', r.w + 'px'); ind.style.setProperty('--ih', r.h + 'px'); };
    var now = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    ind.style.transition = 'none'; set(indPrev && !reduce() ? indPrev : now); void ind.offsetWidth; ind.style.transition = ''; set(now);
    indPrev = now;
  }
  function postRender(isNew) {
    if (!ui.splash && ui.app === 'trade' && App.Trade) { ringPrev = null; placeInd(); App.Trade.post(isNew); return; }
    if (ui.splash || !S.onboarded) { ringPrev = null; return; }
    placeInd();
    var rd = reduce(), today = (ui.tab === 'today' || ui.tab === 'meals') && !ui.sub;
    // anneau + compteur
    var rg = document.querySelector('.ring[data-k]');
    if (rg) {
      var k = +rg.getAttribute('data-k'), tk = Math.max(1, +rg.getAttribute('data-tk')), C = 2 * Math.PI * 54;
      var nowT = performance.now(), from = 0;
      if (!isNew && ringPrev && ringPrev.date === ui.date) { var pr = Math.min(1, (nowT - ringPrev.t0) / RD); from = ringPrev.v0 + (ringPrev.k - ringPrev.v0) * (1 - Math.pow(1 - pr, 3)); }
      var v0 = from; from = Math.abs(from - k) < 0.5 ? k : from;
      var prg = rg.querySelector('.prg'), num = rg.querySelector('.c .num');
      if (!rd && from !== k && prg) {
        var to = prg.getAttribute('stroke-dasharray');
        prg.style.transition = 'none'; prg.style.strokeDasharray = (C * Math.min(1, from / tk)).toFixed(1) + ' ' + C.toFixed(1); prg.style.opacity = 1;
        void prg.getBoundingClientRect();
        prg.style.transition = 'stroke-dasharray .7s cubic-bezier(.22,1,.36,1), opacity .2s'; prg.style.strokeDasharray = to; prg.style.opacity = k > 0 ? 1 : 0;
        if (num) {
          var t0 = nowT, D = RD;
          (function step(t) {
            var p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3);
            if (num.isConnected) num.textContent = fr(Math.round(from + (k - from) * e));
            if (p < 1 && num.isConnected) requestAnimationFrame(step);
          })(t0);
        }
      }
      ringPrev = { k: k, date: ui.date, v0: v0, t0: nowT };
    }
    // barres de macros
    var bars = [].slice.call(document.querySelectorAll('.mcard .bar > i, .wcard .bar > i, .jsum .bar > i')), cur = bars.map(function (b) { return b.style.width; });
    if (!rd && !isNew && barsPrev && barsPrev.length === cur.length) {
      bars.forEach(function (b, i) {
        if (barsPrev[i] !== cur[i]) { b.style.transition = 'none'; b.style.width = barsPrev[i]; void b.offsetWidth; b.style.transition = 'width .4s cubic-bezier(.22,1,.36,1)'; b.style.width = cur[i]; }
      });
    }
    barsPrev = cur;
    // nouvelle ligne ajoutée
    if (today) {
      var L = S.log[ui.date], n = L && L.e ? L.e.length : 0;
      if (!rd && !isNew && entPrev && entPrev.date === ui.date && n > entPrev.n) {
        [].forEach.call(document.querySelectorAll('.entry[data-i]'), function (el) { if (+el.getAttribute('data-i') >= entPrev.n) el.classList.add('new'); });
      }
      entPrev = { date: ui.date, n: n };
      // paliers de série
      var si = streakInfo(), lm = 0, m = S.settings.mile || 0;
      MILES.forEach(function (x) { if (x <= si.cur) lm = x; });
      if (m > lm) { S.settings.mile = lm; save(); }
      else if (si.today && lm === si.cur && m < lm) { S.settings.mile = lm; save(); toast('Série de ' + lm + ' jours'); }
      else if (m < lm && !(si.today && lm === si.cur)) { S.settings.mile = lm; save(); }
    }
  }

  function splashRings() {
    var spec = [['sk', '--k1', '--k2', 58, 0.78], ['sp', '--p1', '--p2', 43, 0.62], ['sl', '--l1', '--l2', 28, 0.46]], h = '<svg viewBox="0 0 132 132">';
    spec.forEach(function (r) { h += gradDef(r[0], r[1], r[2]); });
    spec.forEach(function (r, i) {
      var C = 2 * Math.PI * r[3];
      h += '<circle class="trk" cx="66" cy="66" r="' + r[3] + '" fill="none" stroke-width="12" style="stroke:url(#' + r[0] + ')"/>' +
        '<circle class="prg r' + (i + 1) + '" cx="66" cy="66" r="' + r[3] + '" fill="none" stroke-width="12" stroke-linecap="round" stroke="url(#' + r[0] + ')" stroke-dasharray="' + (C * r[4]).toFixed(1) + ' ' + C.toFixed(1) + '"/>';
    });
    return h + '</svg>';
  }
  function splashHtml() {
    if (App.hubHtml) return App.hubHtml();
    return '<div class="splash"><div class="sp-top"><div class="sp-dial">' + splashRings() + '<div class="sp-icon">' + LOGO + '</div></div><h1 class="sp-name">CalTracker</h1><p class="sp-tag">Calories, macros et poids, sans connexion</p></div>' +
      '<button class="sp-go" data-a="start"><span>Commencer</span>' + ICON.chev + '</button></div>';
  }
  function tabbar() {
    var due = pendingBadge();
    var tabs = [['today', 'Accueil'], ['meals', 'Repas'], ['add', 'Ajouter'], ['weight', 'Progrès'], ['more', 'Plus']];
    return '<nav class="tabbar"><i class="tabind"></i>' + tabs.map(function (t) {
      if (t[0] === 'add') return '<button class="tab fab" data-a="fab" aria-label="Ajouter">' + ICON.add + '<span>' + t[1] + '</span></button>';
      return '<button class="tab' + (ui.tab === t[0] ? ' on' : '') + '" data-a="tab" data-t="' + t[0] + '">' + ICON[t[0]] + '<span>' + t[1] + '</span>' +
        (t[0] === 'more' && due ? '<i class="badge">' + due + '</i>' : '') + '</button>';
    }).join('') + '</nav>';
  }
  function pendingBadge() { return (E.checkinDue(S, E.today()) && !S.settings.auto) ? 1 : 0; }

  /* ---------- Modales ---------- */
  function modalHtml() {
    var m = ui.modal, body = App.M[m.t] ? App.M[m.t](m) : '';
    return '<div class="sheet-bg" data-a="bgclose"><div class="sheet"><div class="grab"></div>' + body + '</div></div>';
  }
  var openModal = App.openModal = function (m) { ui.modal = m; render(); };
  var closeModal = App.closeModal = function () { ui.modal = null; render(); };

  /* ---------- Entrées du journal ---------- */
  function entryFromFood(food, g, slot) {
    var m = P.macrosOf(food, g), o = { id: food.id, n: food.n, g: Math.round(g), k: Math.round(m.k), p: r1(m.p), c: r1(m.c), f: r1(m.f), s: slot };
    if (food.mi) o.m = food.mi.map(function (v) { return Math.round((v || 0) * g / 100 * 10) / 10; });
    return o;
  }

  /* ---------- Micronutriments ---------- */
  var MLAB = App.MLAB = [['fi', 'Fibres', 'g'], ['na', 'Sodium', 'mg'], ['ca', 'Calcium', 'mg'], ['fe', 'Fer', 'mg'], ['mg', 'Magnésium', 'mg'], ['k', 'Potassium', 'mg'], ['zn', 'Zinc', 'mg'], ['vc', 'Vitamine C', 'mg'], ['vd', 'Vitamine D', 'µg'], ['b12', 'Vitamine B12', 'µg'], ['va', 'Vitamine A', 'µg']];
  var microTargets = App.microTargets = function () {
    var m = S.profile.sex !== 'f';
    return [30, 2300, 1000, m ? 11 : 16, m ? 380 : 300, 3500, m ? 12 : 10, m ? 110 : 95, 15, 4, m ? 750 : 650];
  };
  function entryMicro(e) {
    if (e.m) return e.m;
    var f = e.id && P.foodById(S, e.id);
    return f && f.mi && e.g ? f.mi.map(function (v) { return v * e.g / 100; }) : null;
  }
  /* Totaux micronutriments d'un jour : n = aliments avec données, miss = aliments sans données */
  var microDay = App.microDay = function (d) {
    var L = logOf(d) || { e: [] }, t = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], n = 0, miss = 0;
    L.e.forEach(function (e) {
      var m = entryMicro(e);
      if (m) { n++; for (var i = 0; i < 11; i++) t[i] += m[i] || 0; } else miss++;
    });
    return { t: t, n: n, miss: miss };
  };
  function mFmt(v, i) { return fr(v, i === 7 || i === 8 || i === 9 || i === 3 || i === 6 || i === 0 ? (v < 10 ? 1 : 0) : 0); }
  function mBar(i, v, tg) {
    var lab = MLAB[i], pct = Math.min(100, tg ? v / tg * 100 : 0), over = i === 1 && v > tg;
    return '<div class="macro"><div class="h"><span>' + lab[1] + '</span><span class="num">' + mFmt(v, i) + ' / ' + (i === 1 ? '≤ ' : '') + fr(tg) + ' ' + lab[2] + '</span></div><div class="bar"><i style="width:' + pct.toFixed(0) + '%;background:' + (over ? 'var(--warn)' : 'var(--accent)') + '"></i></div></div>';
  }
  App.M.micro = function (m) {
    var md = microDay(m.date), tg = microTargets(), h = '<h2>Micronutriments — ' + esc(dlabel(m.date)) + '</h2>';
    if (!md.n) return h + '<p class="muted small">Rien de noté pour ce jour.</p>';
    for (var i = 0; i < 11; i++) h += mBar(i, md.t[i], tg[i]);
    h += '<p class="small mt">Sel ≈ <b>' + fr(md.t[1] * 2.5 / 1000, 1) + ' g</b> (sodium × 2,5 ; repère : moins de 6 g par jour).</p>';
    h += '<p class="tiny muted">Repères indicatifs pour adulte (ANSES/EFSA) selon votre sexe ; le sodium est une limite, pas un objectif. ' + (md.miss ? md.miss + ' ligne(s) du journal sans données micronutriments (saisie rapide, resto, produit sans fiche détaillée) : le total est un minimum. ' : '') + 'Les valeurs de la base sont des moyennes par aliment : lisez-les comme des ordres de grandeur, sur plusieurs jours plutôt qu’un jour isolé.</p>';
    return h + '<button class="btn block mt" data-a="closeModal">Fermer</button>';
  };
  App.A.openMicro = function () { openModal({ t: 'micro', date: ui.date }); };
  App.A.saveSteps = function () {
    var v = Math.round(parseNum($('tst').value));
    if (!(v >= 0 && v <= 100000)) { toast('Nombre de pas invalide'); return; }
    if (v === 0) delete S.steps[ui.date]; else S.steps[ui.date] = v;
    commit(); toast('Pas enregistrés');
  };

  App.entryFromFood = entryFromFood;
  function pushRecent(id) {
    S.recents = [id].concat(S.recents.filter(function (x) { return x !== id; })).slice(0, 14);
  }
  /* ---------- Illustrations des catégories ---------- */
  var ILL = { b: I_('croissant'), m: I_('salad'), d: I_('utensils'), s: I_('apple'), w: I_('droplet') };
  App.ILL = ILL;
  var JSL = ['b', 'm', 'd', 's'];
  var SLS = { b: 'Petit-déj.', m: 'Déjeuner', d: 'Dîner', s: 'Collation' };
  var grpOf = function (e) { return JSL.indexOf(e.s) >= 0 ? e.s : (e.s === 's2' ? 's' : '_o'); };
  function guessSlot() { var hr = new Date().getHours(); return hr < 10 ? 'b' : (hr < 15 ? 'm' : (hr < 18 ? 's' : 'd')); }

  /* ---------- Hydratation (indépendante des calories) ---------- */
  var WQ = [150, 250, 330, 500, 750];
  function waterList(d, create) { if (!S.water) S.water = {}; if (!S.water[d] && create) S.water[d] = []; return S.water[d] || []; }
  var waterTotal = App.waterTotal = function (d) { return waterList(d).reduce(function (a, x) { return a + (x.ml || 0); }, 0); };
  function waterGoal() { var g = +S.settings.waterGoal; return g >= 500 && g <= 10000 ? g : 2000; }
  App.waterGoal = waterGoal;
  function fL(ml) { return fr(ml / 1000, 1); }
  function addWater(ml, d) {
    ml = Math.round(ml);
    if (!(ml >= 1 && ml <= 5000)) { toast('Quantité invalide (1 à 5 000 ml)'); return false; }
    var n = new Date(), t = ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2);
    waterList(d, true).push({ ml: ml, t: t });
    return true;
  }
  function waterCard(d) {
    var tot = waterTotal(d), g = waterGoal(), pct = Math.min(100, tot / g * 100);
    return '<div class="card wcard" data-a="openWater"><div class="grow"><div class="wl">Hydratation</div><div class="wv num"><b>' + fL(tot) + '</b> / ' + fL(g) + ' L' + (tot >= g ? '<span class="wok">' + ICON.check + '</span>' : '') + '</div><div class="bar wbar"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>' +
      '<button class="wplus" data-a="wQuick" aria-label="Ajouter 250 ml d’eau">+ 250 ml</button></div>';
  }
  function dateBar(d) {
    var t0 = E.today();
    return '<div class="datebar"><button class="iconbtn" data-a="prevDay" aria-label="Jour précédent">' + ICON.left + '</button>' +
      '<div class="t" data-a="pickDay">' + esc(dlabel(d, true)) + (d === t0 ? '<div class="small muted" style="text-transform:none;font-weight:500">Aujourd’hui</div>' : '<div class="small muted" style="text-transform:none;font-weight:500"><a href="#" data-a="toToday">Revenir à aujourd’hui</a></div>') + '</div>' +
      '<button class="iconbtn" data-a="nextDay" aria-label="Jour suivant">' + ICON.right + '</button></div>';
  }

  /* ---------- Vue : Aujourd'hui ---------- */
  function gradDef(id, a, b) {
    return '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(' + a + ')"/><stop offset="1" style="stop-color:var(' + b + ')"/></linearGradient></defs>';
  }
  function ringTicks() {
    var t = '<g class="ticks">', i, a, c, sn, major;
    for (i = 0; i < 40; i++) {
      a = i * Math.PI / 20; c = Math.cos(a); sn = Math.sin(a); major = i % 10 === 0;
      t += '<line' + (major ? ' class="mj"' : '') + ' x1="' + (66 + c * 61).toFixed(2) + '" y1="' + (66 + sn * 61).toFixed(2) + '" x2="' + (66 + c * (major ? 65 : 63.6)).toFixed(2) + '" y2="' + (66 + sn * (major ? 65 : 63.6)).toFixed(2) + '"/>';
    }
    return t + '</g>';
  }
  function ring(k, tk) {
    var R = 54, C = 2 * Math.PI * R, pct = Math.min(1, k / Math.max(1, tk)), over = k > tk * 1.05;
    return '<div class="ring' + (over ? ' over' : '') + '" data-k="' + Math.round(k) + '" data-tk="' + Math.round(tk) + '"><svg viewBox="0 0 132 132">' + gradDef('rg-k', '--k1', '--k2') +
      '<circle class="trk" cx="66" cy="66" r="' + R + '" fill="none" stroke-width="14"/>' +
      '<circle class="prg" cx="66" cy="66" r="' + R + '" fill="none" stroke-width="14" stroke-linecap="round" style="opacity:' + (k > 0 ? 1 : 0) + '" stroke-dasharray="' + (C * pct).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg>' +
      '<div class="c"><b class="num">' + fr(k) + '</b><span>kcal consommées</span></div></div>';
  }
  /* Série : jours consécutifs avec au moins un aliment noté. Aujourd'hui vide ne casse pas la série ; un jour « ignoré » la prolonge sans la compter. */
  function dayState(d) {
    var L = S.log[d];
    if (L && (L.e || []).length) return 1;
    if (L && L.skip) return 0;
    return null;
  }
  function streakInfo() {
    var t0 = E.today(), d = t0, cur = 0, started = false, i;
    if (dayState(d) === null) d = E.add(d, -1);
    for (i = 0; i < 3650; i++) {
      var st = dayState(d);
      if (st === null) break;
      cur += st; d = E.add(d, -1);
    }
    var keys = Object.keys(S.log).filter(function (k) { return dayState(k) === 1; }).sort(), best = 0, run = 0, prev = null, total = keys.length;
    keys.forEach(function (k) {
      if (prev && E.num(k) - E.num(prev) === 1) run++;
      else { // les jours « ignorés » entre deux jours notés prolongent la série
        var gapOk = prev && E.num(k) - E.num(prev) > 1;
        if (gapOk) for (var j = 1; j < E.num(k) - E.num(prev); j++) if (dayState(E.add(prev, j)) !== 0) { gapOk = false; break; }
        run = gapOk ? run + 1 : 1;
      }
      best = Math.max(best, run); prev = k;
    });
    return { cur: cur, best: Math.max(best, cur), total: total, today: dayState(t0) === 1 };
  }
  App.M.streak = function () {
    var t0 = E.today(), si = streakInfo(), h = '<h2>Ma série</h2>', mon = E.add(E.mondayOf(t0), -28), cells = '', i;
    h += '<div class="stk-hero"><div class="stk-fl' + (si.cur ? ' on' : '') + '">' + ICON.flame + '</div><div class="stk-n num">' + si.cur + '</div><div class="stk-l">' + (si.cur > 1 ? 'jours d’affilée' : (si.cur === 1 ? 'jour d’affilée' : 'Pas de série en cours')) + '</div></div>';
    var ms = [3, 7, 14, 30, 60, 100, 200, 365].filter(function (x) { return x > si.cur; })[0];
    h += '<p class="small muted center">' + (si.cur === 0 ? 'Notez un aliment aujourd’hui pour lancer votre série.' : (!si.today ? 'Notez un repas aujourd’hui pour garder votre série.' : 'Bravo, aujourd’hui est validé.') + (ms ? ' Prochain palier : ' + ms + ' jours (encore ' + (ms - si.cur) + ').' : '')) + '</p>';
    h += '<div class="stk-stats"><div class="stat"><b class="num">' + si.cur + '</b><span>Série actuelle</span></div><div class="stat"><b class="num">' + si.best + '</b><span>Record</span></div><div class="stat"><b class="num">' + si.total + '</b><span>Jours notés</span></div></div>';
    h += '<div class="stk-cal"><div class="stk-wd">' + ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><div class="stk-grid">';
    for (i = 0; i < 35; i++) {
      var d = E.add(mon, i), st = dayState(d), cls = (d > t0 ? ' fut' : '') + (st === 1 ? ' on' : (st === 0 ? ' skip' : '')) + (d === t0 ? ' now' : '');
      cells += '<i class="stk-d' + cls + '" title="' + esc(dlabel(d)) + '">' + E.parse(d).getDate() + '</i>';
    }
    h += cells + '</div></div><p class="tiny muted center">5 dernières semaines · un jour compte dès qu’un aliment est noté. Un jour marqué « ne pas compter » ne casse pas la série.</p>';
    return h + '<button class="btn block mt" data-a="closeModal">Fermer</button>';
  };
  App.A.openStreak = function () { openModal({ t: 'streak' }); };

  /* Copier un repas d'un autre jour */
  function pastMeals(date, slot, all) {
    var out = [], i, ids = JSL;
    for (i = 1; i <= 21; i++) {
      var d = E.add(date, -i), L = S.log[d]; if (!L || !(L.e || []).length) continue;
      ids.concat(['_o']).forEach(function (sid) {
        var es = L.e.filter(function (e) { return grpOf(e) === sid; });
        if (!es.length || (!all && sid !== slot)) return;
        out.push({ d: d, sid: sid, es: es, k: es.reduce(function (a, e) { return a + e.k; }, 0) });
      });
    }
    return out;
  }
  App.M.copymeal = function (m) {
    var list = pastMeals(m.date, m.slot, m.all), h = '<h2>Copier un repas</h2><p class="small muted center" style="margin-top:-6px">Vers : <b>' + esc(SL[m.slot]) + '</b>, ' + esc(dlabel(m.date)) + '</p>';
    h += '<div class="seg mb"><button class="' + (!m.all ? 'on' : '') + '" data-a="copyAll" data-v="0">Même repas</button><button class="' + (m.all ? 'on' : '') + '" data-a="copyAll" data-v="1">Tous les repas</button></div>';
    if (!list.length) return h + '<div class="card center muted small">Aucun repas trouvé sur les 3 dernières semaines.</div>';
    h += list.slice(0, 40).map(function (x, i) {
      var yd = E.add(m.date, -1) === x.d, nm = x.es.map(function (e) { return e.n.replace(/ \(.*\)/, ''); });
      return '<button class="list-btn cpy" data-a="copyMeal" data-i="' + i + '"><div class="grow"><b>' + (yd ? 'Hier' : esc(dlabel(x.d))) + ' · ' + (x.sid === '_o' ? 'Autres' : esc(SL[x.sid])) + '</b><div class="tiny muted">' + esc(nm.slice(0, 4).join(', ')) + (nm.length > 4 ? '…' : '') + '</div></div><span class="num small">' + fr(x.k) + ' kcal</span><span class="go">' + ICON.add + '</span></button>';
    }).join('');
    return h;
  };
  App.A.openCopyMeal = function (el) { openModal({ t: 'copymeal', slot: el.dataset.slot, date: ui.date, all: false }); };
  App.A.copyAll = function (el) { ui.modal.all = el.dataset.v === '1'; ui.modalKeep = true; render(); };
  App.A.copyMeal = function (el) {
    var m = ui.modal, x = pastMeals(m.date, m.slot, m.all)[+el.dataset.i]; if (!x) return;
    var L = logOf(m.date, true);
    x.es.forEach(function (e) { var c = JSON.parse(JSON.stringify(e)); c.s = m.slot; L.e.push(c); });
    ui.modal = null; commit(); toast('Repas copié : ' + x.es.length + ' aliment(s)');
  };

  function helloHtml() {
    var nm = (S.profile.name || '').trim(), isT = ui.date === E.today();
    return '<div class="hello"><div><h1 class="ttl">' + (isT ? 'Aujourd’hui' : esc(dlabel(ui.date))) + '</h1>' + (nm ? '<span class="small muted">' + esc(nm) + '</span>' : '') + (App.Trade ? '<button class="cal-swp" data-a="calSwitch" aria-label="Passer au journal de trading">' + I_('arrow-left-right') + 'Journal de trading</button>' : '') + '</div>' +
      '<div class="row gap-s"><button class="streak' + (streakInfo().cur ? ' on' : '') + '" data-a="openStreak" aria-label="Ma série de jours">' + ICON.flame + '<b class="num">' + streakInfo().cur + '</b></button><button class="iconbtn" data-a="pickDay" aria-label="Choisir une date">' + ICON.cal + '</button>' + (App.Soc && App.Soc.enabled ? '<button class="iconbtn friendsbtn" data-a="openFriends" aria-label="Amis et photos">' + ICON.people + (App.Soc.badge() ? '<i class="bdg">' + (App.Soc.badge() > 9 ? '9+' : App.Soc.badge()) + '</i>' : '') + '</button>' : '<button class="iconbtn" data-a="goalert" data-go="profile" aria-label="Réglages">' + ICON.gear + '</button>') + '</div></div>';
  }
  /* Cumul des calories repas après repas (données réelles du journal) */
  function dayChart(L, tg) {
    var ids = slotIds(), cum = 0, pts = [];
    ids.forEach(function (sid) {
      var k = (L.e || []).filter(function (e) { return e.s === sid; }).reduce(function (a, e) { return a + e.k; }, 0);
      cum += k; pts.push({ l: SL[sid], v: cum, k: k });
    });
    var oth = (L.e || []).filter(function (e) { return ids.indexOf(e.s) < 0; }).reduce(function (a, e) { return a + e.k; }, 0);
    if (oth) { cum += oth; pts.push({ l: 'Autres', v: cum, k: oth }); }
    var W = chartW(), H = 150, pl = 6, pr = 6, pt = 14, pb = 26, mx = Math.max(cum, tg.kcal) * 1.05 || 1, n = pts.length;
    var X = function (i) { return pl + (n > 1 ? i / (n - 1) : 0.5) * (W - pl - pr); }, Y = function (v) { return pt + (1 - v / mx) * (H - pt - pb); };
    var all = [{ l: '', v: 0 }].concat(pts), m = all.length;
    var XX = function (i) { return pl + i / (m - 1) * (W - pl - pr); };
    var line = all.map(function (p, i) { return XX(i).toFixed(1) + ',' + Y(p.v).toFixed(1); }).join(' L');
    var sv = '<svg class="chart dchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calories cumulées au cours de la journée">';
    sv += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(tg.kcal).toFixed(1) + '" y2="' + Y(tg.kcal).toFixed(1) + '" class="goal"/>';
    all.forEach(function (p, i) { sv += '<line x1="' + XX(i).toFixed(1) + '" x2="' + XX(i).toFixed(1) + '" y1="' + pt + '" y2="' + (H - pb) + '"/>'; });
    sv += '<path class="tline" d="M' + line + '"/>';
    all.forEach(function (p, i) { sv += '<circle class="endpt" cx="' + XX(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="3.5"/>'; if (i) sv += '<text x="' + XX(i).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (i === m - 1 ? 'end' : 'middle') + '">' + esc(p.l.length > 9 ? p.l.slice(0, 8) + '.' : p.l) + '</text>'; });
    sv += '<text x="' + pl + '" y="' + (H - 8) + '">Début</text></svg>';
    return sv;
  }
  function macroCard(label, color, v, t) {
    var pct = Math.min(100, t ? v / t * 100 : 0), key = label.charAt(0).toLowerCase(), C = 2 * Math.PI * 17;
    var mini = '<svg class="mr" viewBox="0 0 44 44" aria-hidden="true">' + gradDef('mg-' + key, '--mc', '--mc2') + '<circle class="mt" cx="22" cy="22" r="17" fill="none" stroke-width="6"/><circle class="mp" cx="22" cy="22" r="17" fill="none" stroke-width="6" stroke-linecap="round" stroke="url(#mg-' + key + ')" stroke-dasharray="' + (C * pct / 100).toFixed(1) + ' ' + C.toFixed(1) + '"' + (pct > 0 ? '' : ' style="opacity:0"') + '/></svg>';
    return '<div class="mcard m-' + key + '" style="--mc:' + color + '">' + mini + '<div class="ml"><i class="dot"></i>' + label + '</div><div class="mv num"><b>' + fr(v) + '</b><span> / ' + fr(t) + ' g</span></div><div class="bar"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>';
  }
  function macroBar(label, color, v, t) {
    var pct = Math.min(100, t ? v / t * 100 : 0);
    return '<div class="macro"><div class="h"><span><i class="dot" style="background:' + color + '"></i>' + label + '</span><span class="num">' + fr(v) + ' / ' + fr(t) + ' g</span></div>' +
      '<div class="bar"><i style="width:' + pct.toFixed(0) + '%;background:' + color + '"></i></div></div>';
  }

  /* Un seul bandeau à la fois, le plus utile d'abord : bilan, alerte, mesures, eau. Fermer le bandeau fait apparaître le suivant. */
  function oneBanner(d, t0) {
    if (!S.onboarded) return '';
    /* Une seule bannière par jour : montrée à la première ouverture, puis plus (tant qu'on reste dans cette ouverture elle ne bouge pas) */
    var gate = function (id) {
      var bd = S.settings.bnDay, sess = ui.bnSess || (ui.bnSess = {});
      if (!bd || bd.d !== t0) bd = S.settings.bnDay = { d: t0, id: null };
      if (!bd.id) { bd.id = id; sess[id] = 1; save(); return true; }
      return bd.id === id && !!sess[id];
    };
    var wp = d === t0 && App.Wrapped && App.Wrapped.pending(t0);
    if (wp) return !gate('wrap') ? '' : '<div class="banner wrp"><div class="grow"><b>Votre Wrapped est prêt</b><div class="small muted">' + wp.label.charAt(0).toUpperCase() + wp.label.slice(1) + ' en chiffres</div></div><button class="btn small primary" data-a="wrapOpen" data-m="' + wp.ym + '">Voir</button><button class="iconbtn x" style="min-width:28px;min-height:28px" data-a="wrapSkip" data-m="' + wp.ym + '" aria-label="Fermer">' + ICON.x + '</button></div>';
    var mk = function (txt, btn, id, warn) {
      return '<div class="banner' + (warn ? ' warn' : '') + '"><div class="grow">' + txt + '</div>' + btn +
        (id ? '<button class="iconbtn x" style="min-width:28px;min-height:28px" data-a="dismiss" data-id="' + id + '" aria-label="Fermer">' + ICON.x + '</button>' : '') + '</div>';
    };
    if (E.checkinDue(S, t0) && !S.settings.auto) return !gate('checkin') ? '' : mk('Le bilan hebdomadaire est prêt : vos objectifs peuvent être ajustés.', '<button class="btn small" data-a="goalert" data-go="checkin">Ouvrir</button>', null, false);
    var list = E.alerts(S, t0).filter(function (a) { return !ui.dismissed[a.id]; });
    list.sort(function (a, b) { return (b.lvl === 'warn' ? 1 : 0) - (a.lvl === 'warn' ? 1 : 0); });
    if (list.length) {
      var a = list[0];
      if (!gate(a.id)) return '';
      return mk(esc(a.text), a.go ? '<button class="btn small" data-a="goalert" data-go="' + a.go + '">Voir</button>' : '', a.id, a.lvl === 'warn');
    }
    if (d !== t0) return '';
    if (S.settings.remind !== false) {
      var lm = Object.keys(S.body).sort().pop(), ds = lm ? Math.round((E.num(t0) - E.num(lm))) : 999, ev = S.settings.bodyEvery || 14;
      if (ds >= ev && !ui.dismissed.body) return !gate('body') ? '' : mk(lm ? 'Dernières mesures il y a ' + ds + ' jours' : 'Pensez à prendre vos premières mesures', '<button class="btn small" data-a="goalert" data-go="body">Ouvrir</button>', 'body', false);
    }
    if (new Date().getHours() >= 15 && waterTotal(d) < waterGoal() * 0.5 && !ui.dismissed.water) return !gate('water') ? '' : mk('Eau : ' + fL(waterTotal(d)) + ' / ' + fL(waterGoal()) + ' L, pensez à boire', '<button class="btn small" data-a="wQuick">+ 250 ml</button>', 'water', false);
    return '';
  }

  App.V.today = function () {
    var d = ui.date, t0 = E.today(), tg = E.dayTarget(S, d), tot = E.dayTotals(S, d), L = logOf(d) || { e: [] };
    var h = helloHtml() + dateBar(d);
    h += oneBanner(d, t0);
    // type de jour
    var tags = '<span class="tag' + (tg.type === 'refeed' ? ' warn' : '') + '">' + TYPES[tg.type] + '</span>';
    if (L.resto) tags += ' <span class="tag gray">Restaurant</span>';
    if (L.restoPlan) tags += ' <span class="tag gray">Resto prévu</span>';
    if (L.skip) tags += ' <span class="tag gray">Non compté</span>';
    if (tg.comp) tags += ' <span class="tag warn">−' + tg.comp + ' kcal (resto)</span>';
    h += '<div class="row between mb"><div class="row wrap gap-s">' + tags + '</div><button class="btn small" data-a="openDay">Type de jour</button></div>';
    // poids du jour
    if (!S.weights[d] && d <= t0) {
      h += '<div class="card wtd"><div class="row"><b class="grow">Poids du jour</b><input id="tw" type="text" inputmode="decimal" placeholder="80,4" aria-label="Poids du jour en kilogrammes"><span class="muted">kg</span><button class="btn primary" data-a="saveTodayWeight">OK</button></div></div>';
    }
    // anneau + macros
    var rem = tg.kcal - tot.k;
    h += '<div class="ringcard">' + ring(tot.k, tg.kcal) +
      '<div class="remainpill' + (rem < 0 ? ' over' : '') + '"><b class="num">' + fr(Math.abs(rem)) + '</b><span>kcal ' + (rem < 0 ? 'en trop' : 'restantes') + '</span></div>' +
      '<div class="tiny muted mt-s">Objectif ' + fr(tg.kcal) + ' kcal · Reste : ' + fr(Math.max(0, tg.p - tot.p)) + ' g P · ' + fr(Math.max(0, tg.c - tot.c)) + ' g G · ' + fr(Math.max(0, tg.f - tot.f)) + ' g L</div></div>' +
      '<div class="mcards">' + macroCard('Protéines', 'var(--pc)', tot.p, tg.p) + macroCard('Glucides', 'var(--cc)', tot.c, tg.c) + macroCard('Lipides', 'var(--fc)', tot.f, tg.f) + '</div>' +
      waterCard(d);
    var det = '';
    if ((L.e || []).length) det += '<div class="card chartcard"><div class="row between"><b>Calories du jour</b><span class="tiny muted">cumul repas après repas</span></div>' + dayChart(L, tg) + '</div>';
    // micronutriments + pas
    var md = microDay(d), mtg = microTargets();
    if (md.n) det += '<div class="card"><div class="row between mb"><b>Fibres et sodium</b><button class="btn small soft" data-a="openMicro">Tous les micronutriments</button></div>' + mBar(0, md.t[0], mtg[0]) + mBar(1, md.t[1], mtg[1]) + '</div>';
    var stp = S.steps[d] || 0, sg = S.profile.stepGoal || 8000;
    var tser = E.trendSeries(S.weights), cw = tser.length ? tser[tser.length - 1].t : null, wl0 = null;
    Object.keys(S.body).sort().forEach(function (x) { if (S.body[x].waist) wl0 = S.body[x].waist; });
    det += '<div class="card stats"><div class="tiles">' +
      '<div class="st"><b class="num">' + (stp ? fr(stp) : '—') + '</b><span>Pas</span></div>' +
      '<button class="st" data-a="tab" data-t="weight"><b class="num">' + (cw ? fr(cw, 1) + '<small> kg</small>' : '—') + '</b><span>Poids</span></button>' +
      '<button class="st" data-a="goalert" data-go="body"><b class="num">' + (wl0 ? fr(wl0, 1) + '<small> cm</small>' : '—') + '</b><span>Taille</span></button></div>' +
      (stp ? '<div class="bar mt-s"><i style="width:' + Math.min(100, stp / sg * 100).toFixed(0) + '%;background:var(--accent)"></i></div><div class="tiny muted num mt-s">' + fr(stp) + ' / ' + fr(sg) + ' pas</div>' : '<div class="tiny muted mt-s">Objectif : ' + fr(sg) + ' pas</div>') +
      '<div class="row mt-s"><input id="tst" type="text" inputmode="numeric" placeholder="Pas du jour, ex. 7 500" value="' + (stp || '') + '" class="grow"><button class="btn" data-a="saveSteps">Enregistrer</button></div></div>';
    var more = !!S.settings.homeMore, sum = [stp ? fr(stp) + ' pas' : '', cw ? fr(cw, 1) + ' kg' : ''].filter(Boolean).join(' · ');
    h += '<button class="dmore' + (more ? ' on' : '') + '" data-a="toggleDetails" aria-expanded="' + (more ? 'true' : 'false') + '"><span class="dl">Détails du jour</span><span class="ds num">' + sum + '</span><span class="go dc">' + ICON.chev + '</span></button>' + (more ? '<div class="dbody">' + det + '</div>' : '');
    return h;
  };
  App.A.toggleDetails = function () { S.settings.homeMore = !S.settings.homeMore; commit(); };

  /* ---------- Vue : Repas (journal alimentaire) ---------- */
  function journalResults(q) {
    if (!norm(q || '').trim()) return '';
    var list = searchFoods(q).slice(0, 30);
    if (!list.length) return '<p class="muted small center" style="padding:12px 0">Aucun résultat. Essayez un autre mot ou utilisez le bouton + (scan, saisie rapide).</p><button class="btn block" data-a="createFromSearch" data-q="' + esc(q.trim().slice(0, 60)) + '">Créer « ' + esc(q.trim().slice(0, 40)) + ' »</button>';
    return '<div class="jresults">' + list.map(function (f) {
      return '<div class="foodpick" data-a="jPick" data-id="' + f.id + '"><div class="grow">' + esc(f.n) + '<div class="tiny muted num">' + foodMeta(f) + '</div></div><span class="plus">' + ICON.add + '</span></div>';
    }).join('') + '</div>';
  }
  App.V.meals = function () {
    var d = ui.date, tg = E.dayTarget(S, d), tot = E.dayTotals(S, d), L = logOf(d) || { e: [] };
    var h = '<div class="pagehd"><h1>Repas</h1><button class="iconbtn" data-a="pickDay" aria-label="Choisir une date">' + ICON.cal + '</button></div>' + dateBar(d);
    h += '<div class="searchbox"><i>' + ICON.search + '</i><input id="jq" type="search" placeholder="Rechercher un aliment" data-i="jq" autocomplete="off" value="' + esc(ui.jq || '') + '"></div><div id="jres">' + journalResults(ui.jq || '') + '</div>';
    var pct = Math.min(100, tg.kcal ? tot.k / tg.kcal * 100 : 0);
    h += '<div class="card jsum"><div class="row between"><div><span class="small muted">Total du jour</span><div class="num"><b class="jk">' + fr(tot.k) + '</b> <span class="muted">/ ' + fr(tg.kcal) + ' kcal</span></div></div><div class="tiny muted num right">P ' + fr(tot.p) + ' g · G ' + fr(tot.c) + ' g<br>L ' + fr(tot.f) + ' g</div></div><div class="bar mt-s"><i style="width:' + pct.toFixed(0) + '%"></i></div></div>';
    var groups = JSL.slice();
    if ((L.e || []).some(function (e) { return grpOf(e) === '_o'; })) groups.push('_o');
    groups.forEach(function (sid) {
      var es = (L.e || []).map(function (e, i) { return { e: e, i: i }; }).filter(function (x) { return grpOf(x.e) === sid; });
      var sk = es.reduce(function (a, x) { return a + x.e.k; }, 0);
      h += '<div class="card meal" data-sl="' + sid + '"><div class="hd"><span class="gi">' + (ILL[sid] || ICON.meals) + '</span><div class="grow gt"><b>' + (sid === '_o' ? 'Autres' : SL[sid]) + '</b><div class="muted small num">' + (sk ? fr(sk) + ' kcal' : 'Aucun aliment') + '</div></div>' +
        (sid !== '_o' ? '<button class="iconbtn cpybtn" data-a="openCopyMeal" data-slot="' + sid + '" aria-label="Copier un repas d’un autre jour">' + ICON.copy + '</button><button class="btn small soft" data-a="openAdd" data-slot="' + sid + '">+ Ajouter</button>' : '') + '</div>';
      es.forEach(function (x) {
        var e = x.e;
        h += '<div class="entry" data-a="editEntry" data-i="' + x.i + '"><div class="n"><div>' + esc(e.n) + '</div><div class="tiny muted num">' + (e.g ? (e.u ? esc(window.Portions.label(e.u.c, e.u)) + ' · ' : '') + fr(e.g) + ' g · ' : '') + 'P ' + fr(e.p) + ' · G ' + fr(e.c) + ' · L ' + fr(e.f) + '</div></div><div class="num small"><b>' + fr(e.k) + '</b> kcal</div></div>';
      });
      if (!es.length) h += '<div class="small muted">Rien pour l’instant.</div>';
      if (es.length && sid !== '_o') h += '<div class="row mt-s"><button class="btn small soft" data-a="saveMealFromSlot" data-slot="' + sid + '">' + ICON.bookmark + 'Enregistrer comme repas</button></div>';
      h += '</div>';
    });
    h += '<div class="grid2"><button class="btn" data-a="openResto">Repas au restaurant</button><button class="btn" data-a="copyYesterday">Copier la veille</button></div>';
    return h;
  };

  /* ---------- Vue : Poids ---------- */
  function chartSvg(range) {
    var ser = E.trendSeries(S.weights);
    if (ser.length < 2) return '<p class="muted small center" style="padding:30px 0">Ajoutez au moins deux pesées pour voir la courbe de tendance.</p>';
    var t0 = E.today(), from = range ? E.add(t0, -range) : '0000-00-00';
    var pts = ser.filter(function (p) { return p.d >= from; });
    if (pts.length < 2) pts = ser.slice(-2);
    var W = chartW(true), H = W > 600 ? 240 : 200, pl = 36, pr = 8, pt = 10, pb = 24;
    var x0 = E.num(pts[0].d), x1 = Math.max(E.num(pts[pts.length - 1].d), x0 + 1);
    var vals = []; pts.forEach(function (p) { vals.push(p.w, p.t); });
    var gw = S.profile.goalWeight; if (gw && gw > 0) vals.push(gw);
    var lo = Math.min.apply(null, vals) - 0.5, hi = Math.max.apply(null, vals) + 0.5;
    var X = function (d) { return pl + (E.num(d) - x0) / (x1 - x0) * (W - pl - pr); };
    var Y = function (v) { return pt + (hi - v) / (hi - lo) * (H - pt - pb); };
    var s = '<svg class="chart scrubbable" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Courbe de poids et tendance"><defs><linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.4"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>';
    for (var i = 0; i <= 4; i++) {
      var v = lo + (hi - lo) * i / 4, y = Y(v);
      s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" /><text x="' + (pl - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end">' + fr(v, 1) + '</text>';
    }
    if (gw) s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(gw).toFixed(1) + '" y2="' + Y(gw).toFixed(1) + '" class="goal"/>';
    var area = pts.map(function (p, i) { return (i ? 'L' : 'M') + X(p.d).toFixed(1) + ' ' + Y(p.t).toFixed(1); }).join('');
    s += '<path class="tarea" d="' + area + 'L' + X(pts[pts.length - 1].d).toFixed(1) + ' ' + (H - pb) + 'L' + X(pts[0].d).toFixed(1) + ' ' + (H - pb) + 'Z"/>';
    if (gw) s += '<text class="gl" x="' + (W - pr) + '" y="' + (Y(gw) - 5).toFixed(1) + '" text-anchor="end">Objectif ' + fr(gw, 1) + ' kg</text>';
    pts.forEach(function (p) { s += '<circle cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.w).toFixed(1) + '" r="2.5" class="rawpt"/>'; });
    var sc = pts.map(function (p) { return [+X(p.d).toFixed(1), +Y(p.t).toFixed(1), dlabel(p.d).replace('.', '') + ' · ' + fr(p.w, 1) + ' kg']; });
    s += '<g class="scrub" style="display:none"><line class="xh" y1="' + pt + '" y2="' + (H - pb) + '"/><circle class="xp" r="5"/><rect rx="6" height="22"/><text class="tipt"/></g>';
    s += '<polyline class="tline" points="' + pts.map(function (p) { return X(p.d).toFixed(1) + ',' + Y(p.t).toFixed(1); }).join(' ') + '"/>';
    var lastP = pts[pts.length - 1];
    s += '<circle class="endpt" cx="' + X(lastP.d).toFixed(1) + '" cy="' + Y(lastP.t).toFixed(1) + '" r="4.5"/>';
    var mid = pts[Math.floor(pts.length / 2)];
    s = s.replace('class="chart scrubbable"', 'class="chart scrubbable" data-sc=\'' + JSON.stringify(sc).replace(/'/g, '&#39;') + '\'');
    s += '<text x="' + pl + '" y="' + (H - 6) + '">' + dlabel(pts[0].d).replace('.', '') + '</text><text x="' + X(mid.d).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + dlabel(mid.d).replace('.', '') + '</text><text x="' + (W - pr) + '" y="' + (H - 6) + '" text-anchor="end">' + dlabel(pts[pts.length - 1].d).replace('.', '') + '</text></svg>';
    return s;
  }

  /* ---------- Progression : calories moyennes + macros (historique réel) ---------- */
  function periodData(range) {
    var t0 = E.today(), days = [], i;
    for (i = range - 1; i >= 0; i--) days.push(E.add(t0, -i));
    var rec = function (d) { var L = S.log[d]; if (!L || L.skip || !L.e || !L.e.length) return null; var t = E.dayTotals(S, d); return t.k > 0 ? t : null; };
    return { days: days, rec: rec };
  }
  function avgOf(days, rec) {
    var n = 0, a = { k: 0, p: 0, c: 0, f: 0 };
    days.forEach(function (d) { var t = rec(d); if (t) { n++; a.k += t.k; a.p += t.p; a.c += t.c; a.f += t.f; } });
    a.n = n; if (n) { a.k /= n; a.p /= n; a.c /= n; a.f /= n; }
    return a;
  }
  function progressHtml(range) {
    var pd = periodData(range), cur = avgOf(pd.days, pd.rec), t0 = E.today(), prevDays = [], i;
    for (i = 2 * range - 1; i >= range; i--) prevDays.push(E.add(t0, -i));
    var prev = avgOf(prevDays, pd.rec);
    var nb = { 7: 7, 30: 4, 90: 12, 365: 12 }[range] || 4, size = range / nb, bars = [];
    for (i = 0; i < nb; i++) {
      var seg = pd.days.slice(Math.round(i * size), Math.round((i + 1) * size)), a = avgOf(seg, pd.rec), last = seg[seg.length - 1];
      var lab = range === 7 ? DAYL[E.weekday(last)] : (range === 365 ? E.parse(last).toLocaleDateString('fr-FR', { month: 'short' }).replace('.', '').charAt(0).toUpperCase() : 'S' + (i + 1));
      bars.push({ v: a.k, n: a.n, l: lab });
    }
    var h = '<div class="card chartcard"><div class="small muted">Calories moyennes</div><div class="row between"><div class="bigw num">' + (cur.n ? fr(cur.k) : '—') + '<small> kcal</small></div>';
    if (cur.n && prev.n && prev.k > 0) {
      var pc = (cur.k - prev.k) / prev.k * 100;
      h += '<span class="delta ' + (pc < 0 ? 'neg' : '') + '">' + (pc < 0 ? '−' : '+') + fr(Math.abs(pc)) + ' % vs période précédente</span>';
    }
    h += '</div>';
    if (!cur.n) return h + '<p class="muted small center" style="padding:22px 0">Aucun repas noté sur cette période.</p></div>';
    var mx = Math.max.apply(null, bars.map(function (b) { return b.v; }).concat([S.targets.kcal || 0])), top = Math.max(500, Math.ceil(mx / 500) * 500);
    var W = chartW(), H = 132, pl = 30, pr = 4, pt = 8, pb = 22, bw = (W - pl - pr) / nb, sv = '<svg class="chart pbars" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calories moyennes par période">';
    var Y = function (v) { return pt + (1 - v / top) * (H - pt - pb); };
    for (i = 0; i <= 3; i++) { var gv = top * i / 3; sv += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(gv).toFixed(1) + '" y2="' + Y(gv).toFixed(1) + '"/><text x="' + (pl - 6) + '" y="' + (Y(gv) + 3).toFixed(1) + '" text-anchor="end">' + (gv >= 1000 ? fr(gv / 1000, gv % 1000 ? 1 : 0) + 'k' : fr(gv)) + '</text>'; }
    bars.forEach(function (b, j) {
      var x = pl + j * bw + bw * 0.2, w = bw * 0.6, y = Y(b.v);
      sv += '<rect x="' + x.toFixed(1) + '" y="' + (b.n ? y.toFixed(1) : (H - pb - 2)) + '" width="' + w.toFixed(1) + '" height="' + (b.n ? Math.max(2, H - pb - y).toFixed(1) : 2) + '" rx="3" class="' + (b.n ? (j === nb - 1 ? 'cur' : '') : 'nil') + '"/><text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(b.l) + '</text>';
    });
    h += sv + '</svg><div class="tiny muted">Moyenne des jours avec repas notés (' + cur.n + ' jour' + (cur.n > 1 ? 's' : '') + ').</div></div>';
    // macros : part des calories
    var pk = cur.p * 4, ck = cur.c * 4, fk = cur.f * 9, tt = pk + ck + fk || 1;
    var parts = [['Protéines', 'var(--pc)', pk / tt * 100], ['Glucides', 'var(--cc)', ck / tt * 100], ['Lipides', 'var(--fc)', fk / tt * 100]];
    var C = 2 * Math.PI * 40, off = 0, ring = '<svg viewBox="0 0 100 100" class="donut"><circle cx="50" cy="50" r="40" fill="none" style="stroke:var(--ring-track)" stroke-width="14"/>';
    parts.forEach(function (q) { var len = C * q[2] / 100; ring += '<circle cx="50" cy="50" r="40" fill="none" style="stroke:' + q[1] + '" stroke-width="14" stroke-dasharray="' + Math.max(0, len - 1.5).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 50 50)"/>'; off += len; });
    ring += '</svg>';
    h += '<div class="card"><b>Macros</b><div class="macrosplit">' + ring + '<div class="grow">' + parts.map(function (q) { return '<div class="ml2"><span><i class="dot" style="background:' + q[1] + '"></i>' + q[0] + '</span><b class="num">' + fr(q[2]) + ' %</b></div>'; }).join('') + '</div></div><div class="tiny muted">Part des calories, moyenne sur la période (P et G ×4, L ×9).</div></div>';
    return h;
  }
  App.V.weight = function () {
    var t0 = E.today(), ser = E.trendSeries(S.weights);
    var h = '<div class="pagehd"><h1>Progression</h1></div>';
    var wNew = '<div class="card"><h3>Nouvelle pesée</h3><div class="row wrap"><input id="wd" type="date" value="' + t0 + '" max="' + t0 + '" style="max-width:160px"><input id="wv" type="text" inputmode="decimal" placeholder="80,4" style="max-width:110px"><span class="muted">kg</span><button class="btn primary" data-a="saveWeight">Enregistrer</button></div></div>';
    var cur = ser.length ? ser[ser.length - 1].t : null;
    var rg = ui.weightRange, tcur = cur, startT = rg ? E.trendAt(ser, E.add(t0, -rg)) : (ser.length ? ser[0].t : null), dlt = (tcur != null && startT != null) ? tcur - startT : null;
    h += '<div class="seg mb">' + [[7, '1S'], [30, '1M'], [90, '3M'], [365, '1A']].map(function (r) { return '<button class="' + (rg === r[0] ? 'on' : '') + '" data-a="wRange" data-v="' + r[0] + '">' + r[1] + '</button>'; }).join('') + '</div>' + progressHtml(rg || 30);
    h += '<div class="card chartcard wtcard"><div class="row between"><div><div class="small muted">Poids de tendance</div><div class="bigw num">' + (cur != null ? fr(cur, 1) : '—') + '<small> kg</small></div></div>' + (dlt != null && Math.abs(dlt) >= 0.05 ? '<span class="delta ' + (dlt < 0 ? 'dn' : 'up') + '">' + (dlt > 0 ? '+' : '−') + fr(Math.abs(dlt), 1) + ' kg sur la période</span>' : '') + '</div>' + chartSvg(ui.weightRange) +
      '<div class="legend mt-s"><span><i class="dot" style="background:var(--muted);opacity:.6"></i>Pesée du jour</span><span><i class="dot" style="background:var(--accent)"></i>Tendance (sans l’eau)</span>' + (S.profile.goalWeight ? '<span><i class="dot" style="background:var(--muted)"></i>Objectif</span>' : '') + '</div></div>';
    var sv = [], si, wl = null;
    for (si = 0; si < 7; si++) { var sx = S.steps[E.add(t0, -si)]; if (sx) sv.push(sx); }
    Object.keys(S.body).sort().forEach(function (d) { if (S.body[d].waist) wl = S.body[d].waist; });
    h += '<div class="grid2 mb"><button class="stat tile" data-a="goalert" data-go="body"><b class="num">' + (sv.length ? fr(sv.reduce(function (x, y) { return x + y; }, 0) / sv.length) : '—') + '</b><span>Pas moyens (7 j)</span></button>' +
      '<button class="stat tile" data-a="goalert" data-go="body"><b class="num">' + (wl ? fr(wl, 1) + ' cm' : '—') + '</b><span>Tour de taille</span></button></div>';
    if (cur) {
      var tr7 = E.trendAt(ser, E.add(t0, -7)), rt = E.rate(ser, t0, 14), ph = S.phase;
      var tgt = ph.type === 'cut' || ph.type === 'minicut' ? -ph.rate : (ph.type === 'bulk' ? ph.rate : 0);
      var est = S.targets;
      h += '<div class="grid2 mb"><div class="stat"><b class="num">' + fr(cur, 1) + ' kg</b><span>Poids de tendance</span></div>' +
        '<div class="stat"><b class="num">' + (tr7 != null && ser.length > 3 ? (cur - tr7 >= 0 ? '+' : '') + fr(cur - tr7, 2) + ' kg' : '—') + '</b><span>Tendance sur 7 jours</span></div>' +
        '<div class="stat"><b class="num">' + (rt ? (rt.pctWk >= 0 ? '+' : '') + fr(rt.pctWk, 2) + ' %/sem' : '—') + '</b><span>Rythme réel (14 j)</span></div>' +
        '<div class="stat"><b class="num">' + (tgt >= 0 ? '+' : '') + fr(tgt, 2) + ' %/sem</b><span>Rythme visé</span></div></div>';
    }
    h += wNew;
    h += '<div class="card flat"><h3>Pourquoi une tendance ?</h3><p class="small muted">Le poids du jour varie de 0,5 à 2 kg avec l’eau, le sel, les glucides (le glycogène retient ~3 g d’eau par gramme) et la digestion. La courbe bleue lisse ces variations : c’est elle, et non la pesée brute, qui sert à ajuster vos objectifs.</p></div>';
    var rows = Object.keys(S.weights).sort().reverse().slice(0, 12);
    if (rows.length) {
      h += '<h2>Dernières pesées</h2><div class="card" style="padding:4px 14px">';
      rows.forEach(function (d) {
        var p = ser.filter(function (x) { return x.d === d; })[0];
        h += '<div class="item"><div class="grow">' + esc(dlabel(d)) + '</div><div class="num"><b>' + fr(S.weights[d], 1) + '</b> kg</div><div class="small muted num" style="width:64px;text-align:right">' + (p ? fr(p.t, 1) : '') + '</div><button class="iconbtn" data-a="delWeight" data-d="' + d + '" aria-label="Supprimer">' + ICON.x + '</button></div>';
      });
      h += '</div><p class="tiny muted">Colonne de droite : tendance à cette date.</p>';
    }
    return h;
  };

  /* ---------- Modales (partie 1) ---------- */
  var fav = function (f) { return !!S.prefs.fav[f.id]; };
  var excl = function (f) { return !!S.prefs.ex[f.id]; };
  function foodMeta(f) { return fr(f.k) + ' kcal · P ' + fr(f.p, 1) + ' · G ' + fr(f.c, 1) + ' · L ' + fr(f.f, 1) + ' /100 g'; }
  function starBtn(f) { return '<button class="iconbtn star' + (fav(f) ? ' on' : '') + '" data-a="favToggle" data-id="' + f.id + '" aria-label="Favori">' + ICON.star + '</button>'; }
  /* Recherche dans toute la base : insensible aux accents et à la casse, tous les mots doivent être présents */
  var searchFoods = App.searchFoods = function (q, o) {
    o = o || {};
    var qn = norm(q || '').trim(), toks = qn.split(/\s+/).filter(Boolean), res = [];
    S.foods.forEach(function (f) {
      if (!o.incl && excl(f)) return;
      if (o.cat && f.s !== o.cat) return;
      var sc = 0;
      if (toks.length) {
        var nm = f._n || norm(f.n);
        for (var i = 0; i < toks.length; i++) if (nm.indexOf(toks[i]) < 0) return;
        sc = nm.indexOf(qn) === 0 ? 3 : ((' ' + nm).indexOf(' ' + toks[0]) >= 0 ? 2 : 1);
      }
      if (fav(f)) sc += 1.5;
      res.push({ f: f, sc: sc });
    });
    res.sort(function (a, b) { return b.sc - a.sc || a.f.n.length - b.f.n.length || a.f.n.localeCompare(b.f.n, 'fr'); });
    return res.map(function (x) { return x.f; });
  };
  function foodRow(f, act) {
    return '<div class="foodpick" data-a="' + (act || 'pickFood') + '" data-id="' + f.id + '"><div class="grow">' + esc(f.n) + '<div class="tiny muted num">' + foodMeta(f) + '</div></div>' + starBtn(f) + '<span class="plus">' + ICON.add + '</span></div>';
  }
  App.foodRow = foodRow;
  function recipeTotals(r, mult) {
    var t = { k: 0, p: 0, c: 0, f: 0 }; mult = mult || 1;
    (r.items || []).forEach(function (it) {
      if (it.id) { var f = P.foodById(S, it.id); if (!f) return; var m = P.macrosOf(f, it.g * mult); t.k += m.k; t.p += m.p; t.c += m.c; t.f += m.f; }
      else { t.k += (it.k || 0) * mult; t.p += (it.p || 0) * mult; t.c += (it.c || 0) * mult; t.f += (it.f || 0) * mult; }
    });
    return t;
  }
  App.recipeTotals = recipeTotals;
  function foodRowsHtml(m, q) {
    var qn = norm(q || '').trim(), list, out = '';
    if (qn) {
      list = searchFoods(q).slice(0, 60);
      if (!list.length) return '<p class="muted small center" style="padding:16px 0">Aucun résultat. Essayez un autre mot, ou la saisie rapide / le scan.</p><button class="btn block" data-a="createFromSearch" data-q="' + esc(q.trim().slice(0, 60)) + '">Créer « ' + esc(q.trim().slice(0, 40)) + ' »</button>';
      return list.map(function (f) { return foodRow(f); }).join('') + (list.length >= 60 ? '<p class="tiny muted center">Affinez la recherche pour voir plus de résultats.</p>' : '');
    }
    if (m.tab === 'meals') {
      var rs = S.recipes || [];
      if (!rs.length) return '<p class="muted small center" style="padding:16px 0">Aucun repas enregistré. Ajoutez des aliments à un repas du journal, puis touchez « Enregistrer comme repas ».</p>';
      return rs.map(function (r) {
        var t = recipeTotals(r);
        return '<div class="foodpick" data-a="pickRecipe" data-id="' + r.id + '"><div class="grow">' + esc(r.n) + '<div class="tiny muted num">' + fr(t.k) + ' kcal · P ' + fr(t.p) + ' · G ' + fr(t.c) + ' · L ' + fr(t.f) + '</div></div><span class="go">' + ICON.chev + '</span></div>';
      }).join('');
    }
    if (m.tab === 'all') {
      if (!m.cat) {
        return '<div class="small muted mb">' + S.foods.length + ' aliments par rayon</div>' + window.SECTIONS.map(function (sec) {
          var n = S.foods.filter(function (f) { return f.s === sec[0] && !excl(f); }).length; if (!n) return '';
          return '<button class="list-btn" data-a="addCat" data-v="' + sec[0] + '"><span class="fi">' + secIcon(sec[0]) + '</span><div class="grow"><b>' + sec[1] + '</b></div><span class="muted small num">' + n + '</span><span class="go">' + ICON.chev + '</span></button>';
        }).join('');
      }
      var nm = (window.SECTIONS.filter(function (x) { return x[0] === m.cat; })[0] || ['', ''])[1];
      return '<button class="back" data-a="addCat" data-v="">' + ICON.left + 'Rayons</button><h3>' + esc(nm) + '</h3>' + searchFoods('', { cat: m.cat }).sort(function (a, b) { return a.n.localeCompare(b.n, 'fr'); }).map(function (f) { return foodRow(f); }).join('');
    }
    // Favoris : habitudes de ce repas, idées protéines, récents, puis favoris (chaque aliment n'apparaît qu'une fois)
    var rec = S.recents.map(function (id) { return P.foodById(S, id); }).filter(function (f) { return f && !excl(f); });
    var favs = S.foods.filter(function (f) { return fav(f) && rec.indexOf(f) < 0 && !excl(f); }).sort(function (a, b) { return a.n.localeCompare(b.n, 'fr'); });
    var shown = {}, take = function (list) { return list.filter(function (f) { if (shown[f.id]) return false; shown[f.id] = 1; return true; }); };
    var hab = take(habitsOf(m.slot)), ptip = '';
    if (m.date) {
      var rp = E.dayTarget(S, m.date).p - E.dayTotals(S, m.date).p;
      if (rp >= 25) {
        var pool = rec.concat(favs).filter(function (f) { return f.p >= 9 && f.k > 0 && f.p * 4 / f.k >= 0.35; });
        pool = pool.filter(function (f) { return !shown[f.id]; }).slice(0, 3);
        pool.forEach(function (f) { shown[f.id] = 1; });
        if (pool.length) ptip = '<div class="small muted mb mt">Pour vos protéines · reste ' + fr(rp) + ' g</div>' + pool.map(function (f) { return foodRow(f); }).join('');
      }
    }
    rec = rec.filter(function (f) { if (shown[f.id]) return false; shown[f.id] = 1; return true; });
    favs = favs.filter(function (f) { if (shown[f.id]) return false; shown[f.id] = 1; return true; });
    if (!rec.length && !favs.length && !hab.length && !ptip) return '<p class="muted small center" style="padding:16px 0">Pas encore de favoris. Cherchez un aliment ci-dessus ou dans « Tous » et touchez l’étoile pour l’ajouter ici. Vos aliments les plus utilisés deviennent favoris automatiquement.</p>';
    if (hab.length) out += '<div class="small muted mb">Vos habitudes à ce repas</div>' + hab.map(function (f) { return foodRow(f); }).join('');
    out += ptip;
    if (rec.length) out += '<div class="small muted mb' + (out ? ' mt' : '') + '">Récents</div>' + rec.map(function (f) { return foodRow(f); }).join('');
    if (favs.length) out += '<div class="small muted mb mt">Favoris</div>' + favs.map(function (f) { return foodRow(f); }).join('');
    return out;
  }
  /* Aliments les plus souvent notés à ce repas sur les 45 derniers jours (au moins 2 fois) */
  function habitsOf(slot) {
    var cnt = {}, t0 = E.today(), i;
    for (i = 0; i < 45; i++) { var L = S.log[E.add(t0, -i)]; if (L && L.e) L.e.forEach(function (e) { if (e.s === slot && e.id) cnt[e.id] = (cnt[e.id] || 0) + 1; }); }
    return Object.keys(cnt).filter(function (id) { return cnt[id] >= 2; }).sort(function (a, b) { return cnt[b] - cnt[a]; })
      .map(function (id) { return P.foodById(S, id); }).filter(function (f) { return f && !excl(f); }).slice(0, 4);
  }
  /* ---------- Fiche aliment & portions en unités ---------- */
  function unitsOf(f) { return window.Portions ? window.Portions.of(f) : []; }
  function cstr(c) { return String(c).replace('.', ','); }
  function gfmt(g) { return fr(g, g < 10 && g % 1 ? 1 : 0); }
  /* Quantité de départ : dernière quantité utilisée pour cet aliment, sinon portion par défaut (en unités si elle tombe juste) */
  function qtyInit(m, f, us) {
    if (m.g) return;
    var l = S.prefs.last && S.prefs.last[f.id], k, c;
    m.u = -1; m.c = null;
    if (l && l.g > 0) {
      m.g = l.g;
      if (l.u) for (k = 0; k < us.length; k++) if (us[k].n === l.u) { m.u = k; m.c = l.c || r1(l.g / us[k].g); }
    } else {
      m.g = f.pg;
      if (us.length && f.pg) { c = f.pg / us[0].g; if (c >= 0.5 && c <= 12 && Math.abs(c * 2 - Math.round(c * 2)) < 0.01) { m.u = 0; m.c = c; } }
    }
  }
  function unitChips(m, us) {
    if (!us.length) return '';
    return '<div class="unitchips"><button class="chip' + (m.u < 0 ? ' on' : '') + '" data-a="unitPick" data-u="-1">Grammes</button>' + us.map(function (u, i) {
      return '<button class="chip' + (m.u === i ? ' on' : '') + '" data-a="unitPick" data-u="' + i + '">' + esc(u.n) + ' <small>· ' + gfmt(u.g) + ' g</small></button>';
    }).join('') + '</div>';
  }
  function donutSvg(f) {
    var kp = f.p * 4, kc = f.c * 4, kf = f.f * 9, tot = (kp + kc + kf) || 1, off = 0;
    var parts = [[kp, '--pc'], [kc, '--cc'], [kf, '--fc']].map(function (x) {
      var pc = x[0] / tot * 100, dash = pc > 3 ? pc - 1.2 : pc, o = off; off += pc;
      return pc > 0 ? '<circle cx="21" cy="21" r="15.9155" style="stroke:var(' + x[1] + ')" stroke-dasharray="' + dash.toFixed(2) + ' ' + (100 - dash).toFixed(2) + '" stroke-dashoffset="' + (-o).toFixed(2) + '"/>' : '';
    }).join('');
    return '<div class="donut"><svg viewBox="0 0 42 42" aria-hidden="true"><circle cx="21" cy="21" r="15.9155" style="stroke:var(--glass-line)"/>' + parts + '</svg><div class="ctr"><b class="num">' + fr(f.k) + '</b><span>kcal / 100 g</span></div></div>';
  }
  function ficheHtml(m, f, us, g) {
    var tot = (f.p * 4 + f.c * 4 + f.f * 9) || 1;
    var leg = [['Protéines', f.p, f.p * 4, '--pc'], ['Glucides', f.c, f.c * 4, '--cc'], ['Lipides', f.f, f.f * 9, '--fc']].map(function (x) {
      return '<div style="--mc:var(' + x[3] + ')"><i class="dot"></i><span>' + x[0] + '</span><b class="num">' + fr(x[1], 1) + ' g</b><em>' + Math.round(x[2] / tot * 100) + ' %</em></div>';
    }).join('');
    var h = '<div class="card fiche"><div class="fh">Fiche aliment <span class="tiny muted">pour 100 g</span></div><div class="fd">' + donutSvg(f) + '<div class="leg">' + leg + '</div></div>';
    if (us.length) h += '<div class="fp">' + us.map(function (u, i) {
      return '<button class="prow" data-a="unitPick" data-u="' + i + '" data-one="1"><span>1 ' + esc(u.n) + '</span><span class="tiny muted">' + gfmt(u.g) + ' g</span><b class="num">' + fr(f.k * u.g / 100) + ' kcal</b></button>';
    }).join('') + '</div>';
    if (f.mi) {
      h += '<details class="fmicro"' + (m.mo ? ' open' : '') + '><summary>Micronutriments <span class="tiny muted">pour 100 g · pour <span id="qmg">' + gfmt(g) + '</span> g</span></summary><table>';
      for (var i = 0; i < 11; i++) h += '<tr><td>' + MLAB[i][1] + ' <span class="tiny muted">(' + MLAB[i][2] + ')</span></td><td class="num">' + mFmt(f.mi[i] || 0, i) + '</td><td class="num"><b id="qm' + i + '">' + mFmt((f.mi[i] || 0) * g / 100, i) + '</b></td></tr>';
      h += '</table><p class="tiny muted">Moyennes indicatives par aliment (ANSES/CIQUAL).</p></details>';
    } else h += '<p class="tiny muted mt-s">Micronutriments : données non disponibles pour cet aliment.</p>';
    return h + '</div>';
  }
  function microPaint(f, g) {
    var a = $('qmg'); if (a) a.textContent = gfmt(g);
    if (f.mi) for (var i = 0; i < 11; i++) { a = $('qm' + i); if (a) a.textContent = mFmt((f.mi[i] || 0) * g / 100, i); }
  }
  function addSel(m) {
    var f = P.foodById(S, m.sel), us = unitsOf(f);
    qtyInit(m, f, us);
    var g = m.g, mm = P.macrosOf(f, g), un = m.u >= 0 ? us[m.u] : null, c = un ? (m.c != null ? m.c : r1(g / un.g)) : 0;
    var qv = un
      ? '<div class="qv"><input id="qu" type="text" inputmode="decimal" value="' + cstr(c) + '" data-i="qtyu"><span id="qul">' + esc(c > 1 ? un.p : un.n) + '</span></div><input id="qg" type="hidden" value="' + g + '">'
      : '<div class="qv"><input id="qg" type="text" inputmode="decimal" value="' + g + '" data-i="qty"><span>g</span></div>';
    return '<div class="foodhero"><div class="fhtop"><button class="iconbtn" data-a="exFromAdd" data-id="' + f.id + '" aria-label="Ne plus proposer" title="Ne plus jamais proposer">' + ICON.ban + '</button><button class="iconbtn star' + (fav(f) ? ' on' : '') + '" data-a="favToggle" data-id="' + f.id + '" aria-label="Favori">' + ICON.star + '</button></div>' +
      '<div class="fhn">' + esc(f.n) + '</div><div class="muted small num">' + fr(f.k) + ' kcal · 100 g</div></div>' +
      unitChips(m, us) +
      '<div class="qty"><button class="qb" data-a="stepQty" data-d="-' + (un ? 1 : 10) + '" aria-label="' + (un ? 'Moins un' : 'Moins 10 grammes') + '">−</button>' + qv + '<button class="qb" data-a="stepQty" data-d="' + (un ? 1 : 10) + '" aria-label="' + (un ? 'Plus un' : 'Plus 10 grammes') + '">+</button></div>' +
      (un ? '<div class="qgt num" id="qgt">= ' + gfmt(g) + ' g</div>' : '') +
      '<div class="kcalcard"><div class="kk"><b class="num" id="qk2">' + fr(mm.k) + '</b><span>kcal</span></div>' +
      '<div class="km"><div style="--mc:var(--pc)"><i class="dot"></i><span>Protéines</span><b class="num" id="qp2">' + fr(mm.p, 1) + ' g</b></div><div style="--mc:var(--cc)"><i class="dot"></i><span>Glucides</span><b class="num" id="qc2">' + fr(mm.c, 1) + ' g</b></div><div style="--mc:var(--fc)"><i class="dot"></i><span>Lipides</span><b class="num" id="qf2">' + fr(mm.f, 1) + ' g</b></div></div></div>' +
      '<div class="hidden" id="qprev">' + qtyPrev(mm) + '</div>' +
      ficheHtml(m, f, us, g) +
      '<div class="slotchips">' + JSL.map(function (sid) { return '<button class="chip' + (m.slot === sid ? ' on' : '') + '" data-a="addSlot" data-slot="' + sid + '">' + SLS[sid] + '</button>'; }).join('') + '</div>' +
      '<button class="btn primary block big" data-a="addEntry">Ajouter au repas</button><button class="btn block mt-s" data-a="unpick">Retour</button>';
  }
  function qtyPaint(mm) {
    var q = $('qprev'); if (q) q.textContent = qtyPrev(mm);
    var a = $('qk2'); if (a) a.textContent = fr(mm.k);
    a = $('qp2'); if (a) a.textContent = fr(mm.p, 1) + ' g';
    a = $('qc2'); if (a) a.textContent = fr(mm.c, 1) + ' g';
    a = $('qf2'); if (a) a.textContent = fr(mm.f, 1) + ' g';
    var m = ui.modal, f = m && m.sel && P.foodById(S, m.sel), g = $('qg') ? (parseNum($('qg').value) || 0) : 0;
    if (f) { microPaint(f, g); a = $('qgt'); if (a) a.textContent = '= ' + gfmt(g) + ' g'; }
  }
  function addRecipeSel(m) {
    var r = (S.recipes || []).filter(function (x) { return x.id === m.rsel; })[0]; if (!r) return '';
    var mult = m.mult || 1, t = recipeTotals(r, mult);
    return '<div class="card"><b>' + esc(r.n) + '</b><div class="small muted mt-s">' + r.items.map(function (it) { var f = it.id ? P.foodById(S, it.id) : null; return esc(it.id ? (f ? f.n.replace(/ \(.*\)/, '') + ' ' + Math.round(it.g * mult) + ' g' : '?') : it.n); }).join(' · ') + '</div>' +
      '<div class="row mt"><button class="btn" data-a="stepMult" data-d="-0.5">−</button><div class="grow center"><b class="num">× ' + fr(mult, 1) + '</b><div class="tiny muted">portion</div></div><button class="btn" data-a="stepMult" data-d="0.5">+</button></div>' +
      '<div class="mt num">' + fr(t.k) + ' kcal · P ' + fr(t.p, 1) + ' g · G ' + fr(t.c, 1) + ' g · L ' + fr(t.f, 1) + ' g</div></div>' +
      '<div class="grid2"><button class="btn" data-a="unpick">Retour</button><button class="btn primary" data-a="addRecipe">Ajouter</button></div>';
  }
  App.M.add = function (m) {
    var slot = m.slot, h = '<h2>Ajouter — ' + esc(SL[slot] || '') + '</h2>';
    if (m.sel) return h + addSel(m);
    if (m.rsel) return h + addRecipeSel(m);
    h += '<div class="cats">' + [['mine', 'star', 'Favoris'], ['all', 'list', 'Tous'], ['meals', 'utensils', 'Repas'], ['quick', 'zap', 'Rapide']].map(function (c) { return '<button class="cat' + (m.tab === c[0] ? ' on' : '') + '" data-a="addTab" data-v="' + c[0] + '"><span class="ci">' + I_(c[1]) + '</span><span class="cl">' + c[2] + '</span></button>'; }).join('') + '</div>';
    if (m.tab === 'quick') {
      h += '<label class="field"><span>Nom (facultatif)</span><input id="qn" type="text" placeholder="ex. Part de gâteau"></label><div class="grid2"><label class="field"><span>Calories (kcal)</span><input id="qk" type="text" inputmode="decimal"></label><label class="field"><span>Protéines (g)</span><input id="qpp" type="text" inputmode="decimal"></label><label class="field"><span>Glucides (g)</span><input id="qc" type="text" inputmode="decimal"></label><label class="field"><span>Lipides (g)</span><input id="qf" type="text" inputmode="decimal"></label></div><p class="tiny muted">Si les calories sont vides, elles sont calculées à partir des macros.</p><button class="btn primary block" data-a="addQuick">Ajouter</button>';
    } else {
      h += '<input id="fq" type="search" placeholder="Rechercher un aliment" data-i="fq" autocomplete="off" value="' + esc(m.q || '') + '"><div id="frows" class="mt">' + foodRowsHtml(m, m.q || '') + '</div>';
    }
    return h;
  };
  function qtyPrev(mm) { return fr(mm.k) + ' kcal · P ' + fr(mm.p, 1) + ' g · G ' + fr(mm.c, 1) + ' g · L ' + fr(mm.f, 1) + ' g'; }
  App.M.edit = function (m) {
    var e = (logOf(m.date) || { e: [] }).e[m.i]; if (!e) return '';
    return '<h2>' + esc(e.n) + '</h2><div class="num muted mb">' + fr(e.k) + ' kcal · P ' + fr(e.p, 1) + ' · G ' + fr(e.c, 1) + ' · L ' + fr(e.f, 1) + '</div>' +
      (e.g ? (e.u ? '<label class="field"><span>Quantité (' + esc(e.u.p) + ')</span><input id="eu" type="text" inputmode="decimal" value="' + cstr(e.u.c) + '" data-i="editu"></label>' : '') + '<label class="field"><span>Quantité (g)</span><input id="eg" type="text" inputmode="decimal" value="' + e.g + '"' + (e.u ? ' data-i="editg"' : '') + '></label>' : '<p class="small muted">Saisie rapide : supprimez et recréez pour la modifier.</p>') +
      '<div class="grid2">' + '<button class="btn danger" data-a="delEntry">Supprimer</button>' + (e.g ? '<button class="btn primary" data-a="saveEntry">Enregistrer</button>' : '<button class="btn" data-a="closeModal">Fermer</button>') + '</div>';
  };
  App.M.day = function (m) {
    var L = logOf(m.date) || {}, cur = L.type || 'auto';
    var opts = [['auto', 'Automatique'], ['train', 'Entraînement'], ['rest', 'Repos'], ['refeed', 'Réalimentation'], ['normal', 'Normal (cible de base)']];
    return '<h2>Type de jour</h2><p class="small muted">Change l’objectif de cette journée uniquement. Le bilan hebdomadaire continue d’utiliser vos apports réels.</p>' +
      opts.map(function (o) { return '<button class="list-btn" data-a="setDayType" data-v="' + o[0] + '"><b>' + o[1] + '</b>' + (cur === o[0] ? '<span class="go">' + ICON.check + '</span>' : '') + '</button>'; }).join('') +
      '<label class="check' + (L.skip ? ' on' : '') + '" data-a="toggleSkip" style="border:0"><span class="box">' + ICON.check + '</span><div class="grow">Ne pas compter ce jour<div class="tiny muted">Journée incomplète ou non notée : exclue de l’analyse de dépense.</div></div></label>';
  };
  var RESTO = window.RESTO_PRESETS;
  App.M.resto = function (m) {
    var slots = JSL.slice();
    var h = '<h2>' + (m.plan ? 'Planifier un restaurant' : 'Repas au restaurant') + '</h2>' +
      '<p class="small muted">' + (m.plan ? 'Le plan de la journée sera recalculé en laissant la place à ce repas.' : 'Choisissez une estimation proche. Si la journée dépasse nettement l’objectif, les 2 jours suivants sont légèrement allégés (jamais plus de 250 kcal/jour).') + '</p>' +
      '<div class="row wrap gap-s mb">' + slots.map(function (s) { return '<button class="chip' + (m.slot === s ? ' on' : '') + '" data-a="restoSlot" data-s="' + s + '">' + SL[s] + '</button>'; }).join('') + '</div>' +
      '<div class="seg mb"><button class="' + (m.size === 0.8 ? 'on' : '') + '" data-a="restoSize" data-v="0.8">Petit</button><button class="' + (m.size === 1 ? 'on' : '') + '" data-a="restoSize" data-v="1">Normal</button><button class="' + (m.size === 1.25 ? 'on' : '') + '" data-a="restoSize" data-v="1.25">Copieux</button></div>';
    RESTO.forEach(function (r, i) {
      h += '<button class="list-btn" data-a="pickResto" data-i="' + i + '"><div class="grow"><b>' + esc(r.n) + '</b><div class="tiny muted num">≈ ' + fr(r.k * m.size) + ' kcal · P ' + fr(r.p * m.size) + ' · G ' + fr(r.c * m.size) + ' · L ' + fr(r.f * m.size) + '</div></div><span class="go">' + ICON.add + '</span></button>';
    });
    h += '<h3 class="mt">Estimation personnalisée</h3><div class="grid4"><label class="field"><span>kcal</span><input id="rk" type="text" inputmode="decimal"></label><label class="field"><span>P (g)</span><input id="rp" type="text" inputmode="decimal"></label><label class="field"><span>G (g)</span><input id="rc" type="text" inputmode="decimal"></label><label class="field"><span>L (g)</span><input id="rf" type="text" inputmode="decimal"></label></div><button class="btn block" data-a="pickRestoCustom">Valider</button>';
    return h;
  };

  /* ---------- Actions ---------- */
  var A = App.A;
  /* ---------- Menu + : catégories illustrées ---------- */
  App.M.cats = function (m) {
    var h = '<h2>Ajouter</h2><p class="small muted center" style="margin-top:-6px">' + esc(dlabel(m.date)) + '</p><div class="catgrid">';
    JSL.forEach(function (sid) { h += '<button class="catc" data-a="catPick" data-slot="' + sid + '"><span class="ill">' + ILL[sid] + '</span><span class="cl">' + SL[sid] + '</span></button>'; });
    h += '<button class="catc wide" data-a="openWater"><span class="ill">' + ILL.w + '</span><span class="cl">Hydratation</span></button></div>';
    h += '<div class="searchbox mt"><i>' + ICON.search + '</i><input type="search" readonly placeholder="Rechercher un aliment" data-a="catSearch"></div>';
    var rec = S.recents.map(function (id) { return P.foodById(S, id); }).filter(function (f) { return f && !excl(f); }).slice(0, 8);
    if (rec.length) h += '<div class="row between mt"><b>Récents</b></div><div class="rchips">' + rec.map(function (f) { return '<button class="rchip" data-a="catRecent" data-id="' + f.id + '"><span>' + secIcon(f.s) + '</span>' + esc(f.n.replace(/ \(.*\)/, '')) + '</button>'; }).join('') + '</div>';
    return h;
  };
  A.catPick = function (el) { openModal({ t: 'add', slot: el.dataset.slot, date: ui.modal && ui.modal.date || ui.date, tab: 'mine' }); };
  A.catSearch = function () { openModal({ t: 'add', slot: guessSlot(), date: ui.modal && ui.modal.date || ui.date, tab: 'all' }); setTimeout(function () { var q = $('fq'); if (q) q.focus(); }, 80); };
  A.catRecent = function (el) { openModal({ t: 'add', slot: guessSlot(), date: ui.modal && ui.modal.date || ui.date, tab: 'mine', sel: el.dataset.id }); };
  A.jPick = function (el) { ui.jq = ''; openModal({ t: 'add', slot: guessSlot(), date: ui.date, tab: 'mine', sel: el.dataset.id }); };
  App.I.jq = function (el) { ui.jq = el.value; var r = $('jres'); if (r) r.innerHTML = journalResults(el.value); };
  A.addSlot = function (el) {
    var m = ui.modal; m.slot = el.dataset.slot;
    [].forEach.call(document.querySelectorAll('.slotchips .chip'), function (c) { c.classList.toggle('on', c.dataset.slot === m.slot); });
    var t = document.querySelector('.sheet h2'); if (t) t.textContent = 'Ajouter — ' + (SL[m.slot] || '');
  };

  /* ---------- Hydratation : fenêtre, ajouts, historique, objectif ---------- */
  App.M.water = function (m) {
    var d = m.date, tot = waterTotal(d), g = waterGoal(), L = waterList(d), pct = Math.min(100, tot / g * 100);
    var h = '<h2>Hydratation</h2><div class="w-hero"><div class="num"><b>' + fL(tot) + '</b> / ' + fL(g) + ' L</div><div class="bar wbar"><i style="width:' + pct.toFixed(0) + '%"></i></div><div class="tiny muted">' + esc(dlabel(d)) + (tot >= g ? ' · objectif atteint' : ' · reste ' + fL(g - tot) + ' L') + '</div></div>';
    h += '<div class="wq">' + WQ.map(function (ml) { return '<button class="btn" data-a="wAdd" data-v="' + ml + '">+ ' + ml + ' ml</button>'; }).join('') + '</div>';
    h += '<div class="row mt-s"><input id="wc" type="text" inputmode="numeric" placeholder="Autre quantité (ml)" class="grow"><button class="btn primary" data-a="wAddCustom">Ajouter</button></div>';
    h += '<h3 class="mt">Historique du jour</h3>';
    if (!L.length) h += '<p class="small muted">Aucun ajout pour ce jour.</p>';
    else h += '<div class="whist">' + L.map(function (x, i) {
      if (m.wedit === i) return '<div class="wrow"><input id="wev" type="text" inputmode="numeric" value="' + x.ml + '" class="grow"><span class="muted small">ml</span><button class="btn small primary" data-a="wSave" data-i="' + i + '">OK</button><button class="iconbtn" data-a="wEdit" data-i="-1" aria-label="Annuler">' + ICON.x + '</button></div>';
      return '<div class="wrow"><span class="wt num">' + esc(x.t || '') + '</span><b class="num grow">' + fr(x.ml) + ' ml</b><button class="iconbtn" data-a="wEdit" data-i="' + i + '" aria-label="Modifier">' + ICON.pencil + '</button><button class="iconbtn" data-a="wDel" data-i="' + i + '" aria-label="Supprimer">' + ICON.trash + '</button></div>';
    }).join('') + '</div>';
    h += '<h3 class="mt">Objectif quotidien</h3><div class="row"><input id="wg" type="text" inputmode="numeric" value="' + g + '" class="grow"><span class="muted">ml</span><button class="btn" data-a="wGoal">Enregistrer</button></div><p class="tiny muted">Entre 500 et 10 000 ml. L’eau est suivie séparément des calories.</p>';
    return h;
  };
  A.openWater = function (el, e) { openModal({ t: 'water', date: (ui.modal && ui.modal.date) || ui.date }); };
  A.wQuick = function (el, e) { if (e) e.stopPropagation(); if (addWater(250, ui.date)) { commit(); buzz(); toast('+ 250 ml d’eau'); } };
  A.wAdd = function (el) { var ml = +el.dataset.v; if (addWater(ml, ui.modal.date)) { ui.modalKeep = true; commit(); toast('+ ' + ml + ' ml d’eau'); } };
  A.wAddCustom = function () { var v = parseNum($('wc').value); if (addWater(v, ui.modal.date)) { ui.modalKeep = true; commit(); toast('+ ' + Math.round(v) + ' ml d’eau'); } };
  A.wEdit = function (el) { var i = +el.dataset.i; ui.modal.wedit = i >= 0 ? i : null; ui.modalKeep = true; render(); if (i >= 0) setTimeout(function () { var x = $('wev'); if (x) { x.focus(); x.select(); } }, 60); };
  A.wSave = function (el) {
    var m = ui.modal, v = Math.round(parseNum($('wev').value)), L = waterList(m.date);
    if (!(v >= 1 && v <= 5000)) { toast('Quantité invalide (1 à 5 000 ml)'); return; }
    if (L[+el.dataset.i]) L[+el.dataset.i].ml = v;
    m.wedit = null; ui.modalKeep = true; commit();
  };
  A.wDel = function (el) {
    var m = ui.modal, date = m.date, idx = +el.dataset.i, L = waterList(date), w = L.splice(idx, 1)[0];
    if (!L.length) delete S.water[date];
    m.wedit = null; ui.modalKeep = true; commit();
    if (w) toast('Boisson supprimée', function () { var L2 = waterList(date, true); L2.splice(Math.min(idx, L2.length), 0, w); ui.modalKeep = true; commit(); });
  };
  A.wGoal = function () {
    var v = Math.round(parseNum($('wg').value));
    if (!(v >= 500 && v <= 10000)) { toast('Objectif entre 500 et 10 000 ml'); return; }
    S.settings.waterGoal = v; ui.modalKeep = true; commit(); toast('Objectif : ' + fL(v) + ' L');
  };

  A.fab = function () { openModal({ t: 'cats', date: ui.date }); };
  /* Passage entre l'accueil des applis, CalTracker et le journal de trading */
  var setApp = App.setApp = function (n) {
    if (App.Trade && App.Trade.closeSheet) App.Trade.closeSheet(true);
    ui.modal = null; ui.toast = null; ui.toastUndo = null;
    if (n === 'hub') { ui.splash = true; }
    else {
      try { sessionStorage.setItem('ct_splash', '1'); localStorage.setItem('ct-app', n); } catch (e) {}
      ui.app = n === 'trade' ? 'trade' : 'cal'; ui.splash = false; ui.enter = true;
    }
    render(); var v = $('view'); if (v) v.scrollTop = 0; else window.scrollTo(0, 0);
  };
  A.start = function () { setApp('cal'); };
  A.pickDay = function () {
    var inp = document.createElement('input'); inp.type = 'date'; inp.value = ui.date; 
    inp.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:50%;top:40%';
    document.body.appendChild(inp);
    inp.addEventListener('change', function () { if (inp.value) { ui.date = inp.value; ui._userNav = true; render(); } inp.remove(); });
    inp.addEventListener('blur', function () { setTimeout(function () { inp.remove(); }, 300); });
    try { if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (e) { inp.focus(); inp.click(); }
  };
  A.openFriends = function () { ui.tab = 'more'; ui.sub = 'social'; ui.socFrom = 'today'; ui.f = {}; if (App.Soc) App.Soc.enter(); render(); };
  A.tab = function (el) { ui.tab = el.dataset.t; ui.sub = null; render(); };
  A.prevDay = function () { ui.date = E.add(ui.date, -1); render(); };
  A.nextDay = function () { ui.date = E.add(ui.date, 1); render(); };
  A.toToday = function (el, e) { e.preventDefault(); ui.date = E.today(); render(); };
  A.dismiss = function (el) { ui.dismissed[el.dataset.id] = 1; render(); };
  A.goalert = function (el) {
    var g = el.dataset.go;
    if (g === 'weight') { ui.tab = 'weight'; ui.sub = null; }
    else { ui.tab = 'more'; ui.sub = g === 'phase' ? 'modes' : g; }
    render();
  };
  A.bgclose = function (el, e) { if (e.target === el) closeModal(); };
  A.closeModal = closeModal;

  function saveWeightValue(date, val) {
    var w = parseNum(val);
    if (!(w >= 30 && w <= 300)) { toast('Poids invalide (30 à 300 kg).'); return false; }
    S.weights[date] = Math.round(w * 10) / 10;
    commit(); return true;
  }
  A.saveTodayWeight = function () { if (saveWeightValue(ui.date, $('tw').value)) toast('Poids enregistré'); };
  A.saveWeight = function () { var d = $('wd').value || E.today(); if (saveWeightValue(d, $('wv').value)) toast('Poids enregistré'); };
  A.delWeight = function (el) {
    var d = el.dataset.d, v = S.weights[d]; delete S.weights[d]; commit();
    if (v != null) toast('Pesée supprimée', function () { S.weights[d] = v; commit(); });
  };
  A.wRange = function (el) { ui.weightRange = +el.dataset.v; render(); };

  A.openAdd = function (el) { openModal({ t: 'add', slot: el.dataset.slot, date: ui.date, tab: 'mine' }); };
  A.addTab = function (el) { var m = ui.modal; m.tab = el.dataset.v; m.sel = null; m.rsel = null; m.cat = null; render(); };
  A.addCat = function (el) { ui.modal.cat = el.dataset.v || null; render(); };
  A.pickFood = function (el) { var m = ui.modal; m.sel = el.dataset.id; m.g = null; m.u = null; m.c = null; m.mo = false; render(); };
  A.unpick = function () { ui.modal.sel = null; ui.modal.rsel = null; render(); };
  A.stepQty = function (el) {
    var m = ui.modal, d = +el.dataset.d;
    if (m.u >= 0 && $('qu')) {
      var c = Math.max(0.5, (parseNum($('qu').value) || 0) + (d > 0 ? 1 : -1));
      $('qu').value = cstr(c); App.I.qtyu($('qu')); return;
    }
    var g = Math.max(0, (parseNum($('qg').value) || 0) + d);
    $('qg').value = g; App.I.qty($('qg'));
  };
  /* Choix de l'unité : grammes ou portion usuelle (œuf, tranche, pot…) ; toucher une ligne de la fiche = 1 unité */
  A.unitPick = function (el) {
    var m = ui.modal, f = P.foodById(S, m.sel), us = unitsOf(f), i = +el.dataset.u, gnow = $('qg') ? (parseNum($('qg').value) || 0) : (m.g || f.pg);
    var det = document.querySelector('.fmicro'); m.mo = !!(det && det.open);
    if (i < 0 || !us[i]) { m.u = -1; m.c = null; m.g = gnow > 0 ? gnow : f.pg; }
    else {
      var c = el.dataset.one ? 1 : Math.max(0.5, Math.round(gnow / us[i].g * 2) / 2);
      m.u = i; m.c = c; m.g = Math.round(c * us[i].g * 10) / 10;
    }
    ui.modalKeep = true; render();
    if (el.dataset.one) { var sh = document.querySelector('.sheet'); if (sh) sh.scrollTop = 0; }
  };
  App.I.fq = function (el) { var m = ui.modal; m.q = el.value; $('frows').innerHTML = foodRowsHtml(m, el.value); };
  App.I.qty = function (el) {
    var f = P.foodById(S, ui.modal.sel), g = parseNum($('qg').value) || 0;
    qtyPaint(P.macrosOf(f, g));
  };
  App.I.qtyu = function (el) {
    var m = ui.modal, f = P.foodById(S, m.sel), un = unitsOf(f)[m.u]; if (!un) return;
    var c = parseNum(el.value); if (!(c >= 0)) c = 0;
    var g = Math.round(c * un.g * 10) / 10; m.c = c; $('qg').value = g;
    var l = $('qul'); if (l) l.textContent = c > 1 ? un.p : un.n;
    qtyPaint(P.macrosOf(f, g));
  };
  A.addEntry = function () {
    var m = ui.modal, f = P.foodById(S, m.sel), g = parseNum($('qg').value);
    if (!(g > 0)) { toast('Quantité invalide'); return; }
    var L = logOf(m.date, true), us = unitsOf(f), un = m.u >= 0 ? us[m.u] : null, en = entryFromFood(f, g, m.slot), c = 0;
    if (un && $('qu')) { c = parseNum($('qu').value); if (c > 0) en.u = { c: c, n: un.n, p: un.p, g: un.g }; }
    L.e.push(en);
    if (!S.prefs.last) S.prefs.last = {};
    S.prefs.last[f.id] = { g: g, u: un && c > 0 ? un.n : null, c: un && c > 0 ? c : null };
    pushRecent(f.id);
    var auto = noteUse(f.id);
    ui.modal = null; commit(); buzz(); toast('Ajouté : ' + f.n + (auto ? ' — ajouté aux favoris' : ''));
  };
  /* Favori automatique : à la 3e utilisation (une seule fois, jamais si exclu) */
  function noteUse(id) {
    var u = S.prefs.use; u[id] = (u[id] || 0) + 1;
    if (u[id] === 3 && !S.prefs.fav[id] && !S.prefs.ex[id]) { S.prefs.fav[id] = 1; return true; }
    return false;
  }
  App.noteUse = noteUse;
  A.favToggle = function (el) {
    var id = el.dataset.id, on = !S.prefs.fav[id];
    if (on) { S.prefs.fav[id] = 1; delete S.prefs.ex[id]; } else delete S.prefs.fav[id];
    Store.save(S);
    if (App.refreshFoods && App.refreshFoods()) return;
    el.classList.toggle('on', on);
  };
  A.exFromAdd = function (el) {
    var id = el.dataset.id, f = P.foodById(S, id);
    S.prefs.ex[id] = 1; delete S.prefs.fav[id];
    ui.modal.sel = null; commit(); toast('« ' + f.n + ' » ne sera plus proposé (annulable dans Mes aliments)');
  };
  A.pickRecipe = function (el) { ui.modal.rsel = el.dataset.id; ui.modal.mult = 1; render(); };
  A.stepMult = function (el) { var m = ui.modal; m.mult = Math.max(0.5, Math.round(((m.mult || 1) + (+el.dataset.d)) * 2) / 2); ui.modalKeep = true; render(); };
  A.addRecipe = function () {
    var m = ui.modal, r = (S.recipes || []).filter(function (x) { return x.id === m.rsel; })[0]; if (!r) return;
    var L = logOf(m.date, true), mult = m.mult || 1, miss = 0;
    r.items.forEach(function (it) {
      if (it.id) {
        var f = P.foodById(S, it.id); if (!f) { miss++; return; }
        L.e.push(entryFromFood(f, it.g * mult, m.slot)); noteUse(f.id);
      } else L.e.push({ n: it.n || 'Aliment', g: 0, k: Math.round((it.k || 0) * mult), p: r1((it.p || 0) * mult), c: r1((it.c || 0) * mult), f: r1((it.f || 0) * mult), s: m.slot });
    });
    ui.modal = null; commit(); toast('Repas ajouté : ' + r.n + (miss ? ' (' + miss + ' aliment(s) introuvable(s))' : ''));
  };
  A.saveMealFromSlot = function (el) {
    var sid = el.dataset.slot, L = logOf(ui.date) || { e: [] }, items = [];
    L.e.forEach(function (e) {
      if (e.s !== sid) return;
      if (e.id && e.g > 0 && P.foodById(S, e.id)) items.push({ id: e.id, g: e.g });
      else items.push({ raw: 1, n: e.n, k: e.k, p: e.p, c: e.c, f: e.f });
    });
    if (!items.length) return;
    App.openModal({ t: 'recipe', id: null, d: { n: '', slot: ({ b: 'b', s: 's', s2: 's' })[sid] || 'm', items: items, plan: false }, from: 'slot' });
  };
  A.addQuick = function () {
    var m = ui.modal, k = parseNum($('qk').value), p = parseNum($('qpp').value) || 0, c = parseNum($('qc').value) || 0, f = parseNum($('qf').value) || 0;
    if (!(k > 0)) k = 4 * p + 4 * c + 9 * f;
    if (!(k > 0)) { toast('Indiquez des calories ou des macros'); return; }
    logOf(m.date, true).e.push({ n: ($('qn').value || '').trim() || 'Saisie rapide', g: 0, k: Math.round(k), p: r1(p), c: r1(c), f: r1(f), s: m.slot });
    ui.modal = null; commit(); toast('Ajouté');
  };
  A.editEntry = function (el) { openModal({ t: 'edit', date: ui.date, i: +el.dataset.i }); };
  A.delEntry = function () {
    var m = ui.modal, date = m.date, idx = m.i, e = logOf(date).e.splice(idx, 1)[0];
    ui.modal = null; commit();
    if (e) toast('Aliment supprimé', function () { var L2 = logOf(date, true); L2.e.splice(Math.min(idx, L2.e.length), 0, e); commit(); });
  };
  A.undo = function () {
    var f = ui.toastUndo; ui.toast = null; ui.toastUndo = null; clearTimeout(App._tt);
    var t = document.querySelector('.toast'); if (t) t.remove();
    if (f) { buzz(10); f(); }
  };
  App.I.editu = function (el) {
    var m = ui.modal, e = (logOf(m.date) || { e: [] }).e[m.i], c = parseNum(el.value); if (!e || !e.u || !(c >= 0)) return;
    $('eg').value = Math.round(c * e.u.g * 10) / 10;
  };
  App.I.editg = function (el) {
    var m = ui.modal, e = (logOf(m.date) || { e: [] }).e[m.i], g = parseNum(el.value); if (!e || !e.u || !(g >= 0)) return;
    $('eu').value = cstr(r1(g / e.u.g));
  };
  A.saveEntry = function () {
    var m = ui.modal, e = logOf(m.date).e[m.i], g = parseNum($('eg').value);
    if (!(g > 0)) { toast('Quantité invalide'); return; }
    var r = g / e.g, gch = Math.round(g) !== e.g; e.k = Math.round(e.k * r); e.p = r1(e.p * r); e.c = r1(e.c * r); e.f = r1(e.f * r); e.g = Math.round(g);
    if (e.u && gch) { var uc = r1(g / e.u.g); if (uc > 0) e.u.c = uc; else delete e.u; }
    if (e.m) e.m = e.m.map(function (v) { return Math.round(v * r * 10) / 10; });
    ui.modal = null; commit();
  };
  A.copyYesterday = function () {
    var y = logOf(E.add(ui.date, -1));
    if (!y || !y.e.length) { toast('Rien à copier hier'); return; }
    var L = logOf(ui.date, true);
    y.e.forEach(function (e) { L.e.push(JSON.parse(JSON.stringify(e))); });
    commit(); toast('Journée d’hier copiée');
  };
  A.openDay = function () { openModal({ t: 'day', date: ui.date }); };
  A.setDayType = function (el) {
    var L = logOf(ui.date, true), v = el.dataset.v;
    if (v === 'auto') delete L.type; else L.type = v;
    ui.modal = null; commit();
  };
  A.toggleSkip = function () { var L = logOf(ui.date, true); L.skip = !L.skip; if (!L.skip) delete L.skip; ui.modalKeep = true; render(); save(); };
  A.openResto = function () { openModal({ t: 'resto', date: ui.date, slot: 'd', size: 1 }); };
  A.openRestoPlan = function (el) { openModal({ t: 'resto', plan: true, date: el.dataset.date, slot: 'd', size: 1 }); };
  A.restoSlot = function (el) { ui.modal.slot = el.dataset.s; ui.modalKeep = true; render(); };
  A.restoSize = function (el) { ui.modal.size = +el.dataset.v; ui.modalKeep = true; render(); };
  function applyResto(m, r) {
    if (m.plan) {
      var L = logOf(m.date, true); L.restoPlan = { slot: m.slot, k: Math.round(r.k), p: Math.round(r.p), c: Math.round(r.c), f: Math.round(r.f), n: r.n };
      if (S.plan && S.plan.week === E.mondayOf(m.date)) {
        var i = E.weekday(m.date); S.plan.days[i] = P.generateDay(S, m.date, S.plan.seed, i);
      }
      ui.modal = null; commit(); toast('Resto planifié — plan du jour recalculé');
    } else {
      var L2 = logOf(m.date, true);
      L2.e.push({ n: 'Restaurant — ' + r.n, g: 0, k: Math.round(r.k), p: r1(r.p), c: r1(r.c), f: r1(r.f), s: m.slot, x: 1 });
      L2.resto = true;
      ui.modal = null; commit(); toast('Repas restaurant ajouté');
    }
  }
  A.pickResto = function (el) {
    var m = ui.modal, r = RESTO[+el.dataset.i], s = m.size;
    applyResto(m, { n: r.n, k: r.k * s, p: r.p * s, c: r.c * s, f: r.f * s });
  };
  A.pickRestoCustom = function () {
    var k = parseNum($('rk').value), p = parseNum($('rp').value) || 0, c = parseNum($('rc').value) || 0, f = parseNum($('rf').value) || 0;
    if (!(k > 0)) k = 4 * p + 4 * c + 9 * f;
    if (!(k > 0)) { toast('Indiquez au moins les calories'); return; }
    if (!p && !c && !f) { p = k * 0.2 / 4; c = k * 0.45 / 4; f = k * 0.35 / 9; }
    applyResto(ui.modal, { n: 'estimation perso', k: k, p: p, c: c, f: f });
  };
  A.clearRestoPlan = function (el) {
    var d = el.dataset.date, L = logOf(d); if (L) delete L.restoPlan;
    if (S.plan && S.plan.week === E.mondayOf(d)) { var i = E.weekday(d); S.plan.days[i] = P.generateDay(S, d, S.plan.seed, i); }
    commit();
  };


  /* Glisser à gauche / à droite : jour suivant / précédent (Accueil et Repas) */
  var swp = null;
  document.addEventListener('touchstart', function (e) {
    swp = null;
    if (e.touches.length !== 1 || ui.modal || ui.splash || ui.app !== 'cal' || !S.onboarded || document.getElementById('wrap') || ui.sub || (ui.tab !== 'today' && ui.tab !== 'meals')) return;
    var t = e.target, p = e.touches[0];
    if (p.clientX < 28 || p.clientX > window.innerWidth - 28) return;
    if (t && t.closest && t.closest('input, textarea, select, svg.scrubbable, .tabbar, .seg, .rchips')) return;
    swp = { x: p.clientX, y: p.clientY, t: Date.now() };
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!swp) return;
    var p = e.changedTouches[0], dx = p.clientX - swp.x, dy = p.clientY - swp.y, dt = Date.now() - swp.t; swp = null;
    if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(dy) * 2.2 && dt < 650) { buzz(6); (dx < 0 ? A.nextDay : A.prevDay)(); }
  }, { passive: true });
  /* Clavier (ordinateur) : n = ajouter, ← → = changer de jour, / = rechercher, Échap = fermer */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || ui.splash || ui.app !== 'cal' || !S.onboarded || document.getElementById('wrap')) return;
    var a = document.activeElement, typing = a && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
    if (e.key === 'Escape') { if (ui.modal && ui.modal.t !== 'scan') { e.preventDefault(); closeModal(); } return; }
    if (typing || ui.modal) return;
    var main = !ui.sub && (ui.tab === 'today' || ui.tab === 'meals');
    if (e.key === 'n' || e.key === '+') { e.preventDefault(); A.fab(); }
    else if (e.key === 'ArrowLeft' && main) { e.preventDefault(); A.prevDay(); }
    else if (e.key === 'ArrowRight' && main) { e.preventDefault(); A.nextDay(); }
    else if (e.key === '/') { e.preventDefault(); ui.tab = 'meals'; ui.sub = null; render(); var q = $('jq'); if (q) q.focus(); }
  });

  /* Délégation d'événements */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-a]'); if (!el) return;
    var fn = A[el.dataset.a]; if (fn) fn(el, e);
  });
  document.addEventListener('input', function (e) {
    var el = e.target; if (el.dataset && el.dataset.i && App.I[el.dataset.i]) App.I[el.dataset.i](el, e);
  });
  document.addEventListener('change', function (e) {
    var el = e.target; if (el.dataset && el.dataset.c && App.I[el.dataset.c]) App.I[el.dataset.c](el, e);
  });
})();
