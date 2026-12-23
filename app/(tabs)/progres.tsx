import { withUnlock } from '../../components/Locked';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text, dl, t } from '../../lib/i18n';
import { asymmetry } from '../../components/KinventCard';
import { BiodyProgress } from '../../components/BiodyProgress';
import { Body, Card, Chip, Label, Row, Screen, Skeleton, Title } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { SelfMeasures } from '../../components/SelfMeasures';
import type { Frequency } from '../../lib/measures';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { colors, fonts, typo } from '../../lib/theme';

type Metric = {
  measured_on: string;
  weight_kg: number | null;
  fat_pct: number | null;
  fat_kg: number | null;
  fat_ref_pct: number | null;
  muscle_kg: number | null;
  muscle_ref_kg: number | null;
  water_l: number | null;
  healthy_weight_kg: number | null;
};
type Test = { id: string; tested_on: string; test_type: string; metric: string | null; left_value: number | null; right_value: number | null; value: number | null; unit: string | null };
type Doc = { id: string; title: string; kind: string; storage_path: string; created_at: string };
type Prof = { start_weight_kg: number | null; target_weight_kg: number | null };


function ProgresInner() {
  const { session } = useAuth();
  const uid = session?.user.id;
  const [metrics, setMetrics] = useState<Metric[] | null>(null);
  const [tests, setTests] = useState<Test[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [prof, setProf] = useState<Prof | null>(null);
  const [stats, setStats] = useState<{ sessions: number; weeks: number } | null>(null);
  const { profile } = useAuth();
  const freq = (profile?.measure_frequency ?? 'none') as Frequency;
  const [tab, setTab] = useState<'bilans' | 'mesures'>(freq !== 'none' ? 'mesures' : 'bilans');

  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      (async () => {
        const [m, t, d, p] = await Promise.all([
          supabase.from('body_metrics').select('*').eq('client_id', uid).order('measured_on'),
          supabase.from('kinvent_tests').select('*').eq('client_id', uid).order('tested_on', { ascending: false }),
          supabase.from('documents').select('*').eq('client_id', uid).order('created_at', { ascending: false }),
          supabase.from('profiles').select('start_weight_kg, target_weight_kg').eq('id', uid).single(),
        ]);
        setMetrics((m.data as Metric[]) ?? []);
        setTests((t.data as Test[]) ?? []);
        setDocs((d.data as Doc[]) ?? []);
        setProf(p.data as Prof);
        // Séances réalisées et semaines complètes
        const { data: logs } = await supabase.from('workout_logs').select('workout_id').eq('client_id', uid).eq('completed', true);
        const done = new Set((logs ?? []).map((l) => l.workout_id));
        const { data: prog } = await supabase.from('programs').select('id').eq('client_id', uid).eq('active', true).limit(1).maybeSingle();
        let weeks = 0;
        if (prog) {
          const { data: ws } = await supabase.from('workouts').select('id, week').eq('program_id', prog.id);
          const byWeek = new Map<number, string[]>();
          (ws ?? []).forEach((w) => byWeek.set(w.week, [...(byWeek.get(w.week) ?? []), w.id]));
          weeks = [...byWeek.values()].filter((ids) => ids.length > 0 && ids.every((id) => done.has(id))).length;
        }
        setStats({ sessions: (logs ?? []).length, weeks });
      })();
    }, [uid])
  );

  async function openDoc(d: Doc) {
    const { data } = await supabase.storage.from('documents').createSignedUrl(d.storage_path, 3600);
    if (data?.signedUrl) Linking.openURL(data.signedUrl);
  }

  if (metrics === null) return <Screen><Card><Skeleton lines={6} /></Card></Screen>;
  // Dernier test par type pour l'affichage client
  const latestTests = tests.filter((t, i) => tests.findIndex((x) => x.test_type === t.test_type && x.metric === t.metric) === i);

  return (
    <Screen>
      <Title accent="Mesurés.">Mes progrès.</Title>
      <Row style={{ gap: 6 }}>
        <Chip label="Bilans & séances" active={tab === 'bilans'} onPress={() => setTab('bilans')} />
        <Chip label="Mes mesures" active={tab === 'mesures'} onPress={() => setTab('mesures')} />
      </Row>

      {tab === 'mesures' && uid ? (
        <SelfMeasures clientId={uid} frequency={freq} tape={profile?.measure_tape !== false} />
      ) : (
      <>

      {/* Les deux chiffres etaient dans deux cartes separees, tous les deux en orange,
          tous les deux a 40 px. Ils criaient donc a EGALITE, alors que l'un valait 1 et
          l'autre 0 : l'accent portait un zero comme s'il portait un exploit, et les deux
          cartes identiques cote a cote donnaient la monotonie que l'ecran renvoyait.

          Repris sur la rangee de statistiques de la reference : une seule carte, un filet
          entre les deux colonnes, le libelle en capitales minuscules sous le chiffre. Et
          surtout une regle : l'ORANGE NE PORTE UN CHIFFRE QUE S'IL VAUT QUELQUE CHOSE.
          A zero, il passe en gris. Un compteur a zero n'est pas une reussite, et le dire
          dans la couleur de la marque est un mensonge poli. */}
      {stats ? (
        <Card>
          <Row style={{ alignItems: 'stretch' }}>
            {[
              { v: stats.sessions, l: 'SÉANCES RÉALISÉES' },
              { v: stats.weeks, l: 'SEMAINES À 100 %' },
            ].map((c, i) => (
              <View key={c.l} style={{ flex: 1, alignItems: 'center', gap: 4, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.line }}>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: c.v > 0 ? colors.accent : colors.muted, fontSize: 40, lineHeight: 46 }}>{c.v}</Text>
                <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label, textAlign: 'center' }}>{t(c.l)}</Text>
              </View>
            ))}
          </Row>
        </Card>
      ) : null}

      {uid ? <BiodyProgress clientId={uid} startWeight={prof?.start_weight_kg} targetWeight={prof?.target_weight_kg} /> : null}

      {latestTests.length > 0 ? (
        <Card>
          <Label>Tests Kinvent</Label>
          {latestTests.map((t) => {
            const a = asymmetry(t.left_value, t.right_value);
            return (
              <View key={t.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line, gap: 2 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>
                  {t.test_type}
                  {t.metric ? ` · ${t.metric}` : ''}
                </Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  {t.value != null
                    ? `${t.value} ${t.unit ?? ''}`
                    : `Gauche ${t.left_value ?? '—'} · Droite ${t.right_value ?? '—'} ${t.unit ?? ''}${a != null ? ` · asymétrie ${a} %` : ''}`}
                  {'  '}· {new Date(t.tested_on + 'T00:00:00').toLocaleDateString(dl())}
                </Text>
              </View>
            );
          })}
        </Card>
      ) : null}

      {docs.length > 0 ? (
        <Card>
          <Label>Mes bilans (PDF)</Label>
          {docs.map((d) => (
            <Pressable key={d.id} accessibilityRole="link" onPress={() => openDoc(d)} style={{ minHeight: 44, justifyContent: 'center', borderTopWidth: 1, borderTopColor: colors.line }}>
              <Row style={{ gap: 10, flexWrap: 'nowrap' }}>
              <Icon name="document" color={colors.accent} size={20} />
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17, flex: 1 }}>{d.title}</Text>
            </Row>
            </Pressable>
          ))}
        </Card>
      ) : null}
      </>
      )}
    </Screen>
  );
}

export default withUnlock(ProgresInner, 'Mes progrès.');
