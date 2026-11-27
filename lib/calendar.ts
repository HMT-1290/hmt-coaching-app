import { Linking, Platform } from 'react-native';
import { activityOf, type Slot } from './agenda';
import { t } from './i18n';

/** Ajout des séances réservées à l'agenda du téléphone (fichier .ics) ou à Google Agenda. */
type Ev = Pick<Slot, 'id' | 'starts_at' | 'duration_min' | 'location' | 'activity'> & { note?: string };

const ADDRESSES: Record<string, string> = {
  Nations: 'HMT Studio Nations, Chemin de la Voie Creuse 3C, 1202 Genève',
  Versoix: 'HMT Studio Versoix, Route de Suisse 127, 1290 Versoix',
};
const place = (loc: string) => ADDRESSES[loc] ?? t(loc);
const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const titleOf = (e: Ev) => `HMT · ${t(activityOf(e.activity).label)}${e.note ? ` · ${e.note}` : ''}`;
const endOf = (e: Ev) => new Date(new Date(e.starts_at).getTime() + e.duration_min * 60000);

export function icsFor(events: Ev[]) {
  const now = stamp(new Date());
  const body = events.flatMap((e) => [
    'BEGIN:VEVENT',
    `UID:hmt-${e.id}@hmt-coaching.pages.dev`,
    `DTSTAMP:${now}`,
    `DTSTART:${stamp(new Date(e.starts_at))}`,
    `DTEND:${stamp(endOf(e))}`,
    `SUMMARY:${esc(titleOf(e))}`,
    `LOCATION:${esc(place(e.location))}`,
    `DESCRIPTION:${esc(t('Réservé dans l’app HMT Coaching.'))}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT1H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(titleOf(e))}`,
    'END:VALARM',
    'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HMT Coaching//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...body, 'END:VCALENDAR'].join('\r\n');
}

/** Ouvre le fichier .ics : le téléphone propose de l'ajouter à son agenda (Calendrier iPhone, Agenda Android…). */
export async function addToPhoneCalendar(events: Ev[], name = 'hmt-seance') {
  const ics = icsFor(events);
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    const file = new File([ics], `${name}.ics`, { type: 'text/calendar' });
    const nav = navigator as Navigator & { canShare?: (d: object) => boolean };
    // Sur mobile, le partage natif propose directement l'app Agenda.
    if (nav.canShare && nav.canShare({ files: [file] }) && /iphone|ipad|android/i.test(navigator.userAgent)) {
      try {
        await nav.share({ files: [file], title: titleOf(events[0]) });
        return;
      } catch {
        /* annulé : on retombe sur le téléchargement */
      }
    }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }
  await Linking.openURL(`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`);
}

export function openGoogleCalendar(e: Ev) {
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: titleOf(e),
    dates: `${stamp(new Date(e.starts_at))}/${stamp(endOf(e))}`,
    location: place(e.location),
    details: t('Réservé dans l’app HMT Coaching.'),
  });
  Linking.openURL(`https://calendar.google.com/calendar/render?${q.toString()}`);
}
