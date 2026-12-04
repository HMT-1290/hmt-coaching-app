import { dl, t } from './i18n';
import { supabase } from './supabase';

export type Activity = 'yoga' | 'pilates' | 'functional' | 'pt';
export type Slot = { id: string; starts_at: string; duration_min: number; location: string; title: string | null; capacity: number; taken?: number; waiting?: number; activity?: Activity };

/**
 * Deux couleurs par activité, et c'est voulu :
 * - `color` : la couleur vive, pour les pastilles et les filets. Ce sont des éléments
 *   graphiques, pas du texte : 3,4 à 7,9:1 sur le fond nuit, au-dessus du seuil de 3:1.
 * - `textColor` : la même teinte en CLAIR, pour tout ce qui se lit, 8 à 11,5:1 sur une
 *   carte. Ces valeurs étaient en profond tant que le fond était clair ; sur le bleu
 *   nuit du 04.12 le violet profond tombait à 1,9:1, illisible. Si le fond repasse
 *   un jour en clair, il faut réinverser les deux colonnes.
 */
export const ACTIVITIES: { key: Activity; label: string; color: string; textColor: string; capacity: number; duration: number }[] = [
  { key: 'yoga', label: 'Yoga', color: '#7C3AED', textColor: '#C4A5FF', capacity: 6, duration: 45 },
  { key: 'pilates', label: 'Pilates', color: '#10B981', textColor: '#5EEAD4', capacity: 6, duration: 45 },
  { key: 'functional', label: 'Functional training', color: '#06B6D4', textColor: '#67E8F9', capacity: 6, duration: 45 },
  { key: 'pt', label: 'Personal training', color: '#2563EB', textColor: '#93B4FF', capacity: 1, duration: 45 },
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
  if (msg.includes('bookings_one_active_per_client') || msg.includes('duplicate')) return t('Tu as déjà une demande pour ce créneau.');
  return t("La demande n'a pas pu être envoyée. Réessaie.");
}

export async function loadSlots(days = 28): Promise<Slot[]> {
  const from = new Date();
  const to = new Date(Date.now() + days * 86400000);
  const { data } = await supabase.rpc('slots_with_counts', { from_ts: from.toISOString(), to_ts: to.toISOString() });
  return (data as Slot[]) ?? [];
}
