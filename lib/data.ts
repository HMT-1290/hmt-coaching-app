export type Exercise = {
  id: string;
  name_fr: string;
  name_en: string | null;
  category: string | null;
  equipment: string | null;
  youtube_id: string | null;
  video_credit: string | null;
  /** Image fixe du mouvement, dans le bucket public `exercise-images`. */
  image_path: string | null;
  /** D'où vient l'image et à quel titre on l'affiche. Jamais décoratif. */
  image_credit: string | null;
  cues: string | null;
};

export type Program = {
  id: string;
  client_id: string;
  title: string;
  start_date: string;
  weeks: number;
  active: boolean;
};

export type Workout = {
  id: string;
  program_id: string;
  week: number;
  day: number;
  title: string;
  phase: string | null;
  duration_min: number | null;
  notes: string | null;
  position: number;
};

export type WorkoutExercise = {
  id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: string;
  rest_sec: number | null;
  notes: string | null;
  exercise?: Exercise;
};

export type ClientRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  active: boolean;
  created_at: string;
  coaching_modes?: string[] | null;
  approved?: boolean;
  anamnese?: string | null;
  avatar_path?: string | null;
};

/** Semaine en cours du programme (1 = première semaine), bornée à [1, weeks]. */
export function currentWeek(p: Pick<Program, 'start_date' | 'weeks'>, today = new Date()): number {
  const start = new Date(p.start_date + 'T00:00:00');
  const days = Math.floor((today.getTime() - start.getTime()) / 86400000);
  const w = Math.floor(days / 7) + 1;
  return Math.max(1, Math.min(p.weeks, w));
}

/** Phase HMT Transform 12 selon la semaine (Reset 1-4, Burn 5-8, Lock 9-12). */
export function phaseFor(week: number): string {
  if (week <= 4) return 'Reset';
  if (week <= 8) return 'Burn';
  return 'Lock';
}

/** Extrait l'identifiant d'une vidéo YouTube depuis un lien ou un identifiant brut. */
export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

export function todayISO(): string {
  const d = new Date();
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
