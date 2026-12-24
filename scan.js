/* CalTracker — scan de code-barres (Open Food Facts). Module autonome, chargé après app2.js. */
(function () {
  'use strict';
  var App = window.App; if (!App) return;
  var E = App.E, P = App.P, S = App.S, ui = App.ui, A = App.A, M = App.M, V = App.V;
  var esc = App.esc, $ = App.$, parseNum = App.parseNum, toast = App.toast;
  var scan = { stream: null, reader: null, raf: 0, timer: 0, busy: false, ctx: null, det: null };

  /* styles propres au scanner */
  var st = document.createElement('style');
  st.textContent = '.scanbox{position:relative;background:#000;border-radius:16px;overflow:hidden;aspect-ratio:4/3;margin-bottom:10px}' +
    '.scanbox video{width:100%;height:100%;object-fit:cover;display:block}' +
    '.scanbox .ret{position:absolute;left:12%;right:12%;top:30%;bottom:30%;border:2px solid #fff;border-radius:12px;box-shadow:0 0 0 999px rgba(0,0,0,.35)}' +
    '.scanbox .ret i{position:absolute;left:6%;right:6%;top:50%;height:2px;background:#ff4d4d;animation:scl 1.6s ease-in-out infinite alternate}' +
    '@keyframes scl{from{top:18%}to{top:82%}}';
  document.head.appendChild(st);

  function setStatus(msg) { var el = $('scs'); if (el) el.textContent = msg; }

  function stop() {
    cancelAnimationFrame(scan.raf); clearInterval(scan.timer);
    if (scan.reader) { try { scan.reader.reset(); } catch (e) {} scan.reader = null; }
    if (scan.stream) { scan.stream.getTracks().forEach(function (t) { t.stop(); }); scan.stream = null; }
    var v = $('scv'); if (v) v.srcObject = null;
    scan.det = null; scan.busy = false;
  }

  function loadZX() {
    return new Promise(function (res, rej) {
      if (window.ZXing) return res();
      var s = document.createElement('script'); s.src = 'zxing.min.js';
      s.onload = res; s.onerror = function () { rej(new Error('zxing')); };
      document.head.appendChild(s);
    });
  }

  function fail(err) {
    stop();
    var n = err && err.name;
    setStatus(n === 'NotAllowedError' || n === 'SecurityError'
      ? 'Accès à la caméra refusé. Autorisez-la dans les réglages du navigateur, ou saisissez le code ci-dessous.'
      : 'Caméra indisponible. Saisissez le code à la main ci-dessous.');
  }

  function startScan() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { setStatus('Caméra indisponible ici. Saisissez le code à la main.'); return; }
    setStatus('Démarrage de la caméra…');
    scan.timer = setInterval(function () { if (!$('scv')) stop(); }, 400); // coupe la caméra si la fenêtre est fermée
    var nativeOk = ('BarcodeDetector' in window && BarcodeDetector.getSupportedFormats)
      ? BarcodeDetector.getSupportedFormats().then(function (f) { return f.indexOf('ean_13') >= 0; }) : Promise.resolve(false);
    nativeOk.then(function (ok) { return ok ? startNative() : startZX(); }).catch(fail);
  }

  function constraints() { return { audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }; }

  /* Flux caméra commun : une boucle décode une image toutes les ~150 ms (détecteur natif ou ZXing). */
  function startStream(makeDecoder) {
    return navigator.mediaDevices.getUserMedia(constraints()).then(function (stream) {
      var v = $('scv');
      if (!v) { stream.getTracks().forEach(function (t) { t.stop(); }); return; }
      scan.stream = stream; v.srcObject = stream;
      return v.play().catch(function () {}).then(function () { return makeDecoder(); }).then(function (decode) {
        scan.det = decode;
        setStatus('Placez le code-barres dans le cadre.');
        (function loop() {
          if (!scan.det) return;
          var vv = $('scv');
          if (!vv) return;
          Promise.resolve(vv.videoWidth ? decode(vv) : null).then(function (code) { if (code) found(code); }).catch(function () {})
            .then(function () { if (scan.det) scan.raf = setTimeout(loop, 150); });
        })();
      });
    });
  }

  function startNative() {
    return startStream(function () {
      var det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
      return function (v) { return det.detect(v).then(function (r) { return r.length ? r[0].rawValue : null; }); };
    });
  }

  function startZX() {
    return loadZX().then(function () {
      return startStream(function () {
        var Z = window.ZXing, hints = new Map(), mfr = new Z.MultiFormatReader(), cv = document.createElement('canvas');
        hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
        hints.set(Z.DecodeHintType.TRY_HARDER, true);
        mfr.setHints(hints);
        return function (v) {
          var w = v.videoWidth, h = v.videoHeight;
          if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
          cv.getContext('2d').drawImage(v, 0, 0, w, h);
          try {
            var bmp = new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(cv)));
            return mfr.decodeWithState(bmp).getText();
          } catch (e) { return null; }
        };
      });
    });
  }

  function found(code) {
    code = String(code || '').replace(/\D/g, '');
    if (scan.busy) return;
    if (!/^\d{8,14}$/.test(code)) { setStatus('Code non valide, réessayez.'); return; }
    scan.busy = true; stop(); scan.busy = true;
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
    lookup(code);
  }

  function same(a, b) { return String(a).replace(/^0+/, '') === String(b).replace(/^0+/, ''); }

  function lookup(code) {
    var loc = S.foods.filter(function (f) { return f.bc && same(f.bc, code); })[0];
    var ctx = scan.ctx;
    if (loc) {
      if (ctx) App.openModal({ t: 'add', slot: ctx.slot, date: ctx.date, tab: 'mine', sel: loc.id });
      else { ui.modal = null; App.commit(); toast('Déjà dans vos aliments : ' + loc.n); }
      return;
    }
    setStatus('Recherche du produit…');
    if (navigator.onLine === false) return openForm(code, null, 'Pas de connexion : saisissez les valeurs de l’emballage (elles seront gardées pour la prochaine fois).');
    var ctl = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
    fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=code,product_name,product_name_fr,brands,nutriments,serving_quantity', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(to); if (j && j.status === 1 && j.product) openForm(code, j.product); else openForm(code, null, 'Produit absent d’Open Food Facts : saisissez les valeurs de l’emballage.'); })
      .catch(function () { clearTimeout(to); openForm(code, null, 'Recherche impossible (réseau) : saisissez les valeurs de l’emballage.'); });
  }

  function num100(n, k) { var v = n[k + '_100g']; v = typeof v === 'number' ? v : parseFloat(v); return isFinite(v) ? v : null; }
  function openForm(code, prod, msg) {
    var f = { n: '', s: 'au', r: 'C', k: '', p: '', c: '', f: '', pg: 100, sl: 'bms', bc: code };
    if (prod) {
      var n = prod.nutriments || {}, k = num100(n, 'energy-kcal');
      if (k == null) { var kj = num100(n, 'energy'); if (kj != null) k = kj / 4.184; }
      var p = num100(n, 'proteins'), c = num100(n, 'carbohydrates'), l = num100(n, 'fat');
      var name = String(prod.product_name_fr || prod.product_name || '').trim();
      var brand = String(prod.brands || '').split(',')[0].trim();
      if (brand && name.toLowerCase().indexOf(brand.toLowerCase()) < 0) name = name ? name + ' (' + brand + ')' : brand;
      f.n = name;
      // micronutriments (Open Food Facts : g pour 100 g -> mg / µg)
      var gm = function (k, mul) { var v = num100(n, k); return v != null ? Math.round(v * mul * 10) / 10 : 0; };
      var sod = num100(n, 'sodium'); if (sod == null) { var sa = num100(n, 'salt'); sod = sa != null ? sa / 2.5 : null; }
      var mi = [gm('fiber', 1), sod != null ? Math.round(sod * 1000) : 0, gm('calcium', 1000), gm('iron', 1000), gm('magnesium', 1000), gm('potassium', 1000), gm('zinc', 1000), gm('vitamin-c', 1000), gm('vitamin-d', 1e6), gm('vitamin-b12', 1e6), gm('vitamin-a', 1e6)];
      f.mi = mi; f.fi = mi[0]; f.na = mi[1];
      f.k = k != null ? Math.round(k) : ''; f.p = p != null ? p : ''; f.c = c != null ? c : ''; f.f = l != null ? l : '';
      var sq = parseNum(prod.serving_quantity); if (sq > 0 && sq <= 500) f.pg = Math.round(sq);
      var pp = p || 0, cc = c || 0, ff = l || 0;
      f.r = ff >= 30 ? 'F' : (pp >= 15 && pp * 4 >= cc * 4 * 0.5 && pp >= cc * 0.6 ? 'P' : (cc >= 15 ? 'C' : (cc >= 4 ? 'R' : 'V')));
    }
    App.openModal({ t: 'food', id: null, f: f, src: prod ? 'off' : 'none', msg: msg || '', fromScan: true });
  }

  /* Modale de scan */
  M.scan = function () {
    return '<h2>Scanner un code-barres</h2>' +
      '<div class="scanbox"><video id="scv" playsinline muted autoplay></video><div class="ret"><i></i></div></div>' +
      '<p id="scs" class="small muted center">Démarrage de la caméra…</p>' +
      '<div class="row"><input id="scm" type="text" inputmode="numeric" placeholder="ou saisissez le code (EAN)" class="grow"><button class="btn" data-a="scanManual">Chercher</button></div>' +
      '<p class="tiny muted mt-s">Le produit est recherché dans Open Food Facts (connexion requise la 1re fois), puis gardé dans vos aliments pour fonctionner hors ligne.</p>' +
      '<button class="btn block mt" data-a="closeModal">Annuler</button>';
  };
  A.openScan = function () {
    var m = ui.modal; scan.ctx = (m && m.t === 'add') ? { slot: m.slot, date: m.date } : null;
    scan.busy = false; App.openModal({ t: 'scan' }); setTimeout(startScan, 60);
  };
  A.scanManual = function () { scan.busy = false; found($('scm').value); };

  /* Bandeau dans le formulaire d'aliment */
  var origFood = M.food;
  M.food = function (m) {
    var h = origFood(m);
    if (m.src === 'off') h = h.replace('</h2>', '</h2><div class="banner"><div class="grow">Valeurs importées d’Open Food Facts (pour 100 g). Comparez-les avec l’emballage, choisissez le rayon et le rôle, puis enregistrez.</div></div>');
    else if (m.src === 'none') h = h.replace('</h2>', '</h2><div class="banner warn"><div class="grow">' + esc(m.msg || '') + '</div></div>');
    return h;
  };
  var origSave = A.saveFood;
  A.saveFood = function () {
    var m = ui.modal, bc = m && m.f && m.f.bc, isNew = m && !m.id, n0 = S.custom.length;
    origSave();
    if (isNew && bc && S.custom.length > n0) {
      var nf = S.custom[S.custom.length - 1]; nf.bc = bc; Store.rebuildFoods(S); App.save();
      if (scan.ctx) { var c = scan.ctx; scan.ctx = null; App.openModal({ t: 'add', slot: c.slot, date: c.date, tab: 'mine', sel: nf.id }); }
    }
  };

  /* Boutons d'accès */
  var origAdd = M.add;
  M.add = function (m) {
    var h = origAdd(m);
    if (!m.sel) h = h.replace('</h2>', '</h2><button class="btn block mb" data-a="openScan"><span class="bi">' + (window.Icons ? window.Icons('scan-barcode') : '') + '</span>Scanner un code-barres</button>');
    return h;
  };
  var origFoods = V.foods;
  V.foods = function () {
    return origFoods().replace('</p>', '</p><button class="btn block mb" data-a="openScan"><span class="bi">' + (window.Icons ? window.Icons('scan-barcode') : '') + '</span>Scanner un code-barres</button>');
  };

  /* Fermeture d'une fenêtre en la faisant glisser vers le bas (poignée ou titre).
     Événements tactiles (iPhone) + souris ; le fond est verrouillé tant qu'une fenêtre est ouverte. */
  var sw = document.createElement('style');
  sw.textContent = '.sheet .grab{position:relative;touch-action:none;cursor:grab}' +
    '.sheet .grab::after{content:"";position:absolute;left:-16px;right:-16px;top:-10px;bottom:-24px}' +
    '.sheet > h2{touch-action:none;user-select:none;-webkit-user-select:none}' +
    '.sheet{overscroll-behavior:contain;-webkit-overflow-scrolling:touch}' +
    'body.modal-open #view{overflow:hidden !important}';
  document.head.appendChild(sw);
  new MutationObserver(function () { document.body.classList.toggle('modal-open', !!document.querySelector('.sheet-bg')); })
    .observe($('app'), { childList: true });

  var drag = null;
  function handleOf(t) { return t && t.closest ? t.closest('.sheet .grab, .sheet > h2') : null; }
  function startDrag(h, y, id) {
    var sheet = h.closest('.sheet'); if (!sheet) return;
    drag = { y0: y, t0: Date.now(), dy: 0, sheet: sheet, bg: sheet.parentNode, id: id };
    sheet.style.animation = 'none'; sheet.style.transition = 'none';
  }
  function moveDrag(y) {
    drag.dy = Math.max(0, y - drag.y0);
    drag.sheet.style.transform = 'translateY(' + drag.dy + 'px)';
    drag.bg.style.background = 'rgba(10,16,13,' + Math.max(0.1, 0.5 - drag.dy / 700) + ')';
  }
  function endDrag() {
    if (!drag) return;
    var d = drag; drag = null;
    var v = d.dy / Math.max(1, Date.now() - d.t0);
    if (d.dy > 100 || (d.dy > 35 && v > 0.5)) {
      d.sheet.style.transition = 'transform .18s ease-in';
      d.sheet.style.transform = 'translateY(105%)';
      d.bg.style.transition = 'background .18s'; d.bg.style.background = 'rgba(10,16,13,0)';
      setTimeout(App.closeModal, 180);
    } else {
      d.sheet.style.transition = 'transform .15s ease-out'; d.sheet.style.transform = '';
      d.bg.style.background = '';
    }
  }
  /* tactile */
  document.addEventListener('touchstart', function (e) {
    var h = handleOf(e.target); if (!h || e.touches.length !== 1) return;
    startDrag(h, e.touches[0].clientY, 'touch');
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!drag || drag.id !== 'touch') return;
    e.preventDefault(); moveDrag(e.touches[0].clientY);
  }, { passive: false });
  document.addEventListener('touchend', function () { if (drag && drag.id === 'touch') endDrag(); });
  document.addEventListener('touchcancel', function () { if (drag && drag.id === 'touch') endDrag(); });
  /* souris */
  document.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse') return;
    var h = handleOf(e.target); if (!h) return;
    startDrag(h, e.clientY, 'mouse');
  });
  document.addEventListener('pointermove', function (e) { if (drag && drag.id === 'mouse') moveDrag(e.clientY); });
  document.addEventListener('pointerup', function () { if (drag && drag.id === 'mouse') endDrag(); });

  /* À la mise à jour de l'application, recharge une seule fois quand le nouveau service worker prend la main. */
  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloaded) return; reloaded = true; location.reload(); });
  }
  App.render();
})();
