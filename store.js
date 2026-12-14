/* Stockage local (localStorage) + export / import. Aucune donnée ne quitte l'appareil. */
(function (root) {
  'use strict';
  var KEY = 'muscu-nutri-v1';
  var mem = null;

  function defaultState() {
    return {
      v: 2,
      onboarded: false,
      profile: { sex: 'm', age: 30, height: 178, weight0: 80, activity: 1.55, bf: null, goalWeight: null, pG: 176, fG: 64, pWeight: 80, meals: 4, repeat: 1, stepGoal: 8000 },
      phase: { type: 'cut', start: null, rate: 0.6, weeks: null, returnTo: null, step: 150, goal: 'maintain', rampKcal: null },
      targets: { kcal: 2200, tdee: 2700, tdeeSrc: 'formule', updated: null },
      special: { restDays: [], restCut: 8, refeedOn: false, refeedDay: 5 },
      weights: {},
      body: {},
      steps: {},
      water: {},
      custom: [],
      prefs: { fav: {}, ex: {}, use: {}, last: {} },
      diet: {},
      recipes: [],
      savedPlans: [],
      log: {},
      recents: [],
      plan: null,
      grocery: { checked: {}, extra: [] },
      history: [],
      settings: { auto: true, lastExport: null, theme: 'auto', remind: true, bodyEvery: 14, waterGoal: 2000 }
    };
  }

  function merge(def, src) {
    if (src === null || typeof src !== 'object' || Array.isArray(src)) return src;
    var out = Array.isArray(def) ? [] : {};
    var k;
    for (k in def) if (Object.prototype.hasOwnProperty.call(def, k)) out[k] = def[k];
    for (k in src) if (Object.prototype.hasOwnProperty.call(src, k)) {
      out[k] = (def && def[k] && typeof def[k] === 'object' && !Array.isArray(def[k]) && typeof src[k] === 'object' && src[k] !== null)
        ? merge(def[k], src[k]) : src[k];
    }
    return out;
  }

  function norm(x) { return String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }

  /* Base intégrée (lecture seule) + aliments personnels / modifiés. 'foods' n'est jamais enregistré : reconstruit au chargement. */
  function rebuildFoods(S) {
    var arr = [], by = {};
    (root.FOODS_BASE || []).forEach(function (f) { var o = {}; for (var k in f) o[k] = f[k]; o._n = norm(f.n); if (root.MICRO && root.MICRO[f.id]) o.mi = root.MICRO[f.id]; arr.push(o); by[o.id] = o; });
    (S.custom || []).forEach(function (c) {
      var o = {}; for (var k in c) o[k] = c[k]; o._n = norm(c.n); o.cu = 1; if (!o.mi && root.MICRO && root.MICRO[o.id]) o.mi = root.MICRO[o.id];
      if (by[o.id]) { o.ov = 1; arr[arr.indexOf(by[o.id])] = o; } else arr.push(o);
      by[o.id] = o;
    });
    Object.defineProperty(arr, '_by', { value: by, enumerable: false, configurable: true, writable: true });
    Object.defineProperty(S, 'foods', { value: arr, enumerable: false, configurable: true, writable: true });
    return arr;
  }

  /* vrai si l'utilisateur a clairement modifié un aliment de la base (et pas un simple arrondi) */
  function sameFood(a, b) { return Math.abs(a.k - b.k) <= 0.12 * b.k + 10 && Math.abs(a.p - b.p) <= 3 && Math.abs(a.c - b.c) <= 5 && Math.abs(a.f - b.f) <= 3; }

  function migrate(s) {
    var d = defaultState();
    var legacy = Array.isArray(s.foods) ? s.foods : null;
    var st = merge(d, s);
    delete st.foods;
    if (!s.v || s.v < 2) {
      // v1 : liste d'aliments cochés dans l'état -> favoris + aliments personnels
      st.custom = []; st.prefs = { fav: {}, ex: {}, use: {} };
      var baseBy = {}; (root.FOODS_BASE || []).forEach(function (f) { baseBy[f.id] = f; });
      (legacy || []).forEach(function (f) {
        if (!f || !f.id) return;
        var isCustom = String(f.id).indexOf('c_') === 0, b = baseBy[f.id];
        if (isCustom || (b && !sameFood(f, b)) || (!b && !isCustom)) {
          var o = { id: f.id, n: f.n, s: f.s, r: f.r, k: f.k, p: f.p, c: f.c, f: f.f, pg: f.pg, sl: f.sl || 'm' };
          if (f.pc) { o.pc = f.pc; o.pn = f.pn || 'pièce'; }
          if (f.bc) o.bc = f.bc;
          if (b && b.t) o.t = b.t;
          st.custom.push(o);
        }
        if (f.en) st.prefs.fav[f.id] = 1;
      });
    }
    st.v = 2;
    if (!Array.isArray(st.custom)) st.custom = [];
    if (!st.prefs || typeof st.prefs !== 'object') st.prefs = { fav: {}, ex: {}, use: {} };
    ['fav', 'ex', 'use', 'last'].forEach(function (k) { if (!st.prefs[k] || typeof st.prefs[k] !== 'object') st.prefs[k] = {}; });
    if (!st.body || typeof st.body !== 'object') st.body = {};
    if (!st.steps || typeof st.steps !== 'object') st.steps = {};
    if (!st.diet || typeof st.diet !== 'object') st.diet = {};
    if (!Array.isArray(st.recipes)) st.recipes = [];
    if (!Array.isArray(st.savedPlans)) st.savedPlans = [];
    if (!st.log || typeof st.log !== 'object') st.log = {};
    if (!st.weights || typeof st.weights !== 'object') st.weights = {};
    if (!Array.isArray(st.history)) st.history = [];
    if (!Array.isArray(st.recents)) st.recents = [];
    rebuildFoods(st);
    return st;
  }

  function load() {
    var raw = null;
    try { raw = root.localStorage.getItem(KEY); } catch (e) { raw = mem; }
    if (!raw) { var ds = defaultState(); rebuildFoods(ds); return ds; }
    try { return migrate(JSON.parse(raw)); } catch (e) { var d2 = defaultState(); rebuildFoods(d2); return d2; }
  }

  var timer = null, pending = null;
  function writeNow(state) {
    var s = JSON.stringify(state);
    try { root.localStorage.setItem(KEY, s); mem = null; } catch (e) { mem = s; }
  }
  function save(state) {
    pending = state;
    if (timer) return;
    timer = setTimeout(function () { timer = null; if (pending) writeNow(pending); }, 150);
  }
  function flush() { if (timer) { clearTimeout(timer); timer = null; } if (pending) writeNow(pending); }
  if (typeof root.addEventListener === 'function') {
    root.addEventListener('pagehide', flush);
    root.addEventListener('visibilitychange', function () { if (root.document && root.document.visibilityState === 'hidden') flush(); });
  }

  function exportObject(state) {
    return { app: 'muscu-nutri', version: 2, exportedAt: new Date().toISOString(), data: state };
  }

  function importObject(obj) {
    if (!obj || obj.app !== 'muscu-nutri' || !obj.data) throw new Error('Ce fichier n’est pas une sauvegarde de cette application.');
    var d = obj.data;
    if (typeof d !== 'object' || !d.profile || !d.weights || !d.log) throw new Error('Sauvegarde incomplète ou corrompue.');
    return migrate(d);
  }

  function csvWeights(state) {
    var rows = ['date;poids_kg;tendance_kg'];
    var ser = root.Engine.trendSeries(state.weights);
    ser.forEach(function (p) { rows.push(p.d + ';' + p.w.toFixed(1).replace('.', ',') + ';' + p.t.toFixed(2).replace('.', ',')); });
    return rows.join('\n');
  }
  function csvLog(state) {
    var rows = ['date;repas;aliment;quantite_g;kcal;proteines_g;glucides_g;lipides_g'];
    Object.keys(state.log).sort().forEach(function (d) {
      (state.log[d].e || []).forEach(function (e) {
        rows.push([d, e.s, '"' + String(e.n).replace(/"/g, '""') + '"', e.g || '', Math.round(e.k), e.p.toFixed(1).replace('.', ','), e.c.toFixed(1).replace('.', ','), e.f.toFixed(1).replace('.', ',')].join(';'));
      });
    });
    return rows.join('\n');
  }

  root.Store = { defaultState: defaultState, load: load, save: save, flush: flush, exportObject: exportObject, rebuildFoods: rebuildFoods, norm: norm, importObject: importObject, csvWeights: csvWeights, csvLog: csvLog, KEY: KEY };
})(window);
