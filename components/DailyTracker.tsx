import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { dayKey } from '../lib/agenda';
import { dl, Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { Icon } from './Icon';
import { colors, fonts, radius } from '../lib/theme';
import { Body, Card, Field, Label, Row } from './ui';

// Suivi quotidien de l'hydratation et du sommeil (saisi par le client, visible par le coach).
type Log = { day: string; water_ml: number; sleep_hours: number | null; sleep_quality: number | null; steps: number | null };
/**
 * Deux couleurs par thème, pas une. C'est le partage que fait déjà `lib/agenda.ts` :
 * `fill` est l'aplat (jauge, pastille sélectionnée), `text` est la version éclaircie
 * posée sur le fond nuit. Une seule couleur pour les deux ne peut pas tenir les deux
 * seuils à la fois — l'ancien `#0B7285` plafonnait à 3,45:1 en texte, sous les 4,5:1
 * exigés, et l'ancien violet `#6B4E9B` à 2,92:1 ne passait même pas le seuil graphique.
 *
 * Le violet est maintenant RÉELLEMENT celui du Yoga dans l'agenda : l'ancien commentaire
 * l'affirmait déjà, mais `#6B4E9B` n'a jamais été `#7C3AED`.
 */
// Fond clair depuis le 23.12 : les textes clairs (#5FD3E8, #C4A5FF) etaient faits pour
// du noir et tombaient sous 2:1 sur du blanc. Le texte prend desormais une valeur
// FONCEE de la meme teinte — eau 4,67:1 et sommeil 5,23:1 sur la surface relevee.
const WATER = { fill: '#077490', text: '#077490' }; // 4,61:1 sur le pave #E9EEF5
const SLEEP = { fill: '#7C3AED', text: '#7C3AED' }; // 5,23:1 au pire cas
// L'eau et le sommeil gardent leur cyan et leur violet alors que le bleu a quitté le
// reste de l'app : ce sont les deux seules couleurs qui disent CE QU'ELLES MESURENT.
// De l'eau orange ne veut rien dire. Le violet ne vient plus de Yoga, qui est passé
// au chaud le 09.12 — il ne faut donc plus les changer ensemble.
/**
 * Les pas. Vert, parce qu'il fallait une TROISIEME couleur qui ne se confonde ni avec
 * l'eau ni avec le sommeil : 40,7 de deltaE avec le cyan, 134 avec le violet. 6,14:1
 * sur la carte blanche, 5,26:1 sur le pave.
 */
const STEPS = { fill: '#2A6E48', text: '#2A6E48' };
/**
 * L'objectif est le meme pour tout le monde, decide le 23.12 : 10 000, le chiffre du
 * brief. L'eau et le sommeil, eux, se reglent par client dans `profiles` — si les pas
 * doivent suivre un jour, c'est une colonne `step_goal` et rien d'autre a changer ici.
 */
const STEP_GOAL = 10000;
const QUALITY = ['😫', '😕', '😐', '🙂', '😴'];

const lastDays = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return dayKey(d.toISOString());
  });

function Bars({ data, goal, color, unit }: { data: { day: string; v: number | null }[]; goal: number; color: string; unit: (v: number) => string }) {
  const max = Math.max(goal * 1.2, ...data.map((d) => d.v ?? 0));
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 70 }}>
        {data.map((d) => {
          const h = d.v ? Math.max(4, (d.v / max) * 70) : 2;
          const ok = (d.v ?? 0) >= goal;
          return (
            <View key={d.day} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 70 }} accessibilityLabel={`${d.day} ${d.v != null ? unit(d.v) : '—'}`}>
              <View style={{ width: '70%', height: h, borderRadius: 4, backgroundColor: d.v ? color : colors.line, opacity: ok ? 1 : 0.55 }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {data.map((d) => (
          <Text key={d.day} style={{ flex: 1, textAlign: 'center', fontFamily: fonts.body, fontSize: 16, color: colors.muted }}>
            {new Date(d.day + 'T12:00:00').toLocaleDateString(dl(), { weekday: 'narrow' })}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Step({ label, onPress, color }: { label: string; onPress: () => void; color: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.button, borderWidth: 1, borderColor: color, opacity: pressed ? 0.7 : 1, minWidth: 64, alignItems: 'center' })}
    >
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function DailyTracker({ clientId, readOnly, waterGoal = 2000, sleepGoal = 8 }: { clientId: string; readOnly?: boolean; waterGoal?: number; sleepGoal?: number }) {
  const days = lastDays(7);
  const today = days[6];
  const [logs, setLogs] = useState<Map<string, Log>>(new Map());
  /** Le texte tape dans le champ des pas, tant qu'il n'est pas valide. */
  const [saisiePas, setSaisiePas] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('daily_logs').select('day, water_ml, sleep_hours, sleep_quality, steps').eq('client_id', clientId).gte('day', days[0]).order('day');
    setLogs(new Map(((data as Log[]) ?? []).map((l) => [l.day, { ...l, sleep_hours: l.sleep_hours != null ? Number(l.sleep_hours) : null }])));
  }, [clientId]);
  useEffect(() => {
    load();
  }, [load]);

  const cur: Log = logs.get(today) ?? { day: today, water_ml: 0, sleep_hours: null, sleep_quality: null, steps: null };

  // Le champ se remplit avec ce qui est deja en base au chargement, sinon le client
  // rouvre l'app, voit « 7 432 » au-dessus et un champ vide en dessous, et croit que
  // sa saisie est perdue. La comparaison sur la valeur ANALYSEE, et non sur le texte,
  // est ce qui empeche l'effet d'ecraser « 7 4 » pendant qu'il tape.
  useEffect(() => {
    const tape = parseInt(saisiePas.replace(/[^0-9]/g, ''), 10);
    if (cur.steps != null && cur.steps !== (Number.isFinite(tape) ? tape : NaN)) setSaisiePas(String(cur.steps));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur.steps]);

  async function save(patch: Partial<Log>) {
    const next = { ...cur, ...patch };
    setLogs(new Map(logs).set(today, next));
    await supabase.from('daily_logs').upsert(
      { client_id: clientId, day: today, water_ml: next.water_ml, sleep_hours: next.sleep_hours, sleep_quality: next.sleep_quality, steps: next.steps, updated_at: new Date().toISOString() },
      { onConflict: 'client_id,day' }
    );
  }

  const waterPct = Math.min(100, (cur.water_ml / waterGoal) * 100);
  const avg = (f: (l: Log) => number | null) => {
    const v = days.map((d) => logs.get(d)).filter(Boolean).map((l) => f(l!)).filter((x): x is number => x != null && x > 0);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const avgWater = avg((l) => l.water_ml);
  const avgSleep = avg((l) => l.sleep_hours);
  const avgSteps = avg((l) => l.steps);
  const stepsPct = Math.min(100, ((cur.steps ?? 0) / STEP_GOAL) * 100);

  /** Enregistre ce qui est tape dans le champ des pas. Un champ vide efface la valeur. */
  const valider = () => {
    const n = parseInt(saisiePas.replace(/[^0-9]/g, ''), 10);
    if (saisiePas.trim() === '') return save({ steps: null });
    if (Number.isFinite(n)) return save({ steps: Math.min(200000, n) });
  };

  return (
    <Card>
      <Label>{readOnly ? 'Hydratation & sommeil · 7 jours' : 'Hydratation & sommeil'}</Label>

      {/* Eau */}
      <View style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Icon name="eau" color={WATER.text} size={18} />
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{t('Eau')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: WATER.text, fontSize: 16 }}>
            {(cur.water_ml / 1000).toFixed(2).replace(/0$/, '')} / {(waterGoal / 1000).toFixed(1)} L
          </Text>
        </Row>
        {!readOnly ? (
          <>
            <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.surface2, overflow: 'hidden' }}>
              <View style={{ width: `${waterPct}%`, height: 12, backgroundColor: WATER.fill }} />
            </View>
            <Row style={{ gap: 8 }}>
              <Step label="+ 250 ml" color={WATER.text} onPress={() => save({ water_ml: Math.min(10000, cur.water_ml + 250) })} />
              <Step label="+ 500 ml" color={WATER.text} onPress={() => save({ water_ml: Math.min(10000, cur.water_ml + 500) })} />
              <Step label="− 250" color={colors.muted} onPress={() => save({ water_ml: Math.max(0, cur.water_ml - 250) })} />
            </Row>
            {cur.water_ml >= waterGoal ? <Body style={{ color: WATER.text }}>{t('Objectif atteint, bravo ! 🎉')}</Body> : null}
          </>
        ) : null}
        <Bars data={days.map((d) => ({ day: d, v: logs.get(d)?.water_ml ?? null }))} goal={waterGoal} color={WATER.fill} unit={(v) => `${v} ml`} />
        {avgWater ? <Body muted>{`${t('Moyenne')} : ${(avgWater / 1000).toFixed(1)} L ${t('par jour')}`}</Body> : null}
      </View>

      {/* Sommeil */}
      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Icon name="lune" color={SLEEP.text} size={18} />
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{t('Sommeil de la nuit dernière')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: SLEEP.text, fontSize: 16 }}>{cur.sleep_hours != null ? `${String(cur.sleep_hours).replace('.', ',')} h` : '—'}</Text>
        </Row>
        {!readOnly ? (
          <>
            <Row style={{ gap: 8 }}>
              <Step label="− 30 min" color={colors.muted} onPress={() => save({ sleep_hours: Math.max(0, (cur.sleep_hours ?? sleepGoal) - 0.5) })} />
              <Step label="+ 30 min" color={SLEEP.text} onPress={() => save({ sleep_hours: Math.min(16, (cur.sleep_hours ?? sleepGoal - 0.5) + 0.5) })} />
            </Row>
            <Body muted>{t('Qualité du sommeil')}</Body>
            <Row style={{ gap: 6 }}>
              {QUALITY.map((e, i) => (
                <Pressable
                  key={e}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('Qualité')} ${i + 1}/5`}
                  accessibilityState={{ selected: cur.sleep_quality === i + 1 }}
                  onPress={() => save({ sleep_quality: i + 1, sleep_hours: cur.sleep_hours ?? sleepGoal })}
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cur.sleep_quality === i + 1 ? SLEEP.fill : colors.surface2 }}
                >
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </Pressable>
              ))}
            </Row>
          </>
        ) : null}
        <Bars data={days.map((d) => ({ day: d, v: logs.get(d)?.sleep_hours ?? null }))} goal={sleepGoal} color={SLEEP.fill} unit={(v) => `${v} h`} />
        {avgSleep ? <Body muted>{`${t('Moyenne')} : ${avgSleep.toFixed(1).replace('.', ',')} h ${t('par nuit')} · ${t('objectif')} ${sleepGoal} h`}</Body> : null}
      </View>

      {/* Pas */}
      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Icon name="pas" color={STEPS.text} size={18} />
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{t('Pas aujourd’hui')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: STEPS.text, fontSize: 16, fontVariant: ['tabular-nums'] }}>
            {cur.steps != null ? `${cur.steps.toLocaleString('fr-CH').replace(/\u202f|,/g, ' ')} / 10 000` : '—'}
          </Text>
        </Row>
        {!readOnly ? (
          <>
            <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.surface2, overflow: 'hidden' }}>
              <View style={{ width: `${stepsPct}%`, height: 12, backgroundColor: STEPS.fill }} />
            </View>
            {/* Un champ libre, pas des boutons « + 1 000 ». On ne fait pas des pas par
                paquets de mille : on lit un chiffre sur son telephone et on le recopie.
                L'ecriture part quand on QUITTE le champ, pas a chaque chiffre tape.

                `onBlur`, et surtout pas `onEndEditing` : sur react-native-web ce dernier
                n'est jamais appele. Teste a l'ecran — le champ gardait « 7432 », le
                compteur au-dessus restait a « — », et rien n'allait en base. Le bug ne
                se voit que si on regarde le chiffre du haut, pas le champ. */}
            <Field
              label="Pas comptés par ton téléphone"
              value={saisiePas}
              onChangeText={setSaisiePas}
              onBlur={valider}
              onSubmitEditing={valider}
              keyboardType="number-pad"
              inputMode="numeric"
              placeholder="7 432"
            />
            {(cur.steps ?? 0) >= STEP_GOAL ? <Body style={{ color: STEPS.text }}>{t('Objectif atteint, bravo ! 🎉')}</Body> : null}
          </>
        ) : null}
        <Bars data={days.map((d) => ({ day: d, v: logs.get(d)?.steps ?? null }))} goal={STEP_GOAL} color={STEPS.fill} unit={(v) => `${v} pas`} />
        {avgSteps ? <Body muted>{`${t('Moyenne')} : ${Math.round(avgSteps).toLocaleString('fr-CH').replace(/\u202f|,/g, ' ')} ${t('pas par jour')}`}</Body> : null}
      </View>
    </Card>
  );
}
