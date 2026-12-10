/* Base d'aliments par défaut (valeurs pour 100 g, ordre de grandeur CIQUAL / USDA).
   [id, nom, rayon, rôle, kcal, prot, gluc, lip, portion(g), créneaux, actif, pièce(g), nom pièce]
   rôles : P protéine · C féculent/glucides · F lipides · V légume · R fruit/accompagnement
   créneaux : b petit-déj · m repas · s collation */
(function () {
  const SECTIONS = [
    ['fl', 'Fruits & légumes'],
    ['bo', 'Boulangerie'],
    ['vp', 'Boucherie & poissonnerie'],
    ['cr', 'Crèmerie & œufs'],
    ['ep', 'Épicerie'],
    ['su', 'Surgelés'],
    ['hn', 'Huiles, noix & douceurs'],
    ['co', 'Compléments'],
    ['au', 'Autres']
  ];
  const RAW = [
    // Fruits & légumes
    ['banane', 'Banane', 'fl', 'R', 90, 1, 20, 0.3, 120, 'bs', 1, 120, 'banane'],
    ['pomme', 'Pomme', 'fl', 'R', 55, 0.3, 12, 0.2, 150, 'bs', 1, 150, 'pomme'],
    ['orange', 'Orange', 'fl', 'R', 47, 1, 10, 0.2, 150, 'bs', 0, 150, 'orange'],
    ['kiwi', 'Kiwi', 'fl', 'R', 55, 1.1, 11, 0.5, 160, 'bs', 0, 80, 'kiwi'],
    ['fruitsrouges', 'Fruits rouges', 'fl', 'R', 45, 0.8, 8, 0.3, 100, 'bs', 0],
    ['brocoli', 'Brocoli', 'fl', 'V', 35, 3, 4, 0.4, 200, 'm', 1],
    ['haricotsverts', 'Haricots verts', 'fl', 'V', 30, 2, 4, 0.2, 200, 'm', 1],
    ['epinards', 'Épinards', 'fl', 'V', 25, 3, 1.5, 0.4, 150, 'm', 0],
    ['courgette', 'Courgette', 'fl', 'V', 18, 1.3, 2, 0.3, 200, 'm', 0],
    ['carottes', 'Carottes', 'fl', 'V', 35, 0.8, 7, 0.2, 150, 'm', 0],
    ['tomates', 'Tomates', 'fl', 'V', 20, 0.9, 3, 0.2, 150, 'm', 0],
    ['salade', 'Salade verte', 'fl', 'V', 15, 1.2, 1.5, 0.2, 100, 'm', 0],
    ['poivron', 'Poivron', 'fl', 'V', 28, 1, 5, 0.3, 150, 'm', 0],
    ['champignons', 'Champignons', 'fl', 'V', 22, 3, 0.5, 0.3, 150, 'm', 0],
    ['pdt', 'Pomme de terre (crue)', 'fl', 'C', 80, 2, 17, 0.1, 250, 'm', 1],
    ['patatedouce', 'Patate douce (crue)', 'fl', 'C', 86, 1.6, 20, 0.1, 250, 'm', 0],
    ['avocat', 'Avocat (chair)', 'fl', 'F', 160, 2, 2, 15, 60, 'm', 0],
    // Boulangerie
    ['paincomplet', 'Pain complet', 'bo', 'C', 250, 9, 44, 2.5, 70, 'bm', 1, 35, 'tranche'],
    ['baguette', 'Baguette', 'bo', 'C', 275, 9, 55, 1, 80, 'm', 0],
    ['wrap', 'Wrap / tortilla', 'bo', 'C', 300, 8, 50, 7, 60, 'm', 0, 60, 'wrap'],
    // Boucherie & poissonnerie
    ['poulet', 'Blanc de poulet (cru)', 'vp', 'P', 110, 23, 0, 1.5, 150, 'm', 1],
    ['dinde', 'Escalope de dinde (cru)', 'vp', 'P', 105, 22, 0, 1.5, 150, 'm', 0],
    ['boeuf5', 'Bœuf haché 5 % MG (cru)', 'vp', 'P', 125, 21, 0, 5, 130, 'm', 1],
    ['boeuf15', 'Bœuf haché 15 % MG (cru)', 'vp', 'P', 215, 18, 0, 15, 130, 'm', 0],
    ['steak', 'Steak / bavette (cru)', 'vp', 'P', 140, 21, 0, 6, 150, 'm', 0],
    ['porc', 'Filet mignon de porc (cru)', 'vp', 'P', 120, 21, 0, 3.5, 150, 'm', 0],
    ['jambon', 'Jambon blanc', 'vp', 'P', 105, 18, 1, 3, 90, 'bs', 0, 45, 'tranche'],
    ['saumon', 'Saumon (cru)', 'vp', 'P', 200, 20, 0, 13, 130, 'm', 0],
    ['cabillaud', 'Cabillaud (cru)', 'vp', 'P', 80, 18, 0, 0.7, 170, 'm', 0],
    ['crevettes', 'Crevettes cuites', 'vp', 'P', 95, 20, 0, 1, 130, 'm', 0],
    // Crèmerie & œufs
    ['oeufs', 'Œufs', 'cr', 'P', 143, 12.6, 0.7, 9.5, 165, 'bm', 1, 55, 'œuf'],
    ['blancsoeufs', 'Blancs d’œufs', 'cr', 'P', 48, 10.5, 0.7, 0.2, 150, 'b', 0],
    ['skyr', 'Skyr nature', 'cr', 'P', 62, 11, 4, 0.2, 200, 'bs', 1],
    ['fromageblanc', 'Fromage blanc 0 %', 'cr', 'P', 46, 7.5, 4, 0.2, 200, 'bs', 1],
    ['cottage', 'Cottage cheese', 'cr', 'P', 95, 11, 3.5, 4, 150, 'bs', 0],
    ['emmental', 'Emmental râpé', 'cr', 'F', 380, 28, 0.5, 29, 25, 'm', 0],
    ['beurre', 'Beurre', 'cr', 'F', 745, 0.7, 0.5, 82, 10, 'b', 0],
    ['lait', 'Lait demi-écrémé', 'cr', 'R', 46, 3.2, 4.8, 1.5, 250, 'bs', 0],
    // Épicerie
    ['riz', 'Riz (cru)', 'ep', 'C', 355, 7, 78, 0.7, 90, 'm', 1],
    ['pates', 'Pâtes (crues)', 'ep', 'C', 355, 12, 72, 1.5, 90, 'm', 1],
    ['semoule', 'Semoule (crue)', 'ep', 'C', 360, 12, 73, 1.5, 90, 'm', 0],
    ['quinoa', 'Quinoa (cru)', 'ep', 'C', 368, 14, 64, 6, 80, 'm', 0],
    ['flocons', 'Flocons d’avoine', 'ep', 'C', 372, 13.5, 58, 7, 60, 'b', 1],
    ['galettes', 'Galettes de riz', 'ep', 'C', 385, 8, 80, 3, 36, 'bs', 0, 9, 'galette'],
    ['cereales', 'Céréales petit-déj', 'ep', 'C', 375, 7, 84, 1, 50, 'b', 0],
    ['lentilles', 'Lentilles (cuites, boîte)', 'ep', 'C', 116, 9, 19, 0.5, 200, 'm', 0],
    ['poischiches', 'Pois chiches (cuits, boîte)', 'ep', 'C', 140, 8, 20, 2.5, 150, 'm', 0],
    ['haricotsrouges', 'Haricots rouges (cuits, boîte)', 'ep', 'C', 110, 8, 15, 0.5, 150, 'm', 0],
    ['thon', 'Thon au naturel (boîte)', 'ep', 'P', 110, 25, 0, 1, 110, 'm', 1],
    ['compote', 'Compote sans sucre ajouté', 'ep', 'R', 45, 0.4, 10, 0.1, 100, 'bs', 0],
    ['sauce', 'Sauce tomate nature', 'ep', 'V', 35, 1.5, 6, 0.5, 100, 'm', 0],
    ['miel', 'Miel', 'ep', 'C', 305, 0.3, 76, 0, 15, 'b', 0],
    ['confiture', 'Confiture', 'ep', 'C', 250, 0.4, 60, 0, 20, 'b', 0],
    // Surgelés
    ['legsurg', 'Légumes surgelés (mélange)', 'su', 'V', 35, 2, 5, 0.4, 200, 'm', 0],
    ['frsurg', 'Fruits rouges surgelés', 'su', 'R', 45, 0.8, 8, 0.3, 100, 'bs', 0],
    // Huiles, noix & douceurs
    ['huile', 'Huile d’olive', 'hn', 'F', 900, 0, 0, 100, 10, 'bm', 1],
    ['amandes', 'Amandes', 'hn', 'F', 590, 21, 9, 52, 20, 'bs', 1],
    ['noix', 'Noix', 'hn', 'F', 650, 15, 7, 65, 20, 'bs', 0],
    ['cacahuete', 'Beurre de cacahuète', 'hn', 'F', 600, 25, 13, 50, 20, 'bs', 1],
    ['chocolat', 'Chocolat noir 70 %', 'hn', 'F', 560, 8, 35, 40, 15, 's', 0],
    // Compléments
    ['whey', 'Whey (poudre)', 'co', 'P', 400, 80, 6, 6, 30, 'bs', 0, 30, 'dose'],
    ['barre', 'Barre protéinée', 'co', 'P', 360, 33, 30, 12, 60, 's', 0, 60, 'barre']
  ];
  window.SECTIONS = SECTIONS;
  window.ROLES = { P: 'Protéine', C: 'Féculent / glucides', F: 'Lipides', V: 'Légume', R: 'Fruit / accompagnement' };
  window.FOODS_DEFAULT = RAW.map(function (r) {
    var o = { id: r[0], n: r[1], s: r[2], r: r[3], k: r[4], p: r[5], c: r[6], f: r[7], pg: r[8], sl: r[9], en: !!r[10] };
    if (r[11]) { o.pc = r[11]; o.pn = r[12]; }
    return o;
  });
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
