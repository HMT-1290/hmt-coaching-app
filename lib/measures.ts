export type Measure = {
  id: string;
  client_id: string;
  measured_on: string;
  weight_kg: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  thigh_cm: number | null;
  chest_cm: number | null;
  arm_cm: number | null;
};

export type MeasureKey = 'weight_kg' | 'waist_cm' | 'hips_cm' | 'thigh_cm' | 'chest_cm' | 'arm_cm';

export const FIELDS: { key: MeasureKey; label: string; unit: string; tape: boolean }[] = [
  { key: 'weight_kg', label: 'Poids', unit: 'kg', tape: false },
  { key: 'waist_cm', label: 'Tour de taille', unit: 'cm', tape: true },
  { key: 'hips_cm', label: 'Tour de hanches', unit: 'cm', tape: true },
  { key: 'thigh_cm', label: 'Tour de cuisse', unit: 'cm', tape: true },
  { key: 'chest_cm', label: 'Tour de poitrine', unit: 'cm', tape: true },
  { key: 'arm_cm', label: 'Tour de bras', unit: 'cm', tape: true },
];

export type Frequency = 'none' | 'weekly' | 'biweekly' | 'monthly';
export const FREQUENCIES: { key: Frequency; label: string; days: number }[] = [
  { key: 'none', label: 'Pas de mesures', days: 0 },
  { key: 'weekly', label: 'Chaque semaine', days: 7 },
  { key: 'biweekly', label: 'Tous les 15 jours', days: 14 },
  { key: 'monthly', label: 'Chaque mois', days: 30 },
];

/** Jours avant la prochaine mesure (0 ou moins = c'est le moment). null si aucune fréquence. */
export function daysUntilNext(last: string | null | undefined, freq: Frequency | null | undefined): number | null {
  const f = FREQUENCIES.find((x) => x.key === freq);
  if (!f || !f.days) return null;
  if (!last) return 0;
  const lastD = new Date(last + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const elapsed = Math.round((today.getTime() - lastD.getTime()) / 86400000);
  return f.days - elapsed;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
