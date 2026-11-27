import { t } from './i18n';
// Plan alimentaire généré à partir des objectifs (issus du bilan Biody et de l'objectif du client).
import { foodById, FOODS, macrosFor, type Food } from './foods';

export type Meal = 'breakfast' | 'snack' | 'lunch' | 'snack_pm' | 'dinner';
export const MEALS: { key: Meal; label: string; share: number }[] = [
  { key: 'breakfast', label: 'Petit-déjeuner', share: 0.25 },
  { key: 'snack', label: 'Collation du matin', share: 0.1 },
  { key: 'lunch', label: 'Déjeuner', share: 0.3 },
  { key: 'snack_pm', label: "Collation de l'après-midi", share: 0.1 },
  { key: 'dinner', label: 'Dîner', share: 0.25 },
];

export type Targets = { kcal: number; p: number; c: number; f: number };
export type PlanItem = { food: Food; grams: number };
export type PlannedMeal = { meal: Meal; label: string; items: PlanItem[]; totals: Targets; target: Targets };

export type Diet = { vegetarian: boolean; vegan: boolean; glutenFree: boolean; lactoseFree: boolean };

/** Régime lu dans l'anamnèse (section 9). */
export function dietFrom(answers: Record<string, unknown> | null | undefined): Diet {
  const d = Array.isArray(answers?.diet) ? (answers!.diet as string[]) : [];
  return {
    vegan: d.includes('Végan'),
    vegetarian: d.includes('Végétarien') || d.includes('Végan'),
    glutenFree: d.includes('Sans gluten'),
    lactoseFree: d.includes('Sans lactose') || d.includes('Végan'),
  };
}

function allowed(f: Food, diet: Diet) {
  const t = f.tags ?? [];
  if (diet.vegetarian && (t.includes('meat') || t.includes('fish'))) return false;
  if (diet.vegan && (t.includes('egg') || t.includes('dairy'))) return false;
  if (diet.glutenFree && t.includes('gluten')) return false;
  if (diet.lactoseFree && t.includes('dairy')) return false;
  return true;
}

// Modèles de repas : [protéine, glucide, lipide, légume/fruit] — on choisit le premier aliment autorisé de chaque liste
const TEMPLATES: Record<Exclude<Meal, 'snack_pm'>, string[][][]> = {
  breakfast: [
    [['skyr', 'greek', 'vegprot'], ['oats', 'ricecake'], ['almonds', 'pb'], ['berries', 'banana'], ['whey', 'vegprot']],
    [['eggs', 'tofu'], ['bread', 'ricecake'], ['avocado'], ['apple', 'berries'], ['skyr', 'vegprot']],
    [['greek', 'skyr', 'soyyog'], ['oats', 'ricecake'], ['pb', 'almonds'], ['banana'], ['whey', 'vegprot']],
  ],
  lunch: [
    [['chicken', 'tofu', 'tempeh'], ['rice', 'quinoa'], ['olive'], ['roastveg'], ['tempeh', 'eggs']],
    [['salmon', 'tempeh', 'tofu'], ['potato', 'sweetpotato'], ['olive'], ['greenbeans'], ['tofu', 'eggs']],
    [['beef5', 'lentils'], ['pasta', 'quinoa'], ['olive'], ['salad'], ['tofu', 'chickpeas']],
    [['turkey', 'chickpeas'], ['quinoa', 'rice'], ['avocado', 'olive'], ['salad'], ['tofu', 'eggs']],
  ],
  snack: [
    [['cottage', 'skyr', 'soyyog'], ['ricecake'], ['almonds'], ['apple'], ['whey', 'vegprot']],
    [['greek', 'soyyog'], ['ricecake'], ['pb'], ['berries'], ['whey', 'vegprot']],
  ],
  dinner: [
    [['cod', 'tofu'], ['sweetpotato', 'potato'], ['olive'], ['broccoli'], ['eggs', 'tempeh']],
    [['turkey', 'tempeh', 'lentils'], ['rice', 'quinoa'], ['olive'], ['roastveg'], ['tofu', 'eggs']],
    [['tuna', 'eggs', 'chickpeas'], ['potato', 'quinoa'], ['olive'], ['salad'], ['tofu', 'tempeh']],
    [['chicken', 'tofu'], ['quinoa', 'rice'], ['avocado', 'olive'], ['greenbeans'], ['tempeh', 'eggs']],
  ],
};

const round5 = (g: number) => Math.max(0, Math.round(g / 5) * 5);

function buildMeal(meal: Meal, share: number, t: Targets, diet: Diet, variant: number): PlannedMeal {
  const target: Targets = { kcal: Math.round(t.kcal * share), p: Math.round(t.p * share), c: Math.round(t.c * share), f: Math.round(t.f * share) };
  const tpls = TEMPLATES[meal === 'snack_pm' ? 'snack' : meal];
  const tpl = tpls[variant % tpls.length];
  const pick = (ids: string[]) => ids.map(foodById).find((f) => allowed(f, diet)) ?? null;
  const [prot, carb, fat, side, extra] = tpl.map(pick);

  // Légume / fruit : portion fixe. Puis on ajuste protéine, glucide et lipide ensemble
  // (méthode itérative qui tient compte des macros de chaque aliment), dans des portions raisonnables.
  const sideGrams = side ? (side.role === 'veg' ? 200 : side.unit?.grams ?? 120) : 0;
  type Slot = { food: Food; key: 'p' | 'c' | 'f'; g: number; fixed?: boolean };
  const slots: Slot[] = [];
  if (prot) slots.push({ food: prot, key: 'p', g: 0 });
  if (carb) slots.push({ food: carb, key: 'c', g: 0 });
  if (fat) slots.push({ food: fat, key: 'f', g: 0 });
  const sideM = side ? macrosFor(side, sideGrams) : { p: 0, c: 0, f: 0, kcal: 0 };
  const solve = () => {
    for (let it = 0; it < 60; it++) {
      for (const s of slots) {
        if (s.fixed) continue;
        const others = { p: sideM.p, c: sideM.c, f: sideM.f };
        for (const o of slots) if (o !== s) {
          others.p += (o.food.p * o.g) / 100; others.c += (o.food.c * o.g) / 100; others.f += (o.food.f * o.g) / 100;
        }
        const need = target[s.key] - others[s.key];
        s.g = Math.min(s.food.max ?? 400, Math.max(0, (need / Math.max(s.food[s.key], 0.1)) * 100));
      }
    }
  };
  const total = (k: 'p' | 'c' | 'f') => slots.reduce((n, s) => n + (s.food[k] * s.g) / 100, sideM[k]);
  solve();
  // Portion max atteinte : on complète avec une 2e source (protéines puis glucides)
  if (extra && extra.id !== prot?.id && total('p') < target.p * 0.9) {
    slots.forEach((s) => { if (s.key === 'p') s.fixed = true; });
    slots.push({ food: extra, key: 'p', g: 0 });
    solve();
  }
  if (carb && total('c') < target.c * 0.9) {
    const extraCarb = ['banana', 'rice', 'potato', 'bread', 'ricecake', 'oats'].map(foodById).find((f) => allowed(f, diet) && f.id !== carb.id);
    if (extraCarb) {
      slots.forEach((s) => { if (s.key === 'c') s.fixed = true; });
      slots.push({ food: extraCarb, key: 'c', g: 0 });
      solve();
    }
  }
  const items: PlanItem[] = [];
  if (side && sideGrams) items.push({ food: side, grams: sideGrams });
  for (const s of slots) {
    const g = round5(s.g);
    if (g > 0) items.push({ food: s.food, grams: g });
  }

  const totals = items.reduce(
    (s, it) => {
      const m = macrosFor(it.food, it.grams);
      return { kcal: s.kcal + m.kcal, p: s.p + m.p, c: s.c + m.c, f: s.f + m.f };
    },
    { kcal: 0, p: 0, c: 0, f: 0 }
  );
  return { meal, label: MEALS.find((m) => m.key === meal)!.label, items, totals: { kcal: Math.round(totals.kcal), p: Math.round(totals.p), c: Math.round(totals.c), f: Math.round(totals.f) }, target };
}

/** Plan du jour : varie selon le jour de la semaine. */
export function buildDayPlan(t: Targets, diet: Diet, date: Date): PlannedMeal[] {
  const day = Math.floor(date.getTime() / 86400000);
  return MEALS.map((m, i) => buildMeal(m.key, m.share, t, diet, day + i));
}

export function portionLabel(it: PlanItem): string {
  if (it.food.unit) {
    const n = it.grams / it.food.unit.grams;
    if (n >= 0.75) return `${it.grams} g (≈ ${Math.round(n * 2) / 2} ${t(it.food.unit.label)}${n >= 1.5 ? 's' : ''})`;
  }
  return `${it.grams} g`;
}

export { FOODS };
