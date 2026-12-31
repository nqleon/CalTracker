NutriMuscu — PWA de suivi nutritionnel pour la musculation
==========================================================

CONTENU
  index.html, style.css, *.js, sw.js, manifest.webmanifest, icons/
  Aucune dépendance, aucun serveur applicatif : ce sont des fichiers statiques.

MISE EN LIGNE (une seule fois, HTTPS obligatoire pour l'installation)
  Déposez tout le dossier sur un hébergeur statique gratuit, par exemple :
  - Netlify Drop (app.netlify.com/drop) : glisser-déposer le dossier
  - Cloudflare Pages, GitHub Pages, Vercel
  Ouvrez ensuite l'adresse obtenue sur le téléphone.

INSTALLATION
  iPhone  : Safari > Partager > Sur l'écran d'accueil
  Android : Chrome > menu ⋮ > Installer l'application
  Après la première ouverture avec connexion, tout fonctionne hors ligne.

DONNÉES
  Tout est stocké localement (localStorage) sur l'appareil.
  Plus > Mes données : export / import JSON, CSV poids et journal.
  Pensez à exporter régulièrement une sauvegarde.

MISE À JOUR
  Modifiez les fichiers, puis changez la constante VERSION dans sw.js
  pour que les téléphones rechargent la nouvelle version.

TEST LOCAL
  python3 -m http.server 8000   puis   http://localhost:8000

RACCOURCIS (v28)
  Glisser à gauche / à droite sur Accueil ou Repas : jour suivant / précédent.
  Ordinateur : n = ajouter, flèches = changer de jour, / = rechercher, Échap = fermer.
  Icône de l'écran d'accueil (Android) : appui long > Ajouter un repas / de l'eau / Noter mon poids.
  Liens directs : ?a=add, ?a=water, ?a=weight.
  Suppression : un bouton « Annuler » apparaît quelques secondes (aliment, pesée, boisson, mesures, repas, plan).

WRAPPED MENSUEL (v29)
Chaque début de mois, une bannière « Votre Wrapped est prêt » apparaît sur l'accueil (si le mois précédent compte au moins 5 jours notés). Des slides animées façon stories : jours notés, protéines, aliment du mois, repas phare, calories dans la cible, eau, poids, meilleure série, profil du mois. Toucher à droite/gauche pour avancer/reculer, maintenir pour mettre en pause, glisser vers le bas pour fermer. Plus → Wrapped permet de revoir les mois passés, et le bouton Partager crée une image. Tout est calculé sur l'appareil.

COULEUR DE L'APPLI (v30)
Plus → Apparence : 8 couleurs prêtes (Bleu = couleur d'origine) ou un sélecteur libre. La couleur choisie change l'accent, les boutons, les halos du fond et l'anneau des calories, en clair comme en sombre, et reste mémorisée. Les couleurs des macros (protéines, glucides, lipides) ne changent pas, pour rester lisibles.

BANNIÈRES (v31)
Une seule bannière par jour en haut de l'accueil, montrée à la première ouverture du jour puis plus. L'en-tête reste collé tout en haut de l'écran (plus d'écart visible sous la barre d'état de l'iPhone).


JOURNAL DE TRADING (v32)
Deuxième application dans la même appli : l'écran d'accueil propose CalTracker ou le Journal de trading. Dans chaque appli, une pastille « ⇄ » (en haut) permet de passer à l'autre ; Plus → « Accueil des applis » revient au choix, et le raccourci « Journal de trading » ouvre directement le journal (?a=trade).
Tout est vierge au départ : aucun trade, objectif, compte ni liste préremplie à part des listes de départ modifiables (playbook, confluences, etc.).
- Tableau : P&L total par période, performance, courbe cumulée, semaine, score et psychologie, objectifs, actualités économiques (désactivées par défaut, service externe).
- Journal : trades en cartes ou liste, ajout complet (Simple / Avancé / Jour sans trade), ajout rapide, captures, fusion, doublon, recherche, filtres, vue quotidienne (plan, trades, bilan, calendrier) et hebdomadaire.
- Analyses : vue d'ensemble, performance, temps, psychologie, constats, risque ; filtres communs.
- Plus : objectifs, comptes, listes personnalisées, import/export CSV, sauvegarde JSON avec images, couleur et thème, devise, masquer le P&L.
Les données du journal sont séparées de celles de CalTracker (clé caltracker-trade-v1, images dans IndexedDB) et restent sur l'appareil.
