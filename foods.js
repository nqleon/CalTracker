/* Rayons, rôles et repas restaurant prédéfinis. La base d'aliments est dans foods2.js. */
(function () {
  var SECTIONS = [
    ['fl', 'Fruits & légumes'],
    ['bo', 'Boulangerie'],
    ['vp', 'Boucherie & poissonnerie'],
    ['cr', 'Crèmerie & œufs'],
    ['ep', 'Épicerie'],
    ['su', 'Surgelés'],
    ['hn', 'Huiles, noix & douceurs'],
    ['bq', 'Boissons'],
    ['pr', 'Plats préparés & restauration'],
    ['co', 'Compléments'],
    ['au', 'Autres']
  ];
  window.SECTIONS = SECTIONS;
  window.ROLES = { P: 'Protéine', C: 'Féculent / glucides', F: 'Lipides', V: 'Légume', R: 'Fruit / accompagnement', X: 'Plat complet / autre' };
  window.RESTO_PRESETS = [
    { n: 'Burger + frites', k: 1100, p: 40, c: 105, f: 55 },
    { n: 'Pizza (entière)', k: 880, p: 36, c: 105, f: 34 },
    { n: 'Bistrot : entrée + plat + dessert', k: 1250, p: 45, c: 120, f: 65 },
    { n: 'Plat de pâtes (resto italien)', k: 950, p: 30, c: 120, f: 38 },
    { n: 'Kebab / sandwich garni', k: 950, p: 40, c: 85, f: 50 },
    { n: 'Sushis (12–16 pièces + soupe)', k: 650, p: 30, c: 100, f: 12 },
    { n: 'Salade composée + dessert', k: 700, p: 30, c: 55, f: 38 }
  ];
})();
