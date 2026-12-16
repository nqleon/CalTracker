/* CalTracker — réseau social optionnel (amis + photos de repas), via Supabase.
   Totalement séparé du suivi : rien ici n'est nécessaire au fonctionnement hors ligne, et rien n'est envoyé sans compte.
   Désactivé tant que social-config.js est vide. Schéma SQL : supabase-setup.sql */
(function () {
  'use strict';
  var App = window.App, ui = App.ui, A = App.A, V = App.V, M = App.M, I = App.I;
  var esc = App.esc, $ = App.$;
  var CFG = window.SOCIAL_CONFIG || {};
  var Soc = App.Soc = {
    enabled: !!(CFG.url && CFG.key), st: 'idle', sb: null, session: null, profile: undefined,
    friends: [], feed: [], urls: {}, msg: null, busy: '', mode: 'login', form: {}, draft: null, lastLoad: 0, loading: false
  };
  var SLN = { b: 'Petit-déj.', m: 'Déjeuner', d: 'Dîner', s: 'Collation' };
  var SLL = { b: 'Petit-déjeuner', m: 'Déjeuner', d: 'Dîner', s: 'Collation' };

  /* ---------- Utilitaires ---------- */
  function nf(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f'); }
  function q(b) { return Promise.resolve(b).then(function (r) { if (r && r.error) throw r.error; return r ? r.data : null; }); }
  function errText(e) {
    var m = String((e && (e.message || e.error_description)) || e || '');
    var map = [
      ['handle_taken', 'Ce @pseudo est déjà pris.'], ['bad_handle', 'Pseudo : 3 à 20 caractères (lettres minuscules, chiffres, _ ou .).'],
      ['not_found', 'Aucun utilisateur avec ce @pseudo.'], ['self', 'C’est votre propre pseudo !'],
      ['Invalid login', 'E-mail ou mot de passe incorrect.'], ['already registered', 'Un compte existe déjà avec cet e-mail.'],
      ['at least', 'Mot de passe : 6 caractères minimum.'], ['not confirmed', 'Confirmez d’abord votre e-mail (lien reçu par mail), puis connectez-vous.'],
      ['rate limit', 'Trop de tentatives, réessayez dans quelques minutes.'], ['valid email', 'Adresse e-mail invalide.'],
      ['Failed to fetch', 'Pas de connexion internet.'], ['NetworkError', 'Pas de connexion internet.'], ['Load failed', 'Pas de connexion internet.'],
      ['schema cache', 'Base de données pas à jour : relancez supabase-setup.sql dans Supabase (SQL Editor → Run).'], ['column', 'Base de données pas à jour : relancez supabase-setup.sql dans Supabase (SQL Editor → Run).'],
      ['JWT', 'Session expirée, reconnectez-vous.'], ['exceeded', 'Photo trop lourde.']
    ];
    for (var i = 0; i < map.length; i++) if (m.indexOf(map[i][0]) >= 0) return map[i][1];
    return m || 'Une erreur est survenue.';
  }
  function say(t, s) { Soc.msg = s ? { t: t, s: s } : null; }
  function onSocial() { return ui.tab === 'more' && ui.sub === 'social'; }
  function socModal() { return !!(ui.modal && /^(post|friends|socacct|sphoto|postact)$/.test(ui.modal.t)); }
  function refresh() { if (onSocial() || socModal()) { ui.modalKeep = true; App.render(); } }
  /* Après un chargement en arrière-plan : on ne redessine l'accueil que si la pastille change */
  function afterLoad() {
    if (onSocial() || socModal()) return refresh();
    var n = Soc.badge();
    if (n !== Soc._bd) { Soc._bd = n; if (!ui.modal && (ui.tab === 'today' || ui.tab === 'more') && !ui.sub) App.render(); }
  }
  function getSeen() { try { return +localStorage.getItem('ct_social_seen') || 0; } catch (e) { return 0; } }
  function setSeen(t) { try { localStorage.setItem('ct_social_seen', String(t)); } catch (e) {} }
  Soc.enter = function () { Soc.seenPrev = getSeen(); Soc.pendingMark = true; Soc.filter = null; if (Soc.st === 'error') { Soc.st = 'idle'; Soc.msg = null; } };
  /* Pastille de l'icône Amis : demandes reçues + nouvelles photos d'amis depuis la dernière visite */
  Soc.badge = function () {
    if (!Soc.enabled || !Soc.profile) return 0;
    var seen = getSeen(), me = Soc.profile.id;
    return Soc.friends.filter(function (f) { return f.kind === 'in'; }).length +
      Soc.feed.filter(function (p) { return p.user_id !== me && Date.parse(p.created_at) > seen; }).length;
  };
  function when(iso) {
    var d = new Date(iso), n = new Date(), hm = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (d.toDateString() === n.toDateString()) return hm;
    var y = new Date(n.getTime() - 864e5);
    if (d.toDateString() === y.toDateString()) return 'Hier ' + hm;
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + hm;
  }
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  /* kcal déjà notées aujourd'hui pour un repas (pour les afficher sur la photo, si l'utilisateur le veut) */
  function slotKcal(slot) {
    if (!slot || !App.S || !App.S.log) return 0;
    var L = App.S.log[dayKey(new Date())], t = 0;
    ((L && L.e) || []).forEach(function (e) { var g = e.s === 's2' ? 's' : e.s; if (g === slot) t += e.k || 0; });
    return Math.round(t);
  }
  var IC = {
    cam: '<svg viewBox="0 0 24 24"><path d="M4 8.500A2.500 2.500 0 0 1 6.500 6h1.600l1.200-1.700h5.400L16 6h1.500A2.500 2.500 0 0 1 20 8.500v8A2.500 2.500 0 0 1 17.500 19h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.500" r="3.300"/></svg>',
    add: '<svg viewBox="0 0 24 24"><circle cx="10" cy="8.500" r="3.300"/><path d="M3.800 19c.5-3.300 2.800-5 6.200-5s5.700 1.700 6.200 5M19 8v6M16 11h6"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M21 3 10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    dots: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="19" cy="12" r="1.600"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'
  };
  var RK = [['heart', 'rh', '❤️'], ['muscle', 'rm', '💪'], ['fire', 'rf', '🔥']];
  function rel(iso) {
    var s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return 'à l’instant'; if (s < 3600) return 'il y a ' + Math.floor(s / 60) + ' min';
    if (s < 86400) return 'il y a ' + Math.floor(s / 3600) + ' h'; var d = Math.floor(s / 86400);
    return d === 1 ? 'hier' : 'il y a ' + d + ' j';
  }
  function guessSlot() { var h = new Date().getHours(); return h < 10 ? 'b' : (h < 15 ? 'm' : (h < 18 ? 's' : 'd')); }
  function validHandle(h) { return /^[a-z0-9_.]{3,20}$/.test(h); }
  function cleanHandle(v) { return String(v || '').trim().replace(/^@+/, '').toLowerCase(); }
  function pend() { try { return localStorage.getItem('ct_social_handle') || ''; } catch (e) { return ''; } }
  function setPend(h) { try { if (h) localStorage.setItem('ct_social_handle', h); else localStorage.removeItem('ct_social_handle'); } catch (e) {} }

  /* ---------- Chargement de la librairie et de la session ---------- */
  function loadLib() {
    return new Promise(function (res, rej) {
      if (window.supabase && window.supabase.createClient) return res();
      var s = document.createElement('script'); s.src = 'supabase.js';
      s.onload = function () { window.supabase && window.supabase.createClient ? res() : rej(new Error('lib')); };
      s.onerror = function () { rej(new Error('Failed to fetch')); };
      document.head.appendChild(s);
    });
  }
  function init() {
    Soc.st = 'loading';
    return loadLib().then(function () {
      Soc.sb = window.supabase.createClient(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'ct-social-auth' } });
      Soc.sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT' && Soc.session) { reset(); refresh(); } });
      return Soc.sb.auth.getSession();
    }).then(function (r) {
      Soc.session = r && r.data ? r.data.session : null; Soc.st = 'ready';
      return Soc.session ? loadAll() : null;
    }).catch(function (e) { Soc.st = 'error'; say('err', errText(e)); }).then(afterLoad);
  }
  /* Au démarrage : si une session existe, on récupère discrètement les nouveautés pour la pastille de l'accueil */
  function peek() {
    var has = false; try { has = !!localStorage.getItem('ct-social-auth'); } catch (e) {}
    if (!Soc.enabled || Soc.st !== 'idle' || !has || navigator.onLine === false) return;
    init();
  }
  function reset() { Soc.session = null; Soc.profile = undefined; Soc.friends = []; Soc.feed = []; Soc.urls = {}; Soc.lastLoad = 0; Soc._cleaned = false; }
  function ensure() {
    if (!Soc.enabled) return;
    if (Soc.st === 'idle') init();
    else if (Soc.st === 'ready' && Soc.session && !Soc.loading && !Soc.busy && Date.now() - Soc.lastLoad > 60000) loadAll().then(afterLoad);
  }

  /* ---------- Données ---------- */
  function loadAll() {
    Soc.loading = true; Soc.lastLoad = Date.now();
    return q(Soc.sb.rpc('my_profile')).then(function (d) {
      var p = Array.isArray(d) ? d[0] : d; Soc.profile = p && p.id ? p : null;
      if (!Soc.profile) return;
      return Promise.all([q(Soc.sb.rpc('friends_list')), q(Soc.sb.rpc('feed', { lim: 40 }))]).then(function (a) {
        Soc.friends = a[0] || []; Soc.feed = a[1] || []; return signUrls();
      }).then(cleanup);
    }).catch(function (e) {
      var m = errText(e); say('err', m);
      if (/Session expirée/.test(m)) { try { Soc.sb.auth.signOut(); } catch (x) {} reset(); }
    }).then(function () { Soc.loading = false; });
  }
  function signUrls() {
    var need = Soc.feed.map(function (p) { return p.path; }).filter(function (p) { var u = Soc.urls[p]; return !u || u.exp < Date.now() + 300000; });
    if (!need.length) return Promise.resolve();
    return Soc.sb.storage.from('meals').createSignedUrls(need, 3600).then(function (r) {
      if (r.error) throw r.error;
      (r.data || []).forEach(function (x) { if (x.signedUrl) Soc.urls[x.path] = { u: x.signedUrl, exp: Date.now() + 3600000 }; });
    });
  }
  /* Nettoyage : on supprime nos propres photos de plus de 30 jours (elles ne sont plus affichées) */
  function cleanup() {
    if (Soc._cleaned) return Promise.resolve(); Soc._cleaned = true;
    var cut = new Date(Date.now() - 30 * 864e5).toISOString();
    return q(Soc.sb.from('posts').select('id,path').eq('user_id', Soc.profile.id).lt('created_at', cut).limit(100)).then(function (rows) {
      rows = rows || []; if (!rows.length) return;
      return Soc.sb.storage.from('meals').remove(rows.map(function (x) { return x.path; })).then(function () {
        return q(Soc.sb.from('posts').delete().in('id', rows.map(function (x) { return x.id; })));
      });
    }).catch(function () {});
  }
  function run(tag, fn, okMsg) {
    if (Soc.busy) return;
    Soc.busy = tag; say(); refresh();
    return Promise.resolve().then(fn).then(function () { if (okMsg) App.toast(okMsg); }).catch(function (e) { say('err', errText(e)); })
      .then(function () { Soc.busy = ''; refresh(); });
  }
  function reload() { Soc.lastLoad = 0; return loadAll(); }

  /* ---------- Vues ---------- */
  function avatar(h, big) { return '<span class="av' + (big ? ' big' : '') + '">' + esc((h || '?').charAt(0).toUpperCase()) + '</span>'; }
  function msgHtml() { return Soc.msg ? '<div class="socmsg ' + Soc.msg.t + '" role="alert">' + esc(Soc.msg.s) + '</div>' : ''; }
  function authHtml() {
    var f = Soc.form, su = Soc.mode === 'signup', b = Soc.busy === 'auth';
    return '<div class="card socauth"><div class="seg"><button type="button" class="' + (!su ? 'on' : '') + '" data-a="socMode" data-v="login">Connexion</button><button type="button" class="' + (su ? 'on' : '') + '" data-a="socMode" data-v="signup">Créer un compte</button></div>' +
      '<form data-soc="auth" class="mt" autocomplete="on">' + msgHtml() +
      '<label class="field"><span>E-mail</span><input type="email" id="se" name="email" autocomplete="email" inputmode="email" autocapitalize="none" value="' + esc(f.email || '') + '" data-i="sform" data-n="email" required></label>' +
      (su ? '<label class="field"><span>Votre @pseudo</span><input type="text" id="sh" name="handle" autocomplete="username" autocapitalize="none" autocorrect="off" maxlength="21" placeholder="@vous" value="' + esc(f.handle || '') + '" data-i="sform" data-n="handle" required></label>' : '') +
      '<label class="field"><span>Mot de passe' + (su ? ' (6 caractères min.)' : '') + '</span><input type="password" id="sp" name="password" autocomplete="' + (su ? 'new-password' : 'current-password') + '" value="' + esc(f.pass || '') + '" data-i="sform" data-n="pass" required></label>' +
      '<button class="btn primary block big" type="submit"' + (b ? ' disabled' : '') + '>' + (b ? 'Un instant…' : (su ? 'Créer mon compte' : 'Se connecter')) + '</button></form>' +
      '<p class="tiny muted mt-s">Optionnel. Seules les photos que vous publiez sont envoyées en ligne ; le suivi des repas reste sur votre appareil.</p></div>';
  }
  function handleHtml() {
    var b = Soc.busy === 'handle';
    return '<div class="card socauth"><b>Choisissez votre @pseudo</b><p class="small muted">C’est avec lui que vos amis vous retrouveront.</p>' +
      '<form data-soc="handle" class="mt">' + msgHtml() + '<label class="field"><span>@pseudo</span><input type="text" id="sh" autocapitalize="none" autocorrect="off" maxlength="21" placeholder="@vous" value="' + esc(Soc.form.handle || pend()) + '" data-i="sform" data-n="handle" required></label>' +
      '<button class="btn primary block big" type="submit"' + (b ? ' disabled' : '') + '>' + (b ? 'Un instant…' : 'Valider') + '</button></form>' +
      '<button class="btn block mt-s" type="button" data-a="socLogout">Se déconnecter</button></div>';
  }
  function reactHtml(p) {
    var mine = p.mine || [];
    return '<div class="react">' + RK.map(function (r) {
      var n = p[r[1]] || 0;
      return '<button class="rp' + (mine.indexOf(r[0]) >= 0 ? ' on' : '') + '" data-a="react" data-id="' + esc(p.id) + '" data-k="' + r[0] + '" aria-label="Réaction ' + r[2] + '"><span>' + r[2] + '</span>' + (n ? '<b class="num">' + n + '</b>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function postHtml(p) {
    var own = Soc.profile && p.user_id === Soc.profile.id, u = Soc.urls[p.path], title = (p.caption || '').trim() || (p.slot ? SLL[p.slot] : 'Repas');
    return '<div class="card post"><div class="ph">' + avatar(p.handle) + '<div class="grow"><b>@' + esc(p.handle) + '</b><div class="tiny muted">' + (p.slot ? esc(SLL[p.slot]) + ' • ' : '') + esc(when(p.created_at)) + '</div></div>' +
      (own ? '<button class="iconbtn sm" data-a="postMenu" data-id="' + esc(p.id) + '" aria-label="Options">' + IC.dots + '</button>' : '') + '</div>' +
      '<div class="pbody"><button class="pthumb" data-a="socPhoto" data-id="' + esc(p.id) + '" aria-label="Agrandir la photo">' +
      (u ? '<img loading="lazy" alt="Photo de repas de @' + esc(p.handle) + '" src="' + esc(u.u) + '">' : '<span class="pskel"></span>') + '</button>' +
      '<div class="pinfo"><div class="pt">' + esc(title) + '</div>' + (p.kcal ? '<div class="pk num">' + nf(p.kcal) + ' kcal</div>' : '') + '</div></div>' + reactHtml(p) + '</div>';
  }
  function storiesHtml(fr_, sp) {
    var me = Soc.profile.id;
    var list = fr_.map(function (f) {
      var fresh = Soc.feed.some(function (p) { return p.user_id === f.user_id && Date.parse(p.created_at) > sp; });
      return { f: f, fresh: fresh };
    }).sort(function (a, b) { return (b.fresh ? 1 : 0) - (a.fresh ? 1 : 0); });
    return '<div class="stories"><button class="st" data-a="socFriends"><span class="sc add">' + IC.plus + '</span><span class="sn">Ajouter</span></button>' +
      list.map(function (x) {
        return '<button class="st' + (Soc.filter === x.f.user_id ? ' sel' : '') + '" data-a="socFilter" data-id="' + esc(x.f.user_id) + '" aria-label="Photos de @' + esc(x.f.handle) + '"><span class="sc' + (x.fresh ? ' new' : '') + '">' + avatar(x.f.handle, true) + '</span><span class="sn">@' + esc(x.f.handle) + '</span></button>';
      }).join('') + '</div>';
  }
  function mainHtml() {
    var me = Soc.profile, h = '', sp = Soc.seenPrev != null ? Soc.seenPrev : getSeen();
    if (Soc.pendingMark && !Soc.loading) { Soc.pendingMark = false; setSeen(Date.now()); Soc._bd = 0; }
    var reqs = Soc.friends.filter(function (f) { return f.kind === 'in'; }), fr_ = Soc.friends.filter(function (f) { return f.kind === 'friend'; });
    h += '<div class="socrow"><button class="socme" data-a="openAcct">' + avatar(me.handle, true) + '<span class="grow"><b>@' + esc(me.handle) + '</b><span class="tiny muted">Voir mon profil ›</span></span></button><button class="iconbtn sm" data-a="socRefresh" aria-label="Actualiser"' + (Soc.loading ? ' disabled' : '') + '>↻</button></div>';
    h += msgHtml() + storiesHtml(fr_, sp);
    if (reqs.length) h += '<div class="reqs"><div class="socfeedhd"><b>Demandes d’amis</b></div>' + reqs.map(function (r) {
      return '<div class="card frow">' + avatar(r.handle) + '<span class="grow"><b>@' + esc(r.handle) + '</b></span><button class="btn small primary" data-a="socAccept" data-id="' + r.id + '">Accepter</button><button class="btn small" data-a="socDecline" data-id="' + r.id + '">Refuser</button></div>';
    }).join('') + '</div>';
    var feed = Soc.filter ? Soc.feed.filter(function (p) { return p.user_id === Soc.filter; }) : Soc.feed;
    if (Soc.filter) { var ff = fr_.filter(function (f) { return f.user_id === Soc.filter; })[0]; h += '<div class="socfeedhd"><b>@' + esc(ff ? ff.handle : '') + '</b><button class="btn small" data-a="socFilter" data-id="' + esc(Soc.filter) + '">Tout afficher</button></div>'; }
    if (feed.length) h += feed.map(postHtml).join('') + '<p class="tiny muted center">Les photos disparaissent après 30 jours.</p>';
    else h += '<div class="card center muted small">' + (Soc.loading ? 'Chargement…' : (Soc.filter ? 'Aucune photo récente de cet ami.' : 'Aucune photo pour l’instant. Postez votre premier repas ou ajoutez des amis !')) + '</div>';
    h += '<div class="postbar"><button class="btn primary block big" data-a="openPost"><span class="bi">' + IC.cam + '</span>Poster un repas</button></div>';
    return h;
  }
  V.social = function () {
    ensure();
    var logged = Soc.enabled && Soc.st === 'ready' && Soc.session && Soc.profile;
    var h = '<div class="amishd"><button class="iconbtn" data-a="back" aria-label="Retour">' + IC.back + '</button><h1>Amis</h1>' + (logged ? '<button class="iconbtn addf" data-a="socFriends" aria-label="Gérer mes amis">' + IC.add + '</button>' : '<span></span>') + '</div>';
    if (!Soc.enabled) return h + '<div class="card"><b>Réseau social non activé</b><p class="small muted">Cette fonction est facultative. L’application fonctionne parfaitement sans, 100 % hors ligne.</p></div>';
    if (Soc.st === 'error') return h + '<div class="card center">' + msgHtml() + '<button class="btn primary mt-s" data-a="socRetry">Réessayer</button></div>';
    if (Soc.st !== 'ready') return h + '<div class="card center muted">Chargement…</div>';
    if (!Soc.session) return h + authHtml();
    if (Soc.profile === undefined) return h + (Soc.msg ? '<div class="card center">' + msgHtml() + '<button class="btn primary mt-s" data-a="socRetry">Réessayer</button></div>' : '<div class="card center muted">Chargement…</div>');
    if (Soc.profile === null) return h + handleHtml();
    return h + mainHtml();
  };

  /* ---------- Actions : compte ---------- */
  I.sform = function (el) { Soc.form[el.dataset.n] = el.value; };
  A.socMode = function (el) { Soc.mode = el.dataset.v; say(); App.render(); };
  A.socRetry = function () { Soc.msg = null; if (Soc.st === 'error') { Soc.st = 'idle'; } else { Soc.lastLoad = 0; Soc.profile = undefined; loadAll().then(refresh); } App.render(); };
  A.socRefresh = function () { reload().then(refresh); refresh(); };
  A.socLogout = function () { ui.modal = null; run('out', function () { return Soc.sb.auth.signOut().then(reset); }); };
  function submitAuth() {
    var f = Soc.form, su = Soc.mode === 'signup', email = String(f.email || '').trim(), pass = String(f.pass || ''), h = cleanHandle(f.handle);
    if (!email || !pass) return say('err', 'Renseignez votre e-mail et votre mot de passe.'), App.render();
    if (su && !validHandle(h)) return say('err', errText('bad_handle')), App.render();
    run('auth', function () {
      if (su) {
        setPend(h);
        return Soc.sb.auth.signUp({ email: email, password: pass }).then(function (r) {
          if (r.error) throw r.error;
          if (r.data && r.data.session) { Soc.session = r.data.session; Soc.form.pass = ''; return loadAll().then(autoProfile); }
          say('ok', 'Compte créé. Confirmez votre e-mail (lien reçu par mail), puis connectez-vous.'); Soc.mode = 'login';
        });
      }
      return Soc.sb.auth.signInWithPassword({ email: email, password: pass }).then(function (r) {
        if (r.error) throw r.error; Soc.session = r.data.session; Soc.form.pass = ''; Soc.lastLoad = 0; return loadAll().then(autoProfile);
      });
    });
  }
  /* Compte sans profil mais pseudo déjà choisi à l'inscription : on le crée tout de suite */
  function autoProfile() {
    var h = pend(); if (Soc.profile !== null || !validHandle(h)) return;
    return q(Soc.sb.rpc('create_profile', { h: h })).then(function () { setPend(''); return reload(); }).catch(function (e) { say('err', errText(e)); });
  }
  function submitHandle() {
    var h = cleanHandle(Soc.form.handle || pend());
    if (!validHandle(h)) return say('err', errText('bad_handle')), App.render();
    run('handle', function () {
      return q(Soc.sb.rpc('create_profile', { h: h })).then(function () { setPend(''); Soc.form.handle = ''; return reload(); });
    }, 'Compte prêt !');
  }
  function submitFriend() {
    var h = cleanHandle(Soc.form.friend);
    if (!h) return;
    run('friend', function () {
      return q(Soc.sb.rpc('send_request', { h: h })).then(function (r) {
        Soc.form.friend = '';
        say('ok', r === 'accepted' ? '@' + h + ' et vous êtes maintenant amis !' : (r === 'already' ? 'Demande déjà envoyée ou déjà amis avec @' + h + '.' : 'Demande envoyée à @' + h + '.'));
        return reload();
      });
    });
  }
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f || !f.getAttribute || !f.getAttribute('data-soc')) return;
    e.preventDefault(); var k = f.getAttribute('data-soc');
    // lit les valeurs au cas où le navigateur a rempli les champs sans événement « input »
    ['email', 'handle', 'pass', 'friend'].forEach(function (n) { var el = f.querySelector('[data-n="' + n + '"]'); if (el) Soc.form[n] = el.value; });
    if (k === 'auth') submitAuth(); else if (k === 'handle') submitHandle(); else if (k === 'friend') submitFriend();
  });

  /* ---------- Actions : amis ---------- */
  A.socAccept = function (el) { var id = +el.dataset.id; run('acc', function () { return q(Soc.sb.rpc('respond_request', { req: id, accept: true })).then(reload); }, 'Ami ajouté'); };
  A.socDecline = function (el) { var id = +el.dataset.id; run('dec', function () { return q(Soc.sb.rpc('respond_request', { req: id, accept: false })).then(reload); }); };
  A.socRemove = function (el) {
    var id = +el.dataset.id; if (!window.confirm('Retirer @' + el.dataset.h + ' ?')) return;
    run('rm', function () { return q(Soc.sb.rpc('remove_friendship', { req: id })).then(reload); });
  };
  A.socFilter = function (el) { Soc.filter = Soc.filter === el.dataset.id ? null : el.dataset.id; App.render(); };
  A.socFriends = function () { say(); App.openModal({ t: 'friends' }); };
  A.openAcct = function () { say(); App.openModal({ t: 'socacct' }); };
  M.friends = function () {
    var fr_ = Soc.friends.filter(function (f) { return f.kind === 'friend'; }), out = Soc.friends.filter(function (f) { return f.kind === 'out'; });
    return '<div class="foodhero"><div class="fhn">Mes amis</div><div class="muted small">Ajoutez un ami avec son @pseudo</div></div>' + msgHtml() +
      '<form data-soc="friend" class="frow add"><input type="text" id="sf" autocapitalize="none" autocorrect="off" placeholder="@pseudo de votre ami" maxlength="21" value="' + esc(Soc.form.friend || '') + '" data-i="sform" data-n="friend"><button class="btn primary small" type="submit"' + (Soc.busy === 'friend' ? ' disabled' : '') + '>Ajouter</button></form>' +
      fr_.map(function (f) { return '<div class="frow">' + avatar(f.handle) + '<span class="grow">@' + esc(f.handle) + '</span><button class="iconbtn sm" data-a="socRemove" data-id="' + f.id + '" data-h="' + esc(f.handle) + '" aria-label="Retirer @' + esc(f.handle) + '">' + IC.x + '</button></div>'; }).join('') +
      out.map(function (f) { return '<div class="frow muted">' + avatar(f.handle) + '<span class="grow">@' + esc(f.handle) + ' <span class="tiny">· demande envoyée</span></span><button class="iconbtn sm" data-a="socRemove" data-id="' + f.id + '" data-h="' + esc(f.handle) + '" aria-label="Annuler la demande">' + IC.x + '</button></div>'; }).join('') +
      (!fr_.length && !out.length ? '<p class="tiny muted mt-s">Aucun ami pour l’instant. Demandez à vos amis leur @pseudo.</p>' : '') +
      '<button class="btn block mt" data-a="closeModal">Fermer</button>';
  };
  M.socacct = function () {
    var me = Soc.profile; if (!me) return '';
    var n = Soc.friends.filter(function (f) { return f.kind === 'friend'; }).length;
    return '<div class="center mt-s">' + avatar(me.handle, true) + '<div class="fhn mt-s">@' + esc(me.handle) + '</div><div class="muted small">' + n + ' ami' + (n > 1 ? 's' : '') + '</div></div>' + msgHtml() +
      '<button class="btn block mt" data-a="socLogout">Se déconnecter</button><button class="btn block danger mt-s" data-a="socDelAcc">Supprimer mon compte</button><button class="btn block mt-s" data-a="closeModal">Fermer</button>';
  };

  /* ---------- Réactions & photo plein écran ---------- */
  function findPost(id) { return Soc.feed.filter(function (x) { return x.id === id; })[0]; }
  A.react = function (el) {
    var p = findPost(el.dataset.id), k = el.dataset.k; if (!p || !Soc.sb) return;
    var f = { heart: 'rh', muscle: 'rm', fire: 'rf' }[k], mine = (p.mine || []).slice(), i = mine.indexOf(k);
    if (i >= 0) { mine.splice(i, 1); p[f] = Math.max(0, (p[f] || 0) - 1); } else { mine.push(k); p[f] = (p[f] || 0) + 1; }
    p.mine = mine; refresh();
    q(Soc.sb.rpc('toggle_reaction', { p: p.id, k: k })).catch(function (e) { say('err', errText(e)); reload().then(refresh); });
  };
  A.socPhoto = function (el) { App.openModal({ t: 'sphoto', id: el.dataset.id }); };
  M.sphoto = function (m) {
    var p = findPost(m.id); if (!p) return '<p class="muted center">Photo introuvable.</p><button class="btn block mt" data-a="closeModal">Fermer</button>';
    var u = Soc.urls[p.path];
    return '<div class="ph">' + avatar(p.handle) + '<div class="grow"><b>@' + esc(p.handle) + '</b><div class="tiny muted">' + (p.slot ? esc(SLL[p.slot]) + ' • ' : '') + esc(when(p.created_at)) + '</div></div><button class="iconbtn sm" data-a="closeModal" aria-label="Fermer">' + IC.x + '</button></div>' +
      (u ? '<img class="pimg" alt="Photo de repas" src="' + esc(u.u) + '">' : '<div class="pimg pskel"></div>') +
      ((p.caption || p.kcal) ? '<p class="pcap">' + esc(p.caption || '') + (p.kcal ? ' <span class="pk num">· ' + nf(p.kcal) + ' kcal</span>' : '') + '</p>' : '') + reactHtml(p);
  };
  A.postMenu = function (el) { App.openModal({ t: 'postact', id: el.dataset.id }); };
  M.postact = function (m) {
    return '<div class="foodhero"><div class="fhn">Cette photo</div></div><button class="btn block danger" data-a="delPost" data-id="' + esc(m.id) + '">🗑 Supprimer la photo</button><button class="btn block mt-s" data-a="closeModal">Annuler</button>';
  };

  /* ---------- Actions : photos ---------- */
  function prep(file) {
    var tries = [[1080, 0.72], [900, 0.6], [720, 0.5]];
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var w = img.naturalWidth, h = img.naturalHeight, i = 0;
        (function go() {
          var t = tries[i], k = Math.min(1, t[0] / Math.max(w, h)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          c.toBlob(function (b) {
            if (!b) return rej(new Error('image'));
            if (b.size > 900 * 1024 && ++i < tries.length) return go();
            b.size > 1000 * 1024 ? rej(new Error('exceeded')) : res(b);
          }, 'image/jpeg', t[1]);
        })();
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Format de photo non pris en charge.')); };
      img.src = url;
    });
  }
  A.openPost = function () {
    if (Soc.draft && Soc.draft.url) URL.revokeObjectURL(Soc.draft.url);
    Soc.draft = { slot: guessSlot(), cap: '', blob: null, url: '', kcalOn: true }; say(); App.openModal({ t: 'post' });
  };
  M.post = function () {
    var d = Soc.draft || { slot: null, cap: '', kcalOn: true }, b = Soc.busy === 'post', me = Soc.profile || { handle: '?' }, ill = App.ILL || {};
    var kc = slotKcal(d.slot);
    return '<div class="pshd"><button class="iconbtn" data-a="closeModal" aria-label="Fermer">' + IC.x + '</button><b>Poster un repas</b><span></span></div>' + msgHtml() +
      '<div class="pprev">' + (d.url ? '<img alt="Aperçu" src="' + esc(d.url) + '"><div class="pchg"><label class="chip" for="pcam">📷 Reprendre</label><label class="chip" for="pgal">🖼 Galerie</label></div>'
        : '<div class="pempty"><label class="btn primary" for="pcam"><span class="bi">' + IC.cam + '</span>Prendre une photo</label><label class="btn" for="pgal">🖼 Choisir dans la galerie</label></div>') + '</div>' +
      '<input class="vh" type="file" id="pcam" accept="image/*" capture="environment" data-c="pfile"><input class="vh" type="file" id="pgal" accept="image/*" data-c="pfile">' +
      '<div class="pwho">' + avatar(me.handle) + '<b class="grow">@' + esc(me.handle) + '</b><span class="pill">👥 Amis</span></div>' +
      '<div class="psl">Repas</div><div class="slotgrid">' + ['b', 'm', 'd', 's'].map(function (x) {
        return '<button type="button" class="slt' + (d.slot === x ? ' on' : '') + '" data-a="pslot" data-slot="' + x + '"><span class="si">' + (ill[x] || '') + '</span><span>' + SLN[x] + '</span></button>'; }).join('') + '</div>' +
      (kc > 0 ? '<button type="button" class="kswitch' + (d.kcalOn ? ' on' : '') + '" data-a="pkcal" role="switch" aria-checked="' + (d.kcalOn ? 'true' : 'false') + '"><span class="sw"><i></i></span><span class="grow">Afficher mes kcal <b class="num">(' + nf(kc) + ')</b></span></button>' : '') +
      '<label class="field"><input type="text" id="pcap" maxlength="200" placeholder="Ajouter une légende…" aria-label="Légende" value="' + esc(d.cap || '') + '" data-i="pcap"></label>' +
      '<button class="btn primary block big" data-a="postPublish"' + (!d.blob || b ? ' disabled' : '') + '><span class="bi">' + IC.send + '</span>' + (b ? 'Envoi…' : 'Publier') + '</button>';
  };
  I.pcap = function (el) { if (Soc.draft) Soc.draft.cap = el.value; };
  I.pfile = function (el) {
    var f = el.files && el.files[0]; if (!f || !Soc.draft) return;
    var cap = $('pcap'); if (cap) Soc.draft.cap = cap.value;
    say(); prep(f).then(function (b) {
      if (Soc.draft.url) URL.revokeObjectURL(Soc.draft.url);
      Soc.draft.blob = b; Soc.draft.url = URL.createObjectURL(b);
    }).catch(function (e) { say('err', errText(e)); }).then(refresh);
  };
  A.pslot = function (el) {
    var cap = $('pcap'); if (cap && Soc.draft) Soc.draft.cap = cap.value;
    Soc.draft.slot = el.dataset.slot; ui.modalKeep = true; App.render();
  };
  A.pkcal = function () { var cap = $('pcap'); if (cap && Soc.draft) Soc.draft.cap = cap.value; Soc.draft.kcalOn = !Soc.draft.kcalOn; ui.modalKeep = true; App.render(); };
  A.postPublish = function () {
    var d = Soc.draft, cap = $('pcap'); if (!d || !d.blob || Soc.busy) return;
    if (cap) d.cap = cap.value;
    var uid = Soc.session && Soc.session.user && Soc.session.user.id, path = uid + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
    var row = { path: path, caption: (d.cap || '').trim() || null, slot: d.slot || null }, kc = d.kcalOn ? slotKcal(d.slot) : 0;
    if (kc > 0) row.kcal = Math.min(5000, kc);
    run('post', function () {
      return Soc.sb.storage.from('meals').upload(path, d.blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) {
        if (r.error) throw r.error;
        return q(Soc.sb.from('posts').insert(row)).catch(function (e) {
          return Soc.sb.storage.from('meals').remove([path]).then(function () { throw e; }, function () { throw e; });
        });
      }).then(function () {
        if (d.url) URL.revokeObjectURL(d.url); Soc.draft = null; ui.modal = null; return reload();
      });
    }, 'Photo publiée');
  };
  A.delPost = function (el) {
    var id = el.dataset.id, p = findPost(id); if (!p) return;
    ui.modal = null;
    if (!window.confirm('Supprimer cette photo ?')) return App.render();
    run('delp', function () {
      return Soc.sb.storage.from('meals').remove([p.path]).then(function () { return q(Soc.sb.from('posts').delete().eq('id', id)); }).then(reload);
    }, 'Photo supprimée');
  };
  A.socDelAcc = function () {
    if (!window.confirm('Supprimer définitivement votre compte, vos amis et vos photos en ligne ? (Vos données de suivi sur cet appareil ne sont pas touchées.)')) return;
    ui.modal = null;
    run('delacc', function () {
      return q(Soc.sb.from('posts').select('path').eq('user_id', Soc.profile.id)).then(function (rows) {
        var ps = (rows || []).map(function (x) { return x.path; });
        return ps.length ? Soc.sb.storage.from('meals').remove(ps) : null;
      }).then(function () { return q(Soc.sb.rpc('delete_my_account')); })
        .then(function () { return Soc.sb.auth.signOut().catch(function () {}); }).then(reset);
    }, 'Compte supprimé');
  };
  /* Au retour au premier plan : nouvelles photos / demandes (pastille de l'accueil, URL de photos fraîches) */
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !Soc.enabled) return;
    if (Soc.st === 'ready' && Soc.session && !Soc.loading && !Soc.busy && Date.now() - Soc.lastLoad > 30000) reload().then(afterLoad);
    else if (Soc.st === 'idle') peek();
  });
  setTimeout(peek, 1500);
  /* social.js se charge après le premier rendu : on redessine pour faire apparaître l'icône Amis de l'accueil */
  if (Soc.enabled) setTimeout(function () { if (App.render && !ui.modal) App.render(); }, 0);
})();
