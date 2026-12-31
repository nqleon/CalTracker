/* CalTracker — Journal de trading : onglet Plus (objectifs, comptes, listes, données, apparence, réglages) */
(function () {
  'use strict';
  var App = window.App, Tx = App && App.Trade; if (!Tx) return;
  var C = Tx.C, DB = Tx.DB, tx = Tx.tx, A = App.A, I = App.I, esc = App.esc, Ic = window.Icons;
  var attr = esc;
  var row = function (ic, label, val, act) { return '<button class="srow" ' + act + '><span class="si2">' + Ic(ic) + '</span><span class="grow">' + label + '</span>' + (val ? '<span class="sv muted">' + val + '</span>' : '') + '<span class="go">' + Ic('chevron-right') + '</span></button>'; };
  var tog = function (ic, label, on, act, sub) { return '<div class="srow"><span class="si2">' + Ic(ic) + '</span><span class="grow">' + label + (sub ? '<span class="tiny muted tx-blk">' + sub + '</span>' : '') + '</span><button class="sw' + (on ? ' on' : '') + '" role="switch" aria-checked="' + !!on + '" data-a="' + act + '" aria-label="' + attr(label) + '"><i></i></button></div>'; };
  var back = function () { return '<button class="back" data-a="trBack">' + Ic('chevron-left') + 'Retour</button>'; };
  var hubOn = function () { try { return localStorage.getItem('ct-hub') !== '0'; } catch (e) { return true; } };
  Tx.hubOn = hubOn;
  var CURS = [['$', 'Dollar ($)'], ['€', 'Euro (€)'], ['£', 'Livre (£)'], ['', 'Aucun symbole']];

  Tx.V.more = function () {
    var h = '<div class="pagehd"><h1>Plus</h1></div>';
    h += '<div class="card idcard"><div class="appic tx-appic">' + Ic('chart-candlestick') + '</div><div class="grow"><b class="idn">Journal de trading</b><div class="small muted">' + DB.trades.length + ' trade' + (DB.trades.length > 1 ? 's' : '') + ' · données sur cet appareil</div></div></div>';
    h += '<div class="card grp">' + row('arrow-left-right', 'Passer à CalTracker', '', 'data-a="trSwitch"') + row('house', 'Accueil des applis', '', 'data-a="trHub"') + '</div>';
    h += '<div class="card grp">' + row('target', 'Objectifs', DB.goals.length ? String(DB.goals.length) : '', 'data-a="trSub" data-s="goals"') + row('wallet', 'Comptes', DB.accounts.length ? String(DB.accounts.length) : '', 'data-a="trSub" data-s="accounts"') + row('list', 'Listes personnalisées', '', 'data-a="trSub" data-s="lists"') + row('database', 'Mes données', 'Import / export', 'data-a="trSub" data-s="data"') + '</div>';
    h += '<div class="card grp">' + row('sun-moon', 'Apparence', '<i class="acdot"></i>' + App.accentName(), 'data-a="trSub" data-s="look"') + row('settings', 'Réglages', DB.settings.cur || 'Sans devise', 'data-a="trSub" data-s="settings"') +
      tog('eye-off', 'Masquer le P&amp;L', DB.settings.hide, 'trHide', 'Remplace les montants par ••••') + '</div>';
    h += '<p class="tiny muted center mt">Journal de trading · vos données restent sur cet appareil</p>';
    return h;
  };

  /* objectifs */
  Tx.SUB.goals = function () {
    var h = back() + '<h1>Objectifs</h1>';
    if (!DB.goals.length) h += '<div class="card tx-empty"><div class="tx-ei">' + Ic('target') + '</div><b>Aucun objectif</b><p class="small muted">Un objectif pour la semaine, le mois, l’année ou la vie, avec ses étapes et votre pourquoi.</p></div>';
    ['week', 'month', 'year', 'life'].forEach(function (p) {
      var gs = DB.goals.filter(function (g) { return g.period === p; }); if (!gs.length) return;
      h += '<h2 class="tx-h2">' + Tx.GP[p] + '</h2><div class="card grp">' + gs.map(function (g) {
        var pr = Tx.goalProgress(g);
        return '<button class="srow" data-a="trGoal" data-id="' + g.id + '"><span class="si2">' + Ic(g.done ? 'circle-check' : 'target') + '</span><span class="grow">' + esc(g.title) + (pr ? '<span class="tiny muted tx-blk">' + Tx.money(pr.pnl, { sign: true }) + ' sur ' + Tx.money(g.target) + '</span>' : '') + '</span><span class="go">' + Ic('chevron-right') + '</span></button>';
      }).join('') + '</div>';
    });
    return h + '<button class="btn primary big" data-a="trGoal">' + Ic('plus') + 'Nouvel objectif</button>';
  };

  /* comptes */
  Tx.SUB.accounts = function () {
    var h = back() + '<h1>Comptes</h1><p class="small muted">Séparez vos comptes (réel, simulation, évaluation…). Supprimer un compte ne supprime pas ses trades.</p>';
    if (DB.accounts.length) h += '<div class="card">' + DB.accounts.map(function (a) {
      var n = DB.trades.filter(function (t) { return t.account === a.id; }).length;
      return '<div class="tx-row tx-accr"><input type="text" class="grow" value="' + attr(a.name) + '" maxlength="30" data-i="trAccName" data-id="' + a.id + '" aria-label="Nom du compte" autocomplete="off"><span class="tiny muted">' + n + ' trade' + (n > 1 ? 's' : '') + '</span><button class="iconbtn" data-a="trPAccDel" data-id="' + a.id + '" aria-label="Supprimer le compte ' + attr(a.name) + '">' + Ic('trash-2') + '</button></div>';
    }).join('') + '</div>';
    return h + '<div class="card"><span class="tx-addrow"><input class="tx-addin" type="text" maxlength="30" placeholder="Nom du nouveau compte" enterkeyhint="done" autocomplete="off"><button class="btn small primary" data-a="trPAccAdd">Ajouter</button></span></div>';
  };
  I.trAccName = function (el) { var a = DB.accounts.filter(function (x) { return x.id === el.dataset.id; })[0]; if (a && el.value.trim()) { a.name = el.value.trim().slice(0, 30); Tx.save(); } };
  A.trPAccAdd = function (el) {
    var v = (el.parentNode.querySelector('input').value || '').trim().slice(0, 30); if (!v) { App.toast('Donnez un nom au compte'); return; }
    if (DB.accounts.some(function (a) { return a.name.toLowerCase() === v.toLowerCase(); })) { App.toast('Ce compte existe déjà'); return; }
    DB.accounts.push({ id: C.uid(), name: v }); Tx.commit();
  };
  A.trPAccDel = function (el) {
    var id = el.dataset.id, i = -1; DB.accounts.forEach(function (a, k) { if (a.id === id) i = k; }); if (i < 0) return;
    var a = DB.accounts.splice(i, 1)[0], linked = DB.trades.filter(function (t) { return t.account === id; }); linked.forEach(function (t) { t.account = ''; }); Tx.commit();
    App.toast('Compte supprimé', function () { DB.accounts.splice(Math.min(i, DB.accounts.length), 0, a); linked.forEach(function (t) { t.account = id; }); Tx.commit(); });
  };

  /* listes */
  var LISTS = [['playbook', 'Playbook (types de setup)'], ['liq', 'Cibles de liquidité'], ['conf', 'Confluences'], ['confirm', 'Confirmations'], ['bonus', 'Bonus'], ['exit', 'Raisons de sortie'], ['pos', 'Émotions positives'], ['neg', 'Émotions négatives']];
  Tx.SUB.lists = function () {
    var h = back() + '<h1>Listes personnalisées</h1><p class="small muted">Les éléments proposés dans le formulaire de trade. Retirer un élément ne modifie pas vos trades passés.</p>';
    LISTS.forEach(function (l) {
      h += '<div class="card"><div class="tx-lbh"><b>' + l[1] + '</b><button class="tx-link" data-a="trPLReset" data-k="' + l[0] + '">Réinitialiser</button></div><div class="tx-chips tx-grp">' + (DB.lists[l[0]] || []).map(function (x) { return '<button class="chip tx-c edit" data-a="trPLDel" data-k="' + l[0] + '" data-v="' + attr(x) + '" aria-label="Retirer ' + attr(x) + '">' + esc(x) + Ic('x') + '</button>'; }).join('') + '</div>' +
        '<span class="tx-addrow tx-mt"><input class="tx-addin" type="text" maxlength="40" placeholder="Nouvel élément" enterkeyhint="done" autocomplete="off"><button class="btn small primary" data-a="trPLAdd" data-k="' + l[0] + '">Ajouter</button></span></div>';
    });
    return h;
  };
  A.trPLAdd = function (el) {
    var k = el.dataset.k, v = (el.parentNode.querySelector('input').value || '').trim().slice(0, 40); if (!v) return;
    if (!DB.lists[k].some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) DB.lists[k].push(v);
    Tx.commit(); var n = document.querySelectorAll('.tx-addin'); LISTS.forEach(function (l, i) { if (l[0] === k && n[i]) n[i].focus(); });
  };
  A.trPLDel = function (el) {
    var k = el.dataset.k, v = el.dataset.v, a = DB.lists[k], i = a.indexOf(v); if (i < 0) return;
    a.splice(i, 1); Tx.commit(); App.toast('Élément retiré', function () { DB.lists[k].splice(Math.min(i, DB.lists[k].length), 0, v); Tx.commit(); });
  };
  A.trPLReset = function (el) { var k = el.dataset.k, old = DB.lists[k].slice(); DB.lists[k] = C.DEFAULT_LISTS[k].slice(); Tx.commit(); App.toast('Liste réinitialisée', function () { DB.lists[k] = old; Tx.commit(); }); };

  /* données */
  Tx.SUB.data = function () {
    var h = back() + '<h1>Mes données</h1><p class="small muted">Tout reste sur cet appareil. Faites une sauvegarde de temps en temps : si vous effacez les données du navigateur, le journal disparaît.</p>';
    h += '<div class="card grp">' + row('download', 'Exporter une sauvegarde', 'JSON + images', 'data-a="trBackup"') + row('upload', 'Restaurer une sauvegarde', '', 'data-a="trRestore"') + '</div>';
    h += '<div class="card grp">' + row('file-text', 'Importer un CSV', 'Courtier', 'data-a="trCsvPick"') + row('download', 'Exporter tous les trades', 'CSV', 'data-a="trCsvAll"') + '</div>';
    h += '<div class="card"><h3>Effacer le journal</h3><p class="small muted">Supprime tous les trades, jours, objectifs et images du journal de trading. CalTracker n’est pas touché.</p>' +
      (tx.ts.wipe ? '<button class="btn danger" data-a="trWipeGo">Oui, tout effacer</button> <button class="btn" data-a="trWipe">Annuler</button>' : '<button class="btn danger" data-a="trWipe">Effacer le journal…</button>') + '</div>';
    return h;
  };
  A.trWipe = function () { tx.ts.wipe = !tx.ts.wipe; App.render(); };
  A.trWipeGo = function () {
    tx.ts.wipe = false; var b = C.blank(); Object.keys(DB).forEach(function (k) { delete DB[k]; }); Object.keys(b).forEach(function (k) { DB[k] = b[k]; });
    try { Tx.Img.urls = {}; Tx.Img._db = null; indexedDB.deleteDatabase('caltracker-trade-img'); } catch (e) {}
    try { localStorage.removeItem('caltracker-trade-news'); } catch (e) {}
    tx.q = ''; Tx.commit(); App.toast('Journal effacé');
  };

  /* apparence : couleur et thème partagés avec CalTracker */
  Tx.SUB.look = function () {
    var S = App.S, cur = (S.settings.accent || '').toLowerCase(), preset = !cur || App.ACCENTS.some(function (a) { return a[0] === cur; });
    var seg = [['auto', 'Auto'], ['light', 'Clair'], ['dark', 'Sombre']];
    return back() + '<h1>Apparence</h1><p class="small muted">Réglages partagés avec CalTracker.</p><div class="card"><h3>Couleur</h3><div class="swgrid">' + App.ACCENTS.map(function (a) {
      var on = a[0] ? cur === a[0] : !cur;
      return '<button class="swc' + (on ? ' on' : '') + '" style="--sw:' + a[2] + '" data-a="accent" data-col="' + (a[0] || '') + '" aria-label="' + a[1] + '" aria-pressed="' + on + '"><i></i></button>';
    }).join('') + '<label class="swc custom' + (preset ? '' : ' on') + '" aria-label="Couleur personnalisée"><input type="color" id="acpick" value="' + (preset ? '#0a84ff' : cur) + '" data-i="acpick" data-c="acpickEnd"><i></i></label></div><div class="small muted" id="acname">' + esc(App.accentName()) + '</div></div>' +
      '<div class="card"><h3>Thème</h3><div class="seg">' + seg.map(function (o) { return '<button class="' + ((S.settings.theme || 'auto') === o[0] ? 'on' : '') + '" data-a="fseg" data-n="theme" data-v="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div></div>';
  };

  /* réglages */
  Tx.SUB.settings = function () {
    return back() + '<h1>Réglages</h1><div class="card"><h3>Devise affichée</h3><div class="seg tx-cur">' + CURS.map(function (c) { return '<button class="' + (DB.settings.cur === c[0] ? 'on' : '') + '" data-a="trCur" data-v="' + attr(c[0]) + '">' + (c[0] || 'Aucun') + '</button>'; }).join('') + '</div><p class="tiny muted tx-mt">Simple symbole d’affichage : aucun taux de change n’est appliqué.</p></div>' +
      '<div class="card grp">' + tog('house', 'Accueil des applis à l’ouverture', hubOn(), 'trHubTog', 'Sinon, l’appli ouvre directement la dernière utilisée') + tog('newspaper', 'Actualités économiques', DB.settings.news.on, 'trNewsTog', 'Contacte un service externe depuis le tableau de bord') + '</div>';
  };
  A.trCur = function (el) { DB.settings.cur = el.dataset.v; Tx.commit(); };
  A.trHubTog = function () { try { localStorage.setItem('ct-hub', hubOn() ? '0' : '1'); } catch (e) {} App.render(); };
  A.trNewsTog = function () { DB.settings.news.on = !DB.settings.news.on; Tx.commit(); };
})();
