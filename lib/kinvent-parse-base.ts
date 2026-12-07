// Briques communes à la lecture d'un export Kinvent.
//
// Séparées de kinvent-parse.ts et de kinvent-prose.ts pour que ces deux-là puissent
// s'appuyer dessus sans s'importer l'un l'autre.

export type ValeurLue = { valeur: number | null; doute: string | null };

/** Sans accents, en minuscules, espaces normalisés. La reconnaissance perd les accents. */
export const pliage = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Lit un nombre tel que la reconnaissance l'a rendu.
 * Accepte « 28.2 », « 28,2 », « 59.9 », et la ponctuation collée (« 32.5% », « 28.2w »).
 * Refuse — en le signalant — tout ce qui mêle une lettre AVANT les chiffres : « B4.4 »
 * est un 84.4 mal lu, et le corriger au jugé reviendrait à inventer une donnée de santé.
 */
export function lireNombre(brut: string): ValeurLue {
  const t = brut.trim();
  if (!t) return { valeur: null, doute: null };
  if (/^[A-Za-zÀ-ÿ]/.test(t) && /\d/.test(t)) return { valeur: null, doute: t };
  const m = t.match(/^(-?\d+(?:[.,]\d+)?)/);
  if (!m) return { valeur: null, doute: null };
  const v = Number(m[1].replace(',', '.'));
  return Number.isFinite(v) ? { valeur: v, doute: null } : { valeur: null, doute: t };
}
