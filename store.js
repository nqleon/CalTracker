/* Stockage local (localStorage) + export / import. Aucune donnée ne quitte l'appareil. */
(function (root) {
  'use strict';
  var KEY = 'muscu-nutri-v1';
  var mem = null;

  function defaultState() {
    return {
      v: 1,
      onboarded: false,
      profile: { sex: 'm', age: 30, height: 178, weight0: 80, activity: 1.55, bf: null, goalWeight: null, pG: 176, fG: 64, pWeight: 80, meals: 4, repeat: 1 },
      phase: { type: 'cut', start: null, rate: 0.6, weeks: null, returnTo: null, step: 150, goal: 'maintain', rampKcal: null },
      targets: { kcal: 2200, tdee: 2700, tdeeSrc: 'formule', updated: null },
      special: { restDays: [], restCut: 8, refeedOn: false, refeedDay: 5 },
      weights: {},
      foods: JSON.parse(JSON.stringify(root.FOODS_DEFAULT || [])),
      log: {},
      recents: [],
      plan: null,
      grocery: { checked: {}, extra: [] },
      history: [],
      settings: { auto: true, lastExport: null, theme: 'auto' }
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

  function migrate(s) {
    var d = defaultState();
    var st = merge(d, s);
    st.v = 1;
    if (!Array.isArray(st.foods) || !st.foods.length) st.foods = d.foods;
    if (!st.log || typeof st.log !== 'object') st.log = {};
    if (!st.weights || typeof st.weights !== 'object') st.weights = {};
    if (!Array.isArray(st.history)) st.history = [];
    if (!Array.isArray(st.recents)) st.recents = [];
    return st;
  }

  function load() {
    var raw = null;
    try { raw = root.localStorage.getItem(KEY); } catch (e) { raw = mem; }
    if (!raw) return defaultState();
    try { return migrate(JSON.parse(raw)); } catch (e) { return defaultState(); }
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
    return { app: 'muscu-nutri', version: 1, exportedAt: new Date().toISOString(), data: state };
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

  root.Store = { defaultState: defaultState, load: load, save: save, flush: flush, exportObject: exportObject, importObject: importObject, csvWeights: csvWeights, csvLog: csvLog, KEY: KEY };
})(window);
