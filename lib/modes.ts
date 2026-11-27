/** Formats de coaching (plusieurs choix possibles). */
export type Mode = 'online' | 'nations' | 'versoix';
export const MODES: { key: Mode; label: string; short: string; location: string }[] = [
  { key: 'online', label: 'Coaching en ligne', short: 'En ligne', location: 'En ligne' },
  { key: 'nations', label: 'Studio Nations', short: 'Nations', location: 'Nations' },
  { key: 'versoix', label: 'Studio Versoix', short: 'Versoix', location: 'Versoix' },
];
export const locationsFor = (modes: string[] | null | undefined) =>
  MODES.filter((m) => (modes ?? []).includes(m.key)).map((m) => m.location);
