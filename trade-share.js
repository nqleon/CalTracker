/* CalTracker — Journal de trading : import/export CSV, sauvegarde complète, images à partager */
(function () {
  'use strict';
  var App = window.App, Tx = App && App.Trade; if (!Tx) return;
  var C = Tx.C, D = C.D, DB = Tx.DB, tx = Tx.tx, A = App.A, I = App.I, esc = App.esc, Ic = window.Icons, Img = Tx.Img, RENDER = Tx.RENDER;
  var money = Tx.money, rfmt = Tx.rfmt, pct = Tx.pct, nfmt = Tx.nfmt, dLong = Tx.dLong;
  var head = function (c, t) { return '<div class="tx-sh-hd"><div class="grow"><span class="tx-cap">' + c + '</span><h2>' + t + '</h2></div><button class="iconbtn" data-a="trShClose" aria-label="Fermer">' + Ic('x') + '</button></div>'; };
  var stamp = function () { return D.today(); };
  function download(name, text, type) {
    var b = new Blob([text], { type: type + ';charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function readText(file) { return file.text ? file.text() : new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsText(file); }); }
  var fin = function () { var inp = document.getElementById('txfile'); return inp || (function () { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'txfile'; inp.hidden = true; document.body.appendChild(inp); return inp; })(); };
  function pick(accept, cb) { var i = fin(); i.accept = accept; i.value = ''; i.onchange = function () { var f = i.files && i.files[0]; i.value = ''; if (f) cb(f); }; i.click(); }

  /* ---------- CSV ---------- */
  A.trCsv = function () { Tx.openSheet({ k: 'csv', bg: true }); };
  RENDER.csv = function () {
    var fc = C.filterCount(DB.settings.filters), n = Tx.filtered().length;
    return head('Journal', 'Fichiers CSV') + '<p class="small muted">Importez l’export de votre courtier (colonnes reconnues : symbole, date, sens, P&amp;L, taille, prix…) ou exportez vos trades pour un tableur.</p>' +
      '<button class="srow" data-a="trCsvPick"><span class="si2">' + Ic('upload') + '</span><span class="grow">Importer un fichier CSV</span><span class="go">' + Ic('chevron-right') + '</span></button>' +
      '<button class="srow" data-a="trCsvExp"><span class="si2">' + Ic('download') + '</span><span class="grow">Exporter les trades affichés</span><span class="sv muted">' + n + (fc ? ' (filtrés)' : '') + '</span><span class="go">' + Ic('chevron-right') + '</span></button>' +
      '<button class="srow" data-a="trCsvAll"><span class="si2">' + Ic('download') + '</span><span class="grow">Exporter tous les trades</span><span class="sv muted">' + DB.trades.length + '</span><span class="go">' + Ic('chevron-right') + '</span></button>';
  };
  A.trCsvExp = function () { if (!Tx.filtered().length) { App.toast('Aucun trade à exporter'); return; } download('trades-' + stamp() + '.csv', C.toCSV(Tx.filtered(), DB.accounts), 'text/csv'); };
  A.trCsvAll = function () { if (!DB.trades.length) { App.toast('Aucun trade à exporter'); return; } download('trades-' + stamp() + '.csv', C.toCSV(DB.trades, DB.accounts), 'text/csv'); };
  A.trCsvPick = function () {
    pick('.csv,.tsv,.txt,text/csv,text/plain', function (f) {
      readText(f).then(function (txt) {
        var r = C.importCSV(txt, DB.trades);
        if (r.error) { App.toast(r.error); return; }
        if (!r.trades.length) { App.toast('Aucun nouveau trade' + (r.dups ? ' (' + r.dups + ' déjà présent' + (r.dups > 1 ? 's' : '') + ')' : '') + (r.skipped ? ' · ' + r.skipped + ' ligne' + (r.skipped > 1 ? 's' : '') + ' ignorée' + (r.skipped > 1 ? 's' : '') : '')); return; }
        var ids = r.trades.map(function (t) { return t.id; });
        r.trades.forEach(function (t) { DB.trades.push(t); });
        if (tx.sh) Tx.closeSheet(true);
        tx.tab = 'journal'; DB.settings.jmode = 'trades'; tx.sub = null; Tx.commit();
        App.toast(r.trades.length + ' trade' + (r.trades.length > 1 ? 's' : '') + ' importé' + (r.trades.length > 1 ? 's' : '') + (r.dups ? ' · ' + r.dups + ' doublon' + (r.dups > 1 ? 's' : '') : '') + (r.skipped ? ' · ' + r.skipped + ' ignoré' + (r.skipped > 1 ? 's' : '') : ''), function () { DB.trades = DB.trades.filter(function (t) { return ids.indexOf(t.id) < 0; }); Tx.commit(); });
      }).catch(function () { App.toast('Fichier illisible'); });
    });
  };

  /* ---------- sauvegarde complète (JSON, images comprises) ---------- */
  function refsOf(db) { var s = {}; db.trades.forEach(function (t) { (t.pics || []).forEach(function (p) { if (String(p).indexOf('idb:') === 0) s[p] = 1; }); }); db.goals.forEach(function (g) { if (g.pic && String(g.pic).indexOf('idb:') === 0) s[g.pic] = 1; }); return Object.keys(s); }
  A.trBackup = function () {
    var refs = refsOf(DB), imgs = {};
    App.toast('Préparation de la sauvegarde…');
    Promise.all(refs.map(function (r) { return Img.dataUrl(r).then(function (u) { if (u) imgs[r] = u; }); })).then(function () {
      download('journal-trading-' + stamp() + '.json', JSON.stringify({ app: 'caltracker-trade', v: 1, at: Date.now(), data: DB, images: imgs }), 'application/json');
      App.toast('Sauvegarde exportée');
    });
  };
  A.trRestore = function () {
    pick('.json,application/json', function (f) {
      readText(f).then(function (txt) {
        var j; try { j = JSON.parse(txt); } catch (e) { j = null; }
        if (!j || j.app !== 'caltracker-trade' || !j.data) { App.toast('Ce fichier n’est pas une sauvegarde du journal de trading'); return; }
        var nd = C.normalize(j.data);
        Tx.openSheet({ k: 'restore', nd: nd, imgs: j.images && typeof j.images === 'object' ? j.images : {}, bg: true });
      }).catch(function () { App.toast('Fichier illisible'); });
    });
  };
  RENDER.restore = function (sh) {
    return head('Sauvegarde', 'Restaurer le journal') + '<p>Cette sauvegarde contient <b>' + sh.nd.trades.length + ' trade' + (sh.nd.trades.length > 1 ? 's' : '') + '</b>, ' + sh.nd.goals.length + ' objectif' + (sh.nd.goals.length > 1 ? 's' : '') + ' et ' + Object.keys(sh.nd.days).length + ' jour' + (Object.keys(sh.nd.days).length > 1 ? 's' : '') + ' annoté' + (Object.keys(sh.nd.days).length > 1 ? 's' : '') + '.</p><p class="small muted">Elle remplace le journal actuel (' + DB.trades.length + ' trade' + (DB.trades.length > 1 ? 's' : '') + '). Exportez d’abord une sauvegarde si vous voulez pouvoir revenir en arrière. CalTracker n’est pas touché.</p>' +
      '<div class="tx-sh-ft"><button class="btn primary big" data-a="trRestoreGo">Remplacer le journal</button><button class="btn" data-a="trShClose">Annuler</button></div>';
  };
  function b64blob(u) { try { var p = String(u).split(','), m = /data:([^;]+)/.exec(p[0]); var bin = atob(p[1]), n = bin.length, a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m ? m[1] : 'image/jpeg' }); } catch (e) { return null; } }
  A.trRestoreGo = function () {
    var sh = tx.sh, nd = sh.nd, imgs = sh.imgs, map = {};
    var keys = Object.keys(imgs);
    Promise.all(keys.map(function (k) { var b = b64blob(imgs[k]); return b ? Img.put(b).then(function (r) { map[k] = r; }).catch(function () {}) : null; })).then(function () {
      var re = function (p) { return map[p] || (String(p).indexOf('idb:') === 0 ? '' : p); };
      nd.trades.forEach(function (t) { if (t.pics) { t.pics = t.pics.map(re).filter(Boolean); if (!t.pics.length) delete t.pics; } });
      nd.goals.forEach(function (g) { if (g.pic) { g.pic = re(g.pic); if (!g.pic) delete g.pic; } });
      Object.keys(DB).forEach(function (k) { delete DB[k]; }); Object.keys(nd).forEach(function (k) { DB[k] = nd[k]; });
      tx.q = ''; tx.sel = {}; tx.merge = false; Tx.closeSheet(true); Tx.commit(); App.toast('Journal restauré');
    });
  };

  /* ---------- images à partager ---------- */
  function accent() { var v = ''; try { v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); } catch (e) {} return /^#|^rgb/.test(v) ? v : '#0a84ff'; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fit(g, text, maxW, size, weight) { var s = size; do { g.font = weight + ' ' + s + 'px Geist, -apple-system, "SF Pro Display", system-ui, sans-serif'; s -= 4; } while (g.measureText(text).width > maxW && s > 28); }
  function draw(o) {
    var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; var g = cv.getContext('2d'), ac = accent();
    g.fillStyle = '#0a0a0d'; g.fillRect(0, 0, W, H);
    var gr = g.createRadialGradient(W * 0.85, H * 0.05, 40, W * 0.85, H * 0.05, 900); gr.addColorStop(0, ac); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.32; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalAlpha = 1;
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    g.font = '600 38px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText(o.kicker || 'Journal de trading', 72, 120);
    fit(g, o.title, W - 144, 84, 700); g.fillStyle = '#fff'; g.fillText(o.title, 72, 230);
    g.font = '500 40px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText(o.sub || '', 72, 292);
    fit(g, o.big, W - 144, 190, 700); g.fillStyle = o.col === 'pos' ? '#34c759' : o.col === 'neg' ? '#ff453a' : '#fff'; g.fillText(o.big, 72, 520);
    g.font = '500 38px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText(o.bigLabel || '', 72, 578);
    if (o.spark && o.spark.length > 1) {
      var x0 = 72, x1 = W - 72, y0 = 640, y1 = 860, v = o.spark, lo = Math.min.apply(null, v.concat([0])), hi = Math.max.apply(null, v.concat([0])), rg = (hi - lo) || 1;
      var X = function (i) { return x0 + i / (v.length - 1) * (x1 - x0); }, Y = function (z) { return y1 - (z - lo) / rg * (y1 - y0); };
      g.strokeStyle = 'rgba(255,255,255,.14)'; g.lineWidth = 2; g.setLineDash([10, 10]); g.beginPath(); g.moveTo(x0, Y(0)); g.lineTo(x1, Y(0)); g.stroke(); g.setLineDash([]);
      var fg = g.createLinearGradient(0, y0, 0, y1); fg.addColorStop(0, ac); fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = 0.35; g.fillStyle = fg; g.beginPath(); g.moveTo(X(0), Y(0)); v.forEach(function (z, i) { g.lineTo(X(i), Y(z)); }); g.lineTo(X(v.length - 1), Y(0)); g.closePath(); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = ac; g.lineWidth = 7; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); v.forEach(function (z, i) { i ? g.lineTo(X(i), Y(z)) : g.moveTo(X(i), Y(z)); }); g.stroke();
    }
    var st = o.stats || [], cols = 2, cw = (W - 144 - 24) / cols, top = o.spark && o.spark.length > 1 ? 920 : 680;
    st.slice(0, 6).forEach(function (s, i) {
      var x = 72 + (i % cols) * (cw + 24), y = top + Math.floor(i / cols) * 132;
      g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, x, y, cw, 112, 28); g.fill();
      g.font = '500 30px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(s[0], x + 28, y + 42);
      g.font = '700 42px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = s[2] === 'pos' ? '#34c759' : s[2] === 'neg' ? '#ff453a' : '#fff'; g.fillText(s[1], x + 28, y + 90);
    });
    g.font = '600 34px Geist, -apple-system, system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.5)'; g.fillText('CalTracker', 72, H - 72);
    return cv;
  }
  function open(o) {
    var cv = draw(o);
    cv.toBlob(function (blob) {
      if (!blob) { App.toast('Image impossible à créer'); return; }
      Tx.openSheet({ k: 'share', blob: blob, url: URL.createObjectURL(blob), name: o.file || 'journal-trading', title: o.title, bg: true });
    }, 'image/png');
  }
  RENDER.share = function (sh) {
    return head('Partager', 'Aperçu') + '<img class="tx-prev" src="' + sh.url + '" alt="Aperçu de l’image à partager">' + (DB.settings.hide ? '<p class="tiny muted">Le P&amp;L est masqué : l’image ne contient aucun montant.</p>' : '') +
      '<div class="tx-sh-ft"><button class="btn primary big" data-a="trShareDo">' + Ic('share-2') + 'Partager</button><button class="btn" data-a="trShareSave">' + Ic('download') + 'Enregistrer</button></div>';
  };
  A.trShareSave = function () { var sh = tx.sh, a = document.createElement('a'); a.href = sh.url; a.download = sh.name + '.png'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 800); };
  A.trShareDo = function () {
    var sh = tx.sh, f; try { f = new File([sh.blob], sh.name + '.png', { type: 'image/png' }); } catch (e) { f = null; }
    if (f && navigator.canShare && navigator.canShare({ files: [f] }) && navigator.share) navigator.share({ files: [f], title: sh.title }).catch(function () {});
    else A.trShareSave();
  };
  var hide = function () { return DB.settings.hide; };
  Tx.shareProfile = function () {
    var tr = C.applyFilters(DB.trades, { range: tx.per }), s = C.summary(tr);
    if (!tr.length) { App.toast('Ajoutez des trades pour partager votre profil'); return; }
    var per = (({ all: 'Depuis le début', '7': '7 derniers jours', '30': '30 derniers jours', '90': '90 derniers jours', month: 'Ce mois-ci', year: 'Cette année' })[tx.per]);
    var st = [['Réussite', pct(s.wr)], ['Profit factor', Tx.pfmt(s.pf)], ['R gagnant moyen', rfmt(s.avgWinR)], ['Gain / perte', s.ratio == null ? '—' : nfmt(s.ratio, 1) + ' : 1'], ['Trades', String(s.n)], ['Meilleure série', C.streaks(tr).bestWin + ' gagnants']];
    open({ title: 'Mon profil de trading', sub: per, big: hide() ? pct(s.wr) : money(s.pnl, { sign: true, force: true }), bigLabel: hide() ? 'Taux de réussite' : 'P&L total', col: hide() ? '' : (s.pnl > 0 ? 'pos' : s.pnl < 0 ? 'neg' : ''), spark: C.curve(tr).pts.map(function (p) { return p.v; }), stats: st, file: 'profil-trading' });
  };
  A.trShareProfile = function () { Tx.shareProfile(); };
  A.trShare = function (el) {
    var t = Tx.tr(el.dataset.id); if (!t) return; var r = C.R(t), q = C.quality(t);
    open({ kicker: t.dir === 'short' ? 'Vente' : 'Achat', title: t.sym, sub: dLong(t.date) + (t.time ? ' · ' + t.time : ''), big: hide() ? (r != null ? rfmt(r, true) : '—') : money(t.pnl, { sign: true, force: true }), bigLabel: hide() ? 'Résultat en R' : 'Résultat', col: hide() ? '' : (t.pnl > 0 ? 'pos' : t.pnl < 0 ? 'neg' : ''),
      stats: [['R réalisé', r != null ? rfmt(r, true) : '—', r > 0 ? 'pos' : r < 0 ? 'neg' : ''], ['Qualité', q + ' · ' + C.qualityLabel(q)], ['Note', t.grade || '—'], ['Session', t.session && t.session !== 'none' ? Tx.sessName(t.session) : '—'], ['Durée', C.hold(t) != null ? C.fmtHold(C.hold(t)) : '—'], ['Plan respecté', t.followed === true ? 'Oui' : t.followed === false ? 'Non' : '—']], file: 'trade-' + t.sym });
  };
  A.trShareDay = function (el) {
    var d = el.dataset.d, tr = DB.trades.filter(function (t) { return t.date === d; }); if (!tr.length) return; var s = C.summary(tr);
    open({ title: Tx.cap(Tx.dMid(d)), sub: s.n + ' trade' + (s.n > 1 ? 's' : ''), big: hide() ? pct(s.wr) : money(s.pnl, { sign: true, force: true }), bigLabel: hide() ? 'Taux de réussite' : 'P&L du jour', col: hide() ? '' : (s.pnl > 0 ? 'pos' : s.pnl < 0 ? 'neg' : ''),
      stats: [['Gagnants', String(s.w)], ['Perdants', String(s.l)], ['Réussite', pct(s.wr)], ['Profit factor', Tx.pfmt(s.pf)]], file: 'journee-' + d });
  };
})();
