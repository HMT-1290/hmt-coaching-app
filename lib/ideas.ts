// Bibliothèque d'idées repas HMT : 4 idées par moment de la journée et par objectif.
import { foodById, macrosFor } from './foods';

export type IdeaGoal = 'loss' | 'gain' | 'sarco' | 'maintain';
export type IdeaSlot = 'breakfast' | 'snack' | 'lunch' | 'snack_pm' | 'dinner';
export type Idea = { title: string; items: [string, number][]; tip?: string };

export const IDEA_GOALS: { key: IdeaGoal; label: string; why: string }[] = [
  { key: 'loss', label: 'Perte de poids', why: 'Riches en protéines et en légumes pour tenir jusqu’au repas suivant, avec peu de calories.' },
  { key: 'gain', label: 'Prise de masse', why: 'Plus de calories et de glucides pour nourrir la progression, sans sacrifier la qualité.' },
  { key: 'sarco', label: 'Anti-sarcopénie', why: 'Au moins 25–30 g de protéines par repas (laitiers, œufs, poisson) pour préserver le muscle.' },
  { key: 'maintain', label: 'Maintien', why: 'Assiettes équilibrées : un tiers protéines, un tiers féculents, un tiers légumes.' },
];

export const IDEA_SLOTS: { key: IdeaSlot; label: string }[] = [
  { key: 'breakfast', label: 'Petit-déjeuner' },
  { key: 'snack', label: 'Collation du matin' },
  { key: 'lunch', label: 'Déjeuner' },
  { key: 'snack_pm', label: "Collation de l'après-midi" },
  { key: 'dinner', label: 'Dîner' },
];

export const IDEAS: Record<IdeaGoal, Record<IdeaSlot, Idea[]>> = {
  loss: {
    breakfast: [
      { title: 'Bol skyr, fruits rouges et chia', items: [['skyr', 250], ['berries', 100], ['chia', 10]] },
      { title: 'Omelette épinards et tomates', items: [['eggs', 120], ['spinach', 80], ['tomato', 100], ['bread', 30]] },
      { title: 'Porridge protéiné léger', items: [['oats', 40], ['milk', 200], ['whey', 20], ['berries', 80]] },
      { title: 'Cottage cheese, kiwi et galettes de riz', items: [['cottage', 200], ['kiwi', 80], ['ricecake', 18]] },
    ],
    snack: [
      { title: 'Yaourt grec et pomme', items: [['greek', 150], ['apple', 150]] },
      { title: 'Œufs durs et crudités', items: [['eggs', 120], ['salad', 100]] },
      { title: 'Shake whey et eau + orange', items: [['whey', 25], ['orange', 150]] },
      { title: 'Jambon dégraissé et tomates cerises', items: [['ham', 60], ['tomato', 120]] },
    ],
    lunch: [
      { title: 'Poulet, quinoa et légumes rôtis', items: [['chicken', 150], ['quinoa', 120], ['roastveg', 200], ['olive', 5]] },
      { title: 'Salade de thon, pois chiches et crudités', items: [['tuna', 120], ['chickpeas', 80], ['salad', 200], ['olive', 5]] },
      { title: 'Cabillaud, pommes de terre et haricots verts', items: [['cod', 170], ['potato', 150], ['greenbeans', 200], ['olive', 5]] },
      { title: 'Bowl tofu, riz et brocoli', items: [['tofu', 180], ['rice', 120], ['broccoli', 200], ['olive', 5]] },
    ],
    snack_pm: [
      { title: 'Skyr et amandes', items: [['skyr', 150], ['almonds', 10]] },
      { title: 'Cottage cheese et fruits rouges', items: [['cottage', 150], ['berries', 100]] },
      { title: 'Houmous et bâtonnets de légumes', items: [['hummus', 40], ['salad', 150]] },
      { title: 'Shake whey et kiwi', items: [['whey', 25], ['kiwi', 80]] },
    ],
    dinner: [
      { title: 'Soupe de légumes et omelette', items: [['soup', 300], ['eggs', 120]] },
      { title: 'Saumon, brocoli et patate douce', items: [['salmon', 130], ['broccoli', 200], ['sweetpotato', 100]] },
      { title: 'Dinde, poêlée de légumes', items: [['turkey', 150], ['roastveg', 250], ['olive', 5]] },
      { title: 'Crevettes sautées, légumes et riz', items: [['shrimp', 150], ['roastveg', 200], ['rice', 80], ['olive', 5]] },
    ],
  },
  gain: {
    breakfast: [
      { title: 'Porridge banane, beurre de cacahuète', items: [['oats', 90], ['milk', 300], ['banana', 120], ['pb', 20]] },
      { title: 'Tartines œufs brouillés et avocat', items: [['bread', 120], ['eggs', 180], ['avocado', 70]] },
      { title: 'Bol granola, yaourt grec et miel', items: [['greek', 250], ['granola', 70], ['honey', 15], ['banana', 120]] },
      { title: 'Pancakes avoine-whey', items: [['oats', 80], ['whey', 30], ['eggs', 120], ['milk', 150], ['honey', 15]] },
    ],
    snack: [
      { title: 'Shake maison : lait, banane, avoine, whey', items: [['milk', 300], ['banana', 120], ['oats', 40], ['whey', 30]] },
      { title: 'Noix et dattes', items: [['nuts', 40], ['dates', 40]] },
      { title: 'Wrap jambon-fromage', items: [['wrap', 60], ['ham', 60], ['gruyere', 25]] },
      { title: 'Yaourt grec, granola et fruits', items: [['greek', 200], ['granola', 50], ['berries', 100]] },
    ],
    lunch: [
      { title: 'Bœuf haché, pâtes complètes et légumes', items: [['beef5', 170], ['pasta', 300], ['roastveg', 150], ['olive', 10]] },
      { title: 'Poulet, riz basmati et avocat', items: [['chicken', 180], ['rice', 300], ['avocado', 70], ['salad', 100]] },
      { title: 'Saumon, quinoa et légumes', items: [['salmon', 170], ['quinoa', 280], ['greenbeans', 150], ['olive', 10]] },
      { title: 'Bowl tempeh, patate douce et houmous', items: [['tempeh', 150], ['sweetpotato', 300], ['hummus', 50], ['spinach', 80]] },
    ],
    snack_pm: [
      { title: 'Galettes de riz et beurre de cacahuète + banane', items: [['ricecake', 27], ['pb', 25], ['banana', 120]] },
      { title: 'Cottage cheese, miel et noix', items: [['cottage', 200], ['honey', 15], ['nuts', 25]] },
      { title: 'Shake whey et lait + dattes', items: [['whey', 30], ['milk', 300], ['dates', 32]] },
      { title: 'Tartine complète, thon et avocat', items: [['bread', 80], ['tuna', 80], ['avocado', 50]] },
    ],
    dinner: [
      { title: 'Dinde, pommes de terre et brocoli', items: [['turkey', 180], ['potato', 350], ['broccoli', 150], ['olive', 10]] },
      { title: 'Saumon, riz et épinards', items: [['salmon', 170], ['rice', 280], ['spinach', 100], ['olive', 5]] },
      { title: 'Pâtes au thon, tomates et feta', items: [['pasta', 300], ['tuna', 120], ['tomato', 150], ['feta', 30], ['olive', 10]] },
      { title: 'Curry de pois chiches, tofu et riz', items: [['chickpeas', 150], ['tofu', 120], ['rice', 250], ['olive', 10]] },
    ],
  },
  sarco: {
    breakfast: [
      { title: 'Omelette 3 œufs, gruyère et pain complet', items: [['eggs', 180], ['gruyere', 20], ['bread', 60], ['tomato', 100]], tip: 'Les œufs et les laitiers sont riches en leucine, l’acide aminé clé pour le muscle.' },
      { title: 'Skyr, avoine, noix et fruits rouges', items: [['skyr', 300], ['oats', 40], ['nuts', 15], ['berries', 100]] },
      { title: 'Porridge au lait et whey', items: [['oats', 50], ['milk', 250], ['whey', 25], ['banana', 100]] },
      { title: 'Cottage cheese, tartine et jambon', items: [['cottage', 200], ['bread', 60], ['ham', 50]] },
    ],
    snack: [
      { title: 'Yaourt grec et amandes', items: [['greek', 200], ['almonds', 15]] },
      { title: 'Verre de lait et fromage', items: [['milk', 250], ['gruyere', 25]], tip: 'Calcium et protéines : un duo idéal pour les os et les muscles.' },
      { title: 'Shake whey et lait', items: [['whey', 30], ['milk', 250]] },
      { title: 'Œufs durs et pain complet', items: [['eggs', 120], ['bread', 40]] },
    ],
    lunch: [
      { title: 'Saumon, quinoa et épinards', items: [['salmon', 150], ['quinoa', 150], ['spinach', 150], ['olive', 5]] },
      { title: 'Poulet, pommes de terre et haricots verts', items: [['chicken', 160], ['potato', 200], ['greenbeans', 200], ['olive', 5]] },
      { title: 'Bœuf 5 %, riz et légumes rôtis', items: [['beef5', 150], ['rice', 150], ['roastveg', 200], ['olive', 5]] },
      { title: 'Salade crevettes, œuf, feta et quinoa', items: [['shrimp', 120], ['eggs', 60], ['feta', 30], ['quinoa', 120], ['salad', 150]] },
    ],
    snack_pm: [
      { title: 'Cottage cheese et kiwi', items: [['cottage', 200], ['kiwi', 80]] },
      { title: 'Skyr et miel', items: [['skyr', 250], ['honey', 7]] },
      { title: 'Shake whey et banane', items: [['whey', 30], ['milk', 200], ['banana', 100]], tip: 'Idéal dans l’heure qui suit la séance.' },
      { title: 'Mozzarella, tomates et pain', items: [['mozza', 100], ['tomato', 150], ['bread', 40]] },
    ],
    dinner: [
      { title: 'Cabillaud, patate douce et brocoli', items: [['cod', 180], ['sweetpotato', 200], ['broccoli', 200], ['olive', 5]] },
      { title: 'Omelette au fromage et soupe de légumes', items: [['eggs', 180], ['gruyere', 20], ['soup', 300], ['bread', 40]] },
      { title: 'Dinde, quinoa et légumes', items: [['turkey', 160], ['quinoa', 150], ['roastveg', 200], ['olive', 5]] },
      { title: 'Lentilles, tofu et yaourt grec', items: [['lentils', 200], ['tofu', 120], ['spinach', 100], ['greek', 150]] },
    ],
  },
  maintain: {
    breakfast: [
      { title: 'Tartines complètes, œuf et avocat', items: [['bread', 80], ['eggs', 60], ['avocado', 50], ['orange', 150]] },
      { title: 'Bol yaourt grec, granola et fruits', items: [['greek', 200], ['granola', 40], ['berries', 100]] },
      { title: 'Porridge pomme-cannelle', items: [['oats', 60], ['milk', 250], ['apple', 150], ['almonds', 10]] },
      { title: 'Skyr, galettes de riz et beurre de cacahuète', items: [['skyr', 200], ['ricecake', 18], ['pb', 15], ['kiwi', 80]] },
    ],
    snack: [
      { title: 'Pomme et amandes', items: [['apple', 150], ['almonds', 20]] },
      { title: 'Yaourt grec et miel', items: [['greek', 150], ['honey', 7]] },
      { title: 'Banane et carré de chocolat noir', items: [['banana', 120], ['choco', 10]] },
      { title: 'Houmous et galettes de riz', items: [['hummus', 40], ['ricecake', 18]] },
    ],
    lunch: [
      { title: 'Wrap poulet, crudités et houmous', items: [['wrap', 60], ['chicken', 120], ['salad', 100], ['hummus', 30]] },
      { title: 'Saumon, riz et légumes', items: [['salmon', 130], ['rice', 180], ['greenbeans', 200]] },
      { title: 'Pâtes complètes, dinde et tomates', items: [['pasta', 200], ['turkey', 120], ['tomato', 150], ['olive', 10]] },
      { title: 'Buddha bowl pois chiches, quinoa, feta', items: [['chickpeas', 120], ['quinoa', 150], ['feta', 30], ['roastveg', 150], ['olive', 5]] },
    ],
    snack_pm: [
      { title: 'Cottage cheese et fruits rouges', items: [['cottage', 150], ['berries', 100]] },
      { title: 'Noix et orange', items: [['nuts', 20], ['orange', 150]] },
      { title: 'Tartine complète et fromage', items: [['bread', 40], ['gruyere', 20]] },
      { title: 'Skyr et kiwi', items: [['skyr', 150], ['kiwi', 80]] },
    ],
    dinner: [
      { title: 'Omelette, salade et pain complet', items: [['eggs', 120], ['salad', 150], ['bread', 60], ['olive', 5]] },
      { title: 'Cabillaud, pommes de terre et brocoli', items: [['cod', 150], ['potato', 200], ['broccoli', 200], ['olive', 5]] },
      { title: 'Curry de lentilles et riz', items: [['lentils', 200], ['rice', 120], ['spinach', 100], ['olive', 5]] },
      { title: 'Poulet, patate douce et haricots verts', items: [['chicken', 140], ['sweetpotato', 200], ['greenbeans', 200], ['olive', 5]] },
    ],
  },
};

export function ideaMacros(idea: Idea) {
  return idea.items.reduce(
    (s, [id, g]) => {
      const m = macrosFor(foodById(id), g);
      return { kcal: s.kcal + m.kcal, p: s.p + m.p, c: s.c + m.c, f: s.f + m.f };
    },
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
}

export function ideaGoalFromProfile(goal: string | null | undefined, age: number | null | undefined): IdeaGoal {
  if (age != null && age >= 60) return 'sarco';
  if (goal === 'gain') return 'gain';
  if (goal === 'maintain') return 'maintain';
  return 'loss';
}
