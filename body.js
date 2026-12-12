/* CalTracker — photos de progression : stockées uniquement sur l'appareil (IndexedDB), jamais envoyées. */
(function () {
  'use strict';
  var DB = 'caltracker-photos', ST = 'photos', db = null;
  function open() {
    return new Promise(function (res, rej) {
      if (db) return res(db);
      if (!window.indexedDB) return rej(new Error('IndexedDB indisponible'));
      var rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore(ST, { keyPath: 'id' }); };
      rq.onsuccess = function () { db = rq.result; res(db); };
      rq.onerror = function () { rej(rq.error); };
    });
  }
  function tx(mode, fn) {
    return open().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(ST, mode), st = t.objectStore(ST), out = fn(st);
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : undefined); };
        t.onerror = t.onabort = function () { rej(t.error); };
      });
    });
  }
  /* Réduit la photo (≈1000 px, JPEG) pour économiser la place */
  function compress(file, max) {
    max = max || 1000;
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Image illisible')); };
      img.src = url;
    });
  }
  window.Body = {
    compress: compress,
    all: function () { return tx('readonly', function (s) { return s.getAll(); }).then(function (a) { return (a || []).sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : y.t - x.t; }); }); },
    add: function (p) { return tx('readwrite', function (s) { return s.put(p); }); },
    del: function (id) { return tx('readwrite', function (s) { return s.delete(id); }); },
    clear: function () { return tx('readwrite', function (s) { return s.clear(); }); }
  };
})();
