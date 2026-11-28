import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { dayKey } from '../lib/agenda';
import { dl, Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius } from '../lib/theme';
import { Body, Card, Label, Row } from './ui';

// Suivi quotidien de l'hydratation et du sommeil (saisi par le client, visible par le coach).
type Log = { day: string; water_ml: number; sleep_hours: number | null; sleep_quality: number | null };
const WATER = '#0B7285';
const SLEEP = '#6B4E9B'; // même violet que le Yoga dans l'agenda : un seul violet dans l'app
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
      <Text style={{ fontFamily: fonts.bodyBold, color, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function DailyTracker({ clientId, readOnly, waterGoal = 2000, sleepGoal = 8 }: { clientId: string; readOnly?: boolean; waterGoal?: number; sleepGoal?: number }) {
  const days = lastDays(7);
  const today = days[6];
  const [logs, setLogs] = useState<Map<string, Log>>(new Map());

  const load = useCallback(async () => {
    const { data } = await supabase.from('daily_logs').select('day, water_ml, sleep_hours, sleep_quality').eq('client_id', clientId).gte('day', days[0]).order('day');
    setLogs(new Map(((data as Log[]) ?? []).map((l) => [l.day, { ...l, sleep_hours: l.sleep_hours != null ? Number(l.sleep_hours) : null }])));
  }, [clientId]);
  useEffect(() => {
    load();
  }, [load]);

  const cur: Log = logs.get(today) ?? { day: today, water_ml: 0, sleep_hours: null, sleep_quality: null };

  async function save(patch: Partial<Log>) {
    const next = { ...cur, ...patch };
    setLogs(new Map(logs).set(today, next));
    await supabase.from('daily_logs').upsert(
      { client_id: clientId, day: today, water_ml: next.water_ml, sleep_hours: next.sleep_hours, sleep_quality: next.sleep_quality, updated_at: new Date().toISOString() },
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

  return (
    <Card>
      <Label>{readOnly ? 'Hydratation & sommeil · 7 jours' : 'Hydratation & sommeil'}</Label>

      {/* Eau */}
      <View style={{ gap: 8 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16 }}>💧 {t('Eau')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, color: WATER, fontSize: 16 }}>
            {(cur.water_ml / 1000).toFixed(2).replace(/0$/, '')} / {(waterGoal / 1000).toFixed(1)} L
          </Text>
        </Row>
        {!readOnly ? (
          <>
            <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.surface2, overflow: 'hidden' }}>
              <View style={{ width: `${waterPct}%`, height: 12, backgroundColor: WATER }} />
            </View>
            <Row style={{ gap: 8 }}>
              <Step label="+ 250 ml" color={WATER} onPress={() => save({ water_ml: Math.min(10000, cur.water_ml + 250) })} />
              <Step label="+ 500 ml" color={WATER} onPress={() => save({ water_ml: Math.min(10000, cur.water_ml + 500) })} />
              <Step label="− 250" color={colors.muted} onPress={() => save({ water_ml: Math.max(0, cur.water_ml - 250) })} />
            </Row>
            {cur.water_ml >= waterGoal ? <Body style={{ color: WATER }}>{t('Objectif atteint, bravo ! 🎉')}</Body> : null}
          </>
        ) : null}
        <Bars data={days.map((d) => ({ day: d, v: logs.get(d)?.water_ml ?? null }))} goal={waterGoal} color={WATER} unit={(v) => `${v} ml`} />
        {avgWater ? <Body muted>{`${t('Moyenne')} : ${(avgWater / 1000).toFixed(1)} L ${t('par jour')}`}</Body> : null}
      </View>

      {/* Sommeil */}
      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16 }}>🌙 {t('Sommeil de la nuit dernière')}</Text>
          <Text style={{ fontFamily: fonts.bodyBold, color: SLEEP, fontSize: 16 }}>{cur.sleep_hours != null ? `${String(cur.sleep_hours).replace('.', ',')} h` : '—'}</Text>
        </Row>
        {!readOnly ? (
          <>
            <Row style={{ gap: 8 }}>
              <Step label="− 30 min" color={colors.muted} onPress={() => save({ sleep_hours: Math.max(0, (cur.sleep_hours ?? sleepGoal) - 0.5) })} />
              <Step label="+ 30 min" color={SLEEP} onPress={() => save({ sleep_hours: Math.min(16, (cur.sleep_hours ?? sleepGoal - 0.5) + 0.5) })} />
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
                  style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: cur.sleep_quality === i + 1 ? SLEEP : colors.surface2 }}
                >
                  <Text style={{ fontSize: 22 }}>{e}</Text>
                </Pressable>
              ))}
            </Row>
          </>
        ) : null}
        <Bars data={days.map((d) => ({ day: d, v: logs.get(d)?.sleep_hours ?? null }))} goal={sleepGoal} color={SLEEP} unit={(v) => `${v} h`} />
        {avgSleep ? <Body muted>{`${t('Moyenne')} : ${avgSleep.toFixed(1).replace('.', ',')} h ${t('par nuit')} · ${t('objectif')} ${sleepGoal} h`}</Body> : null}
      </View>
    </Card>
  );
}
