/**
 * Rééquilibrage automatique des macros : les calories sont la référence.
 * - calories modifiées : protéines gardées, lipides gardent leur part des calories, glucides = le reste
 * - protéines ou lipides modifiés : glucides recalculés pour garder les calories
 * - glucides modifiés : lipides recalculés pour garder les calories
 */
export type MacroField = 'kcal' | 'protein' | 'carbs' | 'fat';
export type MacroStrings = { kcal: string; protein: string; carbs: string; fat: string };

const n = (s: string) => {
  const v = Number(String(s).replace(',', '.'));
  return Number.isFinite(v) && v > 0 ? v : 0;
};

export function rebalance(field: MacroField, value: string, cur: MacroStrings): MacroStrings {
  const next = { ...cur, [field]: value };
  const kcal = n(next.kcal);
  let p = n(next.protein);
  let c = n(next.carbs);
  let f = n(next.fat);
  if (!kcal || !n(value)) return next;
  // Pendant la saisie (1, 16, 160…), on attend une valeur plausible avant de recalculer.
  if (field === 'kcal' && kcal < 800) return next;

  if (field === 'kcal') {
    const oldKcal = n(cur.kcal) || p * 4 + c * 4 + f * 9;
    const fatShare = oldKcal ? (f * 9) / oldKcal : 0.25;
    f = Math.round((kcal * Math.max(0.2, Math.min(0.4, fatShare || 0.25))) / 9);
    c = Math.round((kcal - p * 4 - f * 9) / 4);
    if (c < 0) {
      // Pas assez de calories pour les glucides : les lipides prennent le reste (protéines gardées).
      c = 0;
      f = Math.max(0, Math.round((kcal - p * 4) / 9));
    }
  } else if (field === 'protein' || field === 'fat') {
    c = Math.round((kcal - p * 4 - f * 9) / 4);
    if (c < 0) {
      c = 0;
      if (field === 'protein') f = Math.max(0, Math.round((kcal - p * 4) / 9));
      else p = Math.max(0, Math.round((kcal - f * 9) / 4));
    }
  } else {
    f = Math.round((kcal - p * 4 - c * 4) / 9);
    if (f < 0) {
      f = 0;
      c = Math.max(0, Math.round((kcal - p * 4) / 4));
    }
  }
  return {
    kcal: field === 'kcal' ? value : next.kcal,
    protein: field === 'protein' ? value : String(p),
    carbs: field === 'carbs' ? value : String(c),
    fat: field === 'fat' ? value : String(f),
  };
}

/** Répartition en % des calories. */
export function split(m: MacroStrings) {
  const k = n(m.protein) * 4 + n(m.carbs) * 4 + n(m.fat) * 9;
  const pct = (x: number) => (k ? Math.round((x / k) * 100) : 0);
  return { total: Math.round(k), p: pct(n(m.protein) * 4), c: pct(n(m.carbs) * 4), f: pct(n(m.fat) * 9) };
}
