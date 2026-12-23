import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, typo } from '../lib/theme';
import { Avatar, Body, Card, Chip, Label, Row, Skeleton } from './ui';

/**
 * Les habitudes de TOUS les clients sur une periode, cote a cote. Eric voulait reperer
 * d'un coup d'oeil qui decroche, pas eplucher une fiche a la fois : les lignes sont donc
 * triees du moins regulier au plus regulier, et la premiere ligne est celle a qui ecrire.
 *
 * Aucun SQL n'a ete necessaire : la politique `dl_read` de daily_logs autorise deja le
 * coach a lire les releves de tous ses clients (`client_id = auth.uid() or is_coach()`).
 */

type Log = { client_id: string; day: string; water_ml: number; sleep_hours: number | null; sleep_quality: number | null };
type Client = { id: string; full_name: string | null; email: string | null };
type Periode = 'semaine' | 'mois' | 'trimestre';

/** 2,5 L minimum pour tout le monde, choisi par Eric le 15.12. */
const CIBLE_ML = 2500;
/** 7 h minimum par nuit, consigne donnee par Eric le 15.12. C'est ce qu'il demande
 *  aux clients dans le rappel du matin : il faut donc qu'il le MESURE ici, sinon il
 *  envoie une consigne dont il ne voit jamais le resultat. */
const CIBLE_SOMMEIL_H = 7;

const JOURS: Record<Periode, number> = { semaine: 7, mois: 30, trimestre: 90 };
const LIBELLE: Record<Periode, string> = { semaine: 'Cette semaine', mois: 'Ce mois', trimestre: '3 mois' };

const jourISO = (d: Date) => d.toISOString().slice(0, 10);

type Ligne = {
  client: Client;
  eauMoy: number;      // litres par jour, jours vides comptes comme zero
  partCible: number;   // % de jours de la periode a 2,5 L ou plus
  qualite: number | null;
  heures: number | null;
  remplis: number;     // jours effectivement saisis
};

function Stat({ valeur, libelle, teinte }: { valeur: string; libelle: string; teinte: string }) {
  return (
    <View style={{ flex: 1, gap: 1 }}>
      <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: teinte, fontSize: 19 }}>{valeur}</Text>
      {/* 13 px : l'exception « en-tetes de colonnes » de la charte. Ces libelles SONT
          les en-tetes, simplement poses sous leur chiffre au lieu d'au-dessus. */}
      <Text numberOfLines={1} style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>{t(libelle)}</Text>
    </View>
  );
}

export function Habitudes() {
  const [periode, setPeriode] = useState<Periode>('mois');
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [clients, setClients] = useState<Client[]>([]);

  useEffect(() => {
    let vivant = true;
    (async () => {
      setLogs(null);
      const depuis = new Date();
      depuis.setDate(depuis.getDate() - (JOURS[periode] - 1));
      const [l, c] = await Promise.all([
        supabase.from('daily_logs').select('client_id, day, water_ml, sleep_hours, sleep_quality').gte('day', jourISO(depuis)),
        supabase.from('profiles').select('id, full_name, email').eq('role', 'client').order('full_name'),
      ]);
      if (!vivant) return;
      setClients((c.data as Client[]) ?? []);
      setLogs((l.data as Log[]) ?? []);
    })();
    return () => {
      vivant = false;
    };
  }, [periode]);

  const lignes = useMemo<Ligne[]>(() => {
    if (!logs) return [];
    const n = JOURS[periode];
    const par = new Map<string, Log[]>();
    for (const g of logs) par.set(g.client_id, [...(par.get(g.client_id) ?? []), g]);
    return clients
      .map((client) => {
        const mes = par.get(client.id) ?? [];
        // Les jours NON SAISIS comptent comme zero : c'est la regle d'Eric, posee le
        // 15.12 apres que je l'aie averti qu'elle confond « n'a pas bu » et « n'a pas
        // note ». D'ou la colonne « remplis » juste a cote : elle ne change pas le
        // calcul, elle rend le chiffre interpretable. Une moyenne de 0,8 L sur 4 jours
        // remplis sur 30 ne dit rien sur la soif du client, et tout sur son appli.
        const totalMl = mes.reduce((s, g) => s + (g.water_ml ?? 0), 0);
        const atteints = mes.filter((g) => (g.water_ml ?? 0) >= CIBLE_ML).length;
        const qual = mes.filter((g) => g.sleep_quality != null);
        const heur = mes.filter((g) => g.sleep_hours != null);
        return {
          client,
          eauMoy: totalMl / n / 1000,
          partCible: Math.round((atteints / n) * 100),
          // Le sommeil, lui, ne compte QUE les nuits notees : une nuit non saisie n'est
          // pas une nuit de mauvaise qualite, et la moyenne d'une note de 1 a 5 n'a pas
          // de zero qui veuille dire quelque chose.
          qualite: qual.length ? qual.reduce((s, g) => s + (g.sleep_quality as number), 0) / qual.length : null,
          heures: heur.length ? heur.reduce((s, g) => s + Number(g.sleep_hours), 0) / heur.length : null,
          remplis: mes.length,
        };
      })
      .sort((a, b) => a.partCible - b.partCible || a.eauMoy - b.eauMoy);
  }, [logs, clients, periode]);

  const couleurPart = (p: number) => (p >= 70 ? colors.success : p >= 40 ? colors.warning : colors.danger);
  // Le vert ne se donne qu'a partir de la consigne elle-meme : 7 h. En dessous de 6 h
  // c'est rouge, parce qu'une moyenne a 5 h n'est pas « presque bien ».
  const couleurHeures = (h: number | null) =>
    h === null ? colors.muted : h >= CIBLE_SOMMEIL_H ? colors.success : h >= 6 ? colors.warning : colors.danger;

  return (
    <View style={{ gap: space.md }}>
      <Row style={{ gap: space.sm }}>
        {(['semaine', 'mois', 'trimestre'] as Periode[]).map((p) => (
          <Chip key={p} label={LIBELLE[p]} active={periode === p} onPress={() => setPeriode(p)} />
        ))}
      </Row>

      {logs === null ? (
        <Card>
          <Skeleton lines={5} />
        </Card>
      ) : lignes.length === 0 ? (
        <Card>
          <Body muted>Aucun client pour l'instant.</Body>
        </Card>
      ) : (
        <Card>
          {/* Une rangee de quatre colonnes plus un avatar ne tient PAS a 375 px : il
              restait 87 px au nom, qui tombait a « Be… », et l'en-tete « SOMMEIL » se
              coupait en « SOMME / IL ». Vu a l'ecran le 15.12.
              Le nom prend donc sa ligne, les trois chiffres la suivante, chacun avec son
              libelle sous lui — ce qui supprime du meme coup la rangee d'en-tetes. */}
          {lignes.map((l, i) => (
            <View
              key={l.client.id}
              style={{ gap: space.sm, paddingTop: i ? space.md : 0, borderTopWidth: i ? 1 : 0, borderTopColor: colors.lineSoft }}
            >
              <Row style={{ gap: space.sm }}>
                <Avatar name={l.client.full_name ?? l.client.email} size={36} index={i} />
                <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption }}>
                  {l.client.full_name ?? l.client.email}
                </Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>
                  {l.remplis}/{JOURS[periode]} {t('jours saisis')}
                </Text>
              </Row>

              <Row style={{ gap: space.sm }}>
                <Stat valeur={`${l.eauMoy.toFixed(1)} L`} libelle="eau / jour" teinte={l.eauMoy > 0 ? colors.text : colors.muted} />
                <Stat valeur={`${l.partCible} %`} libelle="à 2,5 L" teinte={couleurPart(l.partCible)} />
                {/* Une QUATRIEME colonne ne tient pas a 375 px. Le chiffre porte donc
                    les heures, qui sont la consigne chiffree d'Eric (7 h minimum), et la
                    qualite passe en libelle : elle reste lue, sans voler sa place a ce
                    qui se mesure contre un objectif. */}
                <Stat
                  valeur={l.heures === null ? '—' : `${l.heures.toFixed(1)} h`}
                  libelle={l.qualite !== null ? `qualité ${l.qualite.toFixed(1)}/5` : 'sommeil'}
                  teinte={couleurHeures(l.heures)}
                />
              </Row>
            </View>
          ))}
        </Card>
      )}

      <Text style={{ fontFamily: fonts.body, ...typo.caption, color: colors.muted }}>
        {t(
          'Un jour sans saisie compte comme zéro litre, d’où la colonne « jours saisis ». Le sommeil ne compte que les nuits notées : vert à partir de 7 h, la consigne donnée aux clients.',
        )}
      </Text>
    </View>
  );
}
