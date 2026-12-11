import { dl, t } from './i18n';
import { supabase } from './supabase';

export type Activity = 'yoga' | 'pilates' | 'functional' | 'pt';
export type Slot = { id: string; starts_at: string; duration_min: number; location: string; title: string | null; capacity: number; taken?: number; waiting?: number; activity?: Activity; hidden?: boolean };

/**
 * Bilan d'une activité sur un mois, pour l'écran coach : ce que `activity_month` rend.
 * `inscrits` est le chiffre qui compte avant de retirer une activité de l'offre — c'est
 * le nombre de personnes qui gardent leur place malgré le retrait.
 */
export type ActivityMonth = { activity: Activity; a_venir: number; caches: number; inscrits: number };

export async function loadActivityMonth(month: Date): Promise<ActivityMonth[]> {
  const iso = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-01`;
  const { data } = await supabase.rpc('activity_month', { p_month: iso });
  return (data as ActivityMonth[]) ?? [];
}

/**
 * Deux couleurs par activité, et c'est voulu :
 * - `color` : la couleur vive, pour les pastilles et les filets. Ce sont des éléments
 *   graphiques, pas du texte : 3,71 à 6,27:1 au pire cas, au-dessus du seuil de 3:1.
 * - `textColor` : la même teinte en CLAIR, pour tout ce qui se lit, 7,45 à 9,59:1 au
 *   pire cas. Si le fond repasse un jour en clair, il faut réinverser les deux colonnes.
 *
 * Gamme CHAUDE depuis le 09.12, quand le bleu a quitté l'app. Ces quatre teintes sont
 * des DONNÉES : elles disent quelle activité, pas qu'il faut agir. Deux contraintes les
 * gouvernent, et la seconde se mesure aussi :
 *   1. Chacune doit être lisible — les contrastes ci-dessus.
 *   2. Elles doivent se distinguer ENTRE ELLES. L'écart minimum ici est de 34,9 en
 *      deltaE (Pilates / Functional), alors que deux teintes se confondent en dessous
 *      de 15. Une pastille lisible mais impossible à différencier de sa voisine ne sert
 *      à rien : quatre nuances d'orange auraient passé le contraste et rien d'autre.
 *   3. Aucune ne s'approche des couleurs d'état (accent, danger, warning, success) :
 *      toutes à plus de 20 en deltaE. Sans quoi une pastille d'activité se lirait
 *      comme une alerte.
 * Avant de toucher à l'une d'elles, remesurer les trois.
 */
export const ACTIVITIES: { key: Activity; label: string; color: string; textColor: string; capacity: number; duration: number }[] = [
  // framboise · ambre · olive · sable. Voir le commentaire ci-dessus avant de modifier.
  { key: 'yoga', label: 'Yoga', color: '#D8577E', textColor: '#FFA3BD', capacity: 6, duration: 45 },
  { key: 'pilates', label: 'Pilates', color: '#C9941F', textColor: '#F0C063', capacity: 6, duration: 45 },
  { key: 'functional', label: 'Functional training', color: '#8A9A3F', textColor: '#C9DC7E', capacity: 6, duration: 45 },
  { key: 'pt', label: 'Personal training', color: '#A39A8C', textColor: '#DED5C8', capacity: 1, duration: 45 },
];
export const activityOf = (a?: string | null) => ACTIVITIES.find((x) => x.key === a) ?? ACTIVITIES[3];

export type Pass = {
  id: string;
  client_id: string;
  label: string;
  kind: 'group' | 'pt';
  total: number;
  remaining: number;
  valid_until: string | null;
  status: 'pending' | 'active' | 'declined';
  source: 'sumup' | 'studio';
  created_at: string;
  profiles?: { full_name: string | null; email: string | null } | null;
};
export const passUsable = (p: Pass) => p.status === 'active' && p.remaining > 0 && (!p.valid_until || p.valid_until >= dayKey(new Date().toISOString()));
export type Booking = {
  id: string;
  slot_id: string;
  client_id: string;
  status: 'pending' | 'confirmed' | 'declined' | 'cancelled';
  pass_id?: string | null;
  late_cancel?: boolean;
  note: string | null;
  reported: boolean;
  created_at: string;
  slots?: Slot | null;
  profiles?: { full_name: string | null; email: string | null } | null;
};

/** Créneau PT ouvert : visio, Studio Nations ou Studio Versoix au choix du client. */
export const FLEX_LOCATION = 'Visio, Nations ou Versoix';
export const LOCATIONS = ['Nations', 'Versoix', 'En ligne', FLEX_LOCATION];

export const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fmtDay = (iso: string) => new Date(iso).toLocaleDateString(dl(), { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString(dl(), { hour: '2-digit', minute: '2-digit' });
export const fmtSlot = (s: Pick<Slot, 'starts_at' | 'duration_min' | 'location'>) =>
  `${fmtDay(s.starts_at)} · ${fmtTime(s.starts_at)} · ${s.duration_min} min · ${t(s.location)}`;

export function statusLabel(s: Booking['status']) {
  return t({ pending: 'En attente de validation', confirmed: 'Confirmée', declined: 'Refusée', cancelled: 'Annulée' }[s]);
}

export function bookingError(msg: string | undefined) {
  if (!msg) return t("La demande n'a pas pu être envoyée. Réessaie.");
  if (msg.includes('slot_full')) return t('Ce créneau est complet.');
  if (msg.includes('no_credit')) return t('Plus de séance disponible sur ta carte pour ce cours. Achète une carte ci-dessus.');
  if (msg.includes('already_booked')) return t('Tu es déjà inscrit à ce créneau.');
  if (msg.includes('slot_not_full')) return t('Il reste des places : réserve directement.');
  if (msg.includes('slot_past')) return t('Ce créneau est déjà passé.');
  // Arrive quand le coach retire l'activité pendant qu'un onglet est resté ouvert.
  if (msg.includes('slot_hidden')) return t('Ce cours n’est plus proposé. Recharge l’agenda pour voir ce qui reste.');
  if (msg.includes('bookings_one_active_per_client') || msg.includes('duplicate')) return t('Tu as déjà une demande pour ce créneau.');
  return t("La demande n'a pas pu être envoyée. Réessaie.");
}

export async function loadSlots(days = 28): Promise<Slot[]> {
  const from = new Date();
  const to = new Date(Date.now() + days * 86400000);
  const { data } = await supabase.rpc('slots_with_counts', { from_ts: from.toISOString(), to_ts: to.toISOString() });
  return (data as Slot[]) ?? [];
}
