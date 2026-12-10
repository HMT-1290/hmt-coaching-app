// Aliments de base HMT (valeurs moyennes pour 100 g, cuits quand précisé — tables suisses/ANSES arrondies)
export type Food = {
  max?: number; // portion maximale raisonnable (g)
  id: string;
  name: string;
  kcal: number;
  p: number; // protéines g
  c: number; // glucides g
  f: number; // lipides g
  role: 'protein' | 'carb' | 'fat' | 'veg' | 'fruit' | 'dairy';
  tags?: ('meat' | 'fish' | 'egg' | 'dairy' | 'gluten')[];
  unit?: { label: string; grams: number }; // portion pratique (ex. 1 œuf = 60 g)
};

export const FOODS: Food[] = [
  // Protéines
  { id: 'chicken', max: 250, name: 'Blanc de poulet (cuit)', kcal: 150, p: 31, c: 0, f: 3, role: 'protein', tags: ['meat'] },
  { id: 'turkey', max: 250, name: 'Escalope de dinde (cuite)', kcal: 135, p: 29, c: 0, f: 2, role: 'protein', tags: ['meat'] },
  { id: 'beef5', max: 220, name: 'Bœuf haché 5 % (cuit)', kcal: 170, p: 27, c: 0, f: 7, role: 'protein', tags: ['meat'] },
  { id: 'salmon', max: 220, name: 'Saumon (cuit)', kcal: 205, p: 25, c: 0, f: 12, role: 'protein', tags: ['fish'] },
  { id: 'cod', max: 250, name: 'Cabillaud (cuit)', kcal: 105, p: 23, c: 0, f: 1, role: 'protein', tags: ['fish'] },
  { id: 'tuna', max: 200, name: 'Thon au naturel', kcal: 115, p: 26, c: 0, f: 1, role: 'protein', tags: ['fish'] },
  { id: 'eggs', max: 240, name: 'Œufs', kcal: 145, p: 12.5, c: 0.5, f: 10, role: 'protein', tags: ['egg'], unit: { label: 'œuf', grams: 60 } },
  { id: 'tofu', max: 250, name: 'Tofu ferme', kcal: 145, p: 15, c: 2, f: 8.5, role: 'protein' },
  { id: 'tempeh', max: 200, name: 'Tempeh', kcal: 195, p: 20, c: 8, f: 11, role: 'protein' },
  { id: 'lentils', max: 300, name: 'Lentilles (cuites)', kcal: 115, p: 9, c: 17, f: 0.5, role: 'protein' },
  { id: 'chickpeas', max: 300, name: 'Pois chiches (cuits)', kcal: 140, p: 8, c: 20, f: 2.5, role: 'protein' },
  { id: 'whey', max: 40, name: 'Whey protéine (poudre)', kcal: 380, p: 78, c: 6, f: 5, role: 'protein', tags: ['dairy'], unit: { label: 'dose', grams: 30 } },
  { id: 'vegprot', max: 40, name: 'Protéine végétale (poudre)', kcal: 380, p: 75, c: 5, f: 7, role: 'protein', unit: { label: 'dose', grams: 30 } },
  // Laitiers
  { id: 'skyr', max: 300, name: 'Skyr nature', kcal: 63, p: 11, c: 4, f: 0.2, role: 'dairy', tags: ['dairy'] },
  { id: 'cottage', max: 250, name: 'Cottage cheese', kcal: 98, p: 11, c: 3.5, f: 4.3, role: 'dairy', tags: ['dairy'] },
  { id: 'greek', max: 300, name: 'Yaourt grec 2 %', kcal: 75, p: 10, c: 4, f: 2, role: 'dairy', tags: ['dairy'] },
  { id: 'soyyog', max: 250, name: 'Yaourt au soja nature', kcal: 50, p: 4, c: 2, f: 2.5, role: 'dairy' },
  // Glucides
  { id: 'oats', max: 120, name: "Flocons d'avoine", kcal: 370, p: 13, c: 59, f: 7, role: 'carb', tags: ['gluten'] },
  { id: 'rice', max: 350, name: 'Riz basmati (cuit)', kcal: 130, p: 2.7, c: 28, f: 0.3, role: 'carb' },
  { id: 'quinoa', max: 350, name: 'Quinoa (cuit)', kcal: 120, p: 4.4, c: 21, f: 1.9, role: 'carb' },
  { id: 'pasta', max: 350, name: 'Pâtes complètes (cuites)', kcal: 150, p: 6, c: 29, f: 1, role: 'carb', tags: ['gluten'] },
  { id: 'potato', max: 450, name: 'Pommes de terre (cuites)', kcal: 85, p: 2, c: 19, f: 0.1, role: 'carb' },
  { id: 'sweetpotato', max: 400, name: 'Patate douce (cuite)', kcal: 90, p: 2, c: 21, f: 0.2, role: 'carb' },
  { id: 'bread', max: 160, name: 'Pain complet', kcal: 245, p: 9, c: 43, f: 3, role: 'carb', tags: ['gluten'], unit: { label: 'tranche', grams: 40 } },
  { id: 'ricecake', max: 45, name: 'Galettes de riz', kcal: 385, p: 8, c: 81, f: 3, role: 'carb', unit: { label: 'galette', grams: 9 } },
  // Fruits
  { id: 'banana', name: 'Banane', kcal: 90, p: 1.1, c: 20, f: 0.3, role: 'fruit', unit: { label: 'banane', grams: 120 } },
  { id: 'apple', name: 'Pomme', kcal: 54, p: 0.3, c: 12, f: 0.2, role: 'fruit', unit: { label: 'pomme', grams: 150 } },
  { id: 'berries', name: 'Fruits rouges', kcal: 45, p: 1, c: 8, f: 0.4, role: 'fruit' },
  // Lipides
  { id: 'olive', max: 25, name: "Huile d'olive", kcal: 900, p: 0, c: 0, f: 100, role: 'fat', unit: { label: 'c. à soupe', grams: 10 } },
  { id: 'almonds', max: 40, name: 'Amandes', kcal: 600, p: 21, c: 7, f: 52, role: 'fat' },
  { id: 'avocado', max: 150, name: 'Avocat', kcal: 160, p: 2, c: 2, f: 15, role: 'fat' },
  { id: 'pb', max: 30, name: 'Beurre de cacahuète', kcal: 600, p: 25, c: 12, f: 50, role: 'fat', unit: { label: 'c. à soupe', grams: 15 } },
  // Compléments de la bibliothèque d'idées
  { id: 'milk', name: 'Lait demi-écrémé', kcal: 46, p: 3.4, c: 4.8, f: 1.5, role: 'dairy', tags: ['dairy'] },
  { id: 'soymilk', name: 'Boisson soja nature', kcal: 40, p: 3.5, c: 1, f: 2, role: 'dairy' },
  { id: 'wrap', name: 'Galette de blé complet (wrap)', kcal: 300, p: 9, c: 50, f: 7, role: 'carb', tags: ['gluten'], unit: { label: 'wrap', grams: 60 } },
  { id: 'feta', name: 'Feta', kcal: 265, p: 14, c: 1, f: 22, role: 'dairy', tags: ['dairy'] },
  { id: 'mozza', name: 'Mozzarella light', kcal: 165, p: 18, c: 1, f: 10, role: 'dairy', tags: ['dairy'] },
  { id: 'gruyere', name: 'Gruyère', kcal: 410, p: 29, c: 0, f: 32, role: 'dairy', tags: ['dairy'] },
  { id: 'hummus', name: 'Houmous', kcal: 250, p: 7, c: 14, f: 18, role: 'fat' },
  { id: 'honey', name: 'Miel', kcal: 320, p: 0.3, c: 80, f: 0, role: 'carb', unit: { label: 'c. à café', grams: 7 } },
  { id: 'choco', name: 'Chocolat noir 85 %', kcal: 600, p: 11, c: 20, f: 50, role: 'fat', unit: { label: 'carré', grams: 10 } },
  { id: 'nuts', name: 'Noix mélangées', kcal: 640, p: 18, c: 12, f: 58, role: 'fat' },
  { id: 'shrimp', name: 'Crevettes (cuites)', kcal: 100, p: 22, c: 0, f: 1, role: 'protein', tags: ['fish'] },
  { id: 'ham', name: 'Jambon cuit dégraissé', kcal: 110, p: 20, c: 1, f: 3, role: 'protein', tags: ['meat'] },
  { id: 'kiwi', name: 'Kiwi', kcal: 60, p: 1, c: 13, f: 0.5, role: 'fruit', unit: { label: 'kiwi', grams: 80 } },
  { id: 'orange', name: 'Orange', kcal: 47, p: 0.9, c: 11, f: 0.1, role: 'fruit', unit: { label: 'orange', grams: 150 } },
  { id: 'dates', name: 'Dattes', kcal: 280, p: 2.5, c: 67, f: 0.4, role: 'fruit', unit: { label: 'datte', grams: 8 } },
  { id: 'granola', name: 'Granola', kcal: 450, p: 10, c: 60, f: 18, role: 'carb', tags: ['gluten'] },
  { id: 'chia', name: 'Graines de chia', kcal: 490, p: 17, c: 8, f: 31, role: 'fat', unit: { label: 'c. à soupe', grams: 12 } },
  { id: 'spinach', name: 'Épinards', kcal: 25, p: 2.9, c: 1.5, f: 0.4, role: 'veg' },
  { id: 'tomato', name: 'Tomates', kcal: 20, p: 0.9, c: 3, f: 0.2, role: 'veg' },
  { id: 'soup', name: 'Soupe de légumes', kcal: 35, p: 1.2, c: 5, f: 1, role: 'veg' },
  // Légumes
  { id: 'broccoli', name: 'Brocoli', kcal: 35, p: 3, c: 4, f: 0.4, role: 'veg' },
  { id: 'greenbeans', name: 'Haricots verts', kcal: 30, p: 2, c: 4, f: 0.2, role: 'veg' },
  { id: 'salad', name: 'Salade mêlée et crudités', kcal: 20, p: 1.3, c: 2.5, f: 0.2, role: 'veg' },
  { id: 'roastveg', name: 'Légumes rôtis (courgette, poivron)', kcal: 40, p: 1.5, c: 6, f: 0.5, role: 'veg' },
  // --- Élargissement « frigo » (10.12) : de quoi décrire un frigo ordinaire.
  // Valeurs pour 100 g, tables suisses OSAV / CIQUAL arrondies, cuits quand précisé.
  // Protéines
  { id: 'sardines', max: 200, name: 'Sardines (boîte, égouttées)', kcal: 220, p: 25, c: 0, f: 13, role: 'protein', tags: ['fish'] },
  { id: 'mackerel', max: 200, name: 'Maquereau (cuit)', kcal: 230, p: 24, c: 0, f: 15, role: 'protein', tags: ['fish'] },
  { id: 'trout', max: 220, name: 'Truite (cuite)', kcal: 150, p: 23, c: 0, f: 6, role: 'protein', tags: ['fish'] },
  { id: 'porkfilet', max: 220, name: 'Filet de porc (cuit)', kcal: 165, p: 30, c: 0, f: 5, role: 'protein', tags: ['meat'] },
  { id: 'chickenthigh', max: 220, name: 'Cuisse de poulet sans peau (cuite)', kcal: 185, p: 26, c: 0, f: 9, role: 'protein', tags: ['meat'] },
  { id: 'beefsteak', max: 220, name: 'Steak de bœuf (cuit)', kcal: 200, p: 30, c: 0, f: 9, role: 'protein', tags: ['meat'] },
  { id: 'seitan', max: 200, name: 'Seitan', kcal: 145, p: 25, c: 6, f: 2, role: 'protein', tags: ['gluten'] },
  { id: 'edamame', max: 250, name: 'Edamame (écossés, cuits)', kcal: 125, p: 11, c: 9, f: 5, role: 'protein' },
  { id: 'redbeans', max: 300, name: 'Haricots rouges (cuits)', kcal: 125, p: 8.5, c: 20, f: 0.5, role: 'protein' },
  { id: 'whitebeans', max: 300, name: 'Haricots blancs (cuits)', kcal: 130, p: 9, c: 21, f: 0.6, role: 'protein' },
  { id: 'smokedsalmon', max: 120, name: 'Saumon fumé', kcal: 180, p: 22, c: 0, f: 10, role: 'protein', tags: ['fish'] },
  // Laitiers
  { id: 'fromageblanc', max: 300, name: 'Fromage blanc 0 %', kcal: 47, p: 8, c: 4, f: 0.2, role: 'dairy', tags: ['dairy'] },
  { id: 'ricotta', max: 200, name: 'Ricotta', kcal: 150, p: 11, c: 3, f: 10, role: 'dairy', tags: ['dairy'] },
  { id: 'parmesan', max: 60, name: 'Parmesan', kcal: 400, p: 33, c: 0, f: 29, role: 'dairy', tags: ['dairy'] },
  { id: 'kefir', max: 300, name: 'Kéfir nature', kcal: 55, p: 3.3, c: 4.5, f: 2.5, role: 'dairy', tags: ['dairy'] },
  // Glucides
  { id: 'couscous', max: 350, name: 'Semoule de couscous (cuite)', kcal: 115, p: 4, c: 23, f: 0.2, role: 'carb', tags: ['gluten'] },
  { id: 'bulgur', max: 350, name: 'Boulgour (cuit)', kcal: 110, p: 3.5, c: 22, f: 0.3, role: 'carb', tags: ['gluten'] },
  { id: 'buckwheat', max: 350, name: 'Sarrasin (cuit)', kcal: 115, p: 4, c: 22, f: 1, role: 'carb' },
  { id: 'polenta', max: 350, name: 'Polenta (cuite)', kcal: 85, p: 2, c: 18, f: 0.4, role: 'carb' },
  { id: 'ricenoodles', max: 300, name: 'Nouilles de riz (cuites)', kcal: 110, p: 2, c: 25, f: 0.2, role: 'carb' },
  { id: 'tortilla', name: 'Tortilla de maïs', kcal: 230, p: 6, c: 45, f: 3, role: 'carb', unit: { label: 'tortilla', grams: 35 } },
  { id: 'ryebread', max: 160, name: 'Pain de seigle', kcal: 230, p: 7, c: 42, f: 1.5, role: 'carb', tags: ['gluten'], unit: { label: 'tranche', grams: 40 } },
  { id: 'muesli', max: 120, name: 'Muesli sans sucre ajouté', kcal: 370, p: 11, c: 58, f: 9, role: 'carb', tags: ['gluten'] },
  { id: 'corn', max: 250, name: 'Maïs (grains, égouttés)', kcal: 95, p: 3, c: 18, f: 1.2, role: 'carb' },
  { id: 'peas', max: 300, name: 'Petits pois (cuits)', kcal: 80, p: 5, c: 11, f: 0.4, role: 'carb' },
  // Légumes
  { id: 'zucchini', name: 'Courgette', kcal: 20, p: 1.2, c: 2.5, f: 0.3, role: 'veg' },
  { id: 'pepper', name: 'Poivron', kcal: 30, p: 1, c: 5, f: 0.3, role: 'veg' },
  { id: 'carrot', name: 'Carottes', kcal: 36, p: 0.9, c: 7, f: 0.2, role: 'veg' },
  { id: 'onion', name: 'Oignon', kcal: 40, p: 1.1, c: 8, f: 0.1, role: 'veg' },
  { id: 'garlic', name: 'Ail', kcal: 130, p: 6, c: 24, f: 0.5, role: 'veg', unit: { label: 'gousse', grams: 4 } },
  { id: 'mushroom', name: 'Champignons de Paris', kcal: 25, p: 3, c: 1.5, f: 0.3, role: 'veg' },
  { id: 'eggplant', name: 'Aubergine', kcal: 25, p: 1, c: 3, f: 0.2, role: 'veg' },
  { id: 'cauliflower', name: 'Chou-fleur', kcal: 28, p: 2, c: 3, f: 0.3, role: 'veg' },
  { id: 'cabbage', name: 'Chou blanc', kcal: 28, p: 1.4, c: 5, f: 0.1, role: 'veg' },
  { id: 'cucumber', name: 'Concombre', kcal: 14, p: 0.7, c: 2, f: 0.1, role: 'veg' },
  { id: 'leek', name: 'Poireau', kcal: 35, p: 1.5, c: 6, f: 0.3, role: 'veg' },
  { id: 'squash', name: 'Courge (butternut)', kcal: 40, p: 1, c: 8, f: 0.1, role: 'veg' },
  { id: 'beetroot', name: 'Betterave (cuite)', kcal: 43, p: 1.6, c: 8, f: 0.2, role: 'veg' },
  { id: 'fennel', name: 'Fenouil', kcal: 25, p: 1.2, c: 3, f: 0.2, role: 'veg' },
  { id: 'celery', name: 'Céleri branche', kcal: 16, p: 0.7, c: 2, f: 0.2, role: 'veg' },
  { id: 'asparagus', name: 'Asperges', kcal: 22, p: 2.2, c: 2, f: 0.2, role: 'veg' },
  { id: 'brusselsprout', name: 'Choux de Bruxelles', kcal: 45, p: 3.4, c: 5, f: 0.3, role: 'veg' },
  // Fruits
  { id: 'pear', name: 'Poire', kcal: 57, p: 0.4, c: 13, f: 0.1, role: 'fruit', unit: { label: 'poire', grams: 160 } },
  { id: 'strawberry', name: 'Fraises', kcal: 33, p: 0.7, c: 6, f: 0.3, role: 'fruit' },
  { id: 'blueberry', name: 'Myrtilles', kcal: 57, p: 0.7, c: 12, f: 0.3, role: 'fruit' },
  { id: 'mango', name: 'Mangue', kcal: 60, p: 0.8, c: 14, f: 0.4, role: 'fruit' },
  { id: 'pineapple', name: 'Ananas', kcal: 50, p: 0.5, c: 12, f: 0.1, role: 'fruit' },
  { id: 'grapes', name: 'Raisin', kcal: 69, p: 0.7, c: 16, f: 0.2, role: 'fruit' },
  { id: 'lemon', name: 'Citron', kcal: 29, p: 1.1, c: 3, f: 0.3, role: 'fruit', unit: { label: 'citron', grams: 90 } },
  { id: 'peach', name: 'Pêche', kcal: 39, p: 0.9, c: 8, f: 0.3, role: 'fruit', unit: { label: 'pêche', grams: 140 } },
  { id: 'raisins', max: 60, name: 'Raisins secs', kcal: 300, p: 3, c: 70, f: 0.5, role: 'fruit' },
  // Lipides
  { id: 'cashew', max: 40, name: 'Noix de cajou', kcal: 580, p: 18, c: 27, f: 44, role: 'fat' },
  { id: 'walnut', max: 40, name: 'Cerneaux de noix', kcal: 650, p: 15, c: 7, f: 65, role: 'fat' },
  { id: 'pumpkinseed', max: 40, name: 'Graines de courge', kcal: 560, p: 30, c: 11, f: 45, role: 'fat' },
  { id: 'sunflowerseed', max: 40, name: 'Graines de tournesol', kcal: 580, p: 21, c: 11, f: 50, role: 'fat' },
  { id: 'flaxseed', max: 30, name: 'Graines de lin moulues', kcal: 530, p: 18, c: 4, f: 42, role: 'fat', unit: { label: 'c. à soupe', grams: 10 } },
  { id: 'tahini', max: 40, name: 'Tahini (purée de sésame)', kcal: 600, p: 17, c: 10, f: 54, role: 'fat', unit: { label: 'c. à soupe', grams: 15 } },
  { id: 'rapeoil', max: 25, name: 'Huile de colza', kcal: 900, p: 0, c: 0, f: 100, role: 'fat', unit: { label: 'c. à soupe', grams: 10 } },
  { id: 'olives', max: 80, name: 'Olives', kcal: 150, p: 1, c: 1, f: 15, role: 'fat' },
  { id: 'coconutmilk', max: 200, name: 'Lait de coco', kcal: 190, p: 2, c: 3, f: 19, role: 'fat' },
];

export const foodById = (id: string) => FOODS.find((f) => f.id === id)!;

export function macrosFor(f: Pick<Food, 'kcal' | 'p' | 'c' | 'f'>, grams: number) {
  const k = grams / 100;
  return { kcal: Math.round(f.kcal * k), p: +(f.p * k).toFixed(1), c: +(f.c * k).toFixed(1), f: +(f.f * k).toFixed(1) };
}
