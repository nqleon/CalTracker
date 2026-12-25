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
