import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, typo } from '../lib/theme';
import { fmtDay, fmtSlot, passUsable, type Booking, type Pass } from '../lib/agenda';
import { Icon } from './Icon';
import { Badge, Card, Row, Skeleton, StatRow } from './ui';

/**
 * Le bandeau du haut de l'accueil client : ce qu'il lui RESTE, jusqu'a QUAND, et ce qui
 * vient ENSUITE. Trois questions qu'un client se pose avant toute autre, et pour
 * lesquelles il fallait jusqu'ici ouvrir l'agenda puis descendre.
 *
 * Les trois chiffres sont lus la ou ils font deja autorite : `passUsable` de lib/agenda
 * decide ce qu'est une carte utilisable (active, avec des seances, non perimee), et c'est
 * la MEME regle que celle qui autorise une reservation. Recopier la condition ici aurait
 * permis a l'accueil d'annoncer « 3 seances » pendant que la reservation refusait.
 */

/** La carte qui expire en PREMIER, pas la plus recente : c'est elle qui presse. */
const plusProche = (cartes: Pass[]) =>
  cartes.filter((p) => p.valid_until).sort((a, b) => (a.valid_until! < b.valid_until! ? -1 : 1))[0] ?? null;

const joursAvant = (jour: string) => Math.ceil((new Date(jour + 'T23:59:59').getTime() - Date.now()) / 86400000);

export function ClientSummary({ me }: { me: string }) {
  const [cartes, setCartes] = useState<Pass[] | null>(null);
  const [suivante, setSuivante] = useState<Booking | null>(null);

  const charger = useCallback(async () => {
    const [p, b] = await Promise.all([
      supabase.from('passes').select('*').eq('client_id', me).eq('status', 'active'),
      supabase.from('bookings').select('*, slots(*)').eq('client_id', me).in('status', ['pending', 'confirmed']).limit(50),
    ]);
    setCartes(((p.data as Pass[]) ?? []).filter(passUsable));
    // La « prochaine » reservation est la plus proche DANS LE FUTUR, pas la derniere
    // creee. Triee par date de creation, une seance reservee hier pour dans trois
    // semaines serait passee devant celle de demain, reservee la semaine derniere.
    const avenir = ((b.data as Booking[]) ?? [])
      .filter((x) => x.slots && new Date(x.slots.starts_at).getTime() > Date.now() - 3600000)
      .sort((a, c) => (a.slots!.starts_at < c.slots!.starts_at ? -1 : 1));
    setSuivante(avenir[0] ?? null);
  }, [me]);

  useEffect(() => {
    charger();
    const ch = supabase
      .channel('resume-client')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter: `client_id=eq.${me}` }, charger)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'passes', filter: `client_id=eq.${me}` }, charger)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [charger, me]);

  if (cartes === null)
    return (
      <Card>
        <Skeleton lines={2} />
      </Card>
    );

  const seances = cartes.reduce((n, p) => n + p.remaining, 0);
  const carte = plusProche(cartes);
  const jours = carte ? joursAvant(carte.valid_until!) : null;
  // Sous dix jours, la validite cesse d'etre une information et devient une alerte :
  // c'est le moment ou le client peut encore caler ses seances restantes.
  const presse = jours !== null && jours <= 10;

  return (
    <View style={{ gap: space.md }}>
      <StatRow
        items={[
          {
            valeur: seances,
            libelle: seances > 1 ? 'séances restantes' : 'séance restante',
            icone: <Icon name="seance" size={19} color={seances ? colors.accent : colors.muted} />,
          },
          {
            valeur: jours === null ? '—' : jours <= 0 ? '0' : String(jours),
            libelle: 'jours de validité',
            teinte: presse ? colors.warning : colors.muted,
            icone: <Icon name="attente" size={19} color={presse ? colors.warning : colors.muted} />,
          },
          {
            valeur: suivante?.slots ? fmtDay(suivante.slots.starts_at) : '—',
            libelle: 'prochaine séance',
            teinte: suivante ? colors.success : colors.muted,
            icone: <Icon name="reserver" size={19} color={suivante ? colors.success : colors.muted} />,
          },
        ]}
      />

      {/* La ligne de detail ne repete pas les chiffres : elle dit l'heure et le lieu, que
          la rangee ne peut pas porter sans devenir illisible a 375 px. */}
      {suivante?.slots ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>TA PROCHAINE SÉANCE</Text>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3 }}>{fmtSlot(suivante.slots)}</Text>
            </View>
            {suivante.status === 'pending' ? <Badge label="À confirmer" kind="warn" /> : <Badge label="Confirmée" kind="ok" />}
          </Row>
        </Card>
      ) : null}

      {presse && seances > 0 ? (
        <Card style={{ borderColor: colors.warningLine }}>
          <Text style={{ fontFamily: fonts.body, color: colors.warning, ...typo.caption }}>
            {t(
              jours! <= 0
                ? `Ta carte ${carte!.label} est arrivée à échéance. Écris à Eric pour la prolonger.`
                : `Il te reste ${seances} ${seances > 1 ? 'séances' : 'séance'} et ta carte ${carte!.label} expire dans ${jours} ${jours! > 1 ? 'jours' : 'jour'}.`,
            )}
          </Text>
        </Card>
      ) : null}
    </View>
  );
}
