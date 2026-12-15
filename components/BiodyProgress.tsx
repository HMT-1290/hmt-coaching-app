import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { dl, t, Text } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, typo } from '../lib/theme';
import { DeltaChart } from './DeltaChart';
import { Body, Card, Label, ProgressBar } from './ui';

export type Metric = {
  id: string;
  measured_on: string;
  weight_kg: number | null;
  fat_pct: number | null;
  fat_kg: number | null;
  fat_ref_pct: number | null;
  muscle_kg: number | null;
  muscle_ref_kg: number | null;
  fat_free_kg: number | null;
  water_l: number | null;
  bmi: number | null;
  bmr_kcal: number | null;
  healthy_weight_kg: number | null;
};

const series = (rows: Metric[], k: keyof Metric) =>
  rows.filter((r) => r[k] != null).map((r) => ({ date: r.measured_on, value: Number(r[k]) }));

const fmt = (n: number | null | undefined, d = 1) => (n == null ? '—' : n.toLocaleString(dl(), { maximumFractionDigits: d }));

// Sens souhaité : 1 = une hausse est positive, -1 = une baisse est positive, 0 = neutre
const ROWS: { key: keyof Metric; label: string; unit: string; good: 1 | -1 | 0; d?: number }[] = [
  { key: 'weight_kg', label: 'Poids', unit: 'kg', good: 0 },
  { key: 'fat_pct', label: 'Masse grasse', unit: '%', good: -1 },
  { key: 'fat_kg', label: 'Masse grasse (kg)', unit: 'kg', good: -1 },
  { key: 'muscle_kg', label: 'Masse musculaire', unit: 'kg', good: 1 },
  { key: 'fat_free_kg', label: 'Masse maigre', unit: 'kg', good: 1 },
  { key: 'water_l', label: 'Eau totale', unit: 'L', good: 0 },
  { key: 'bmi', label: 'IMC', unit: '', good: 0 },
  { key: 'bmr_kcal', label: 'Métabolisme de base', unit: 'kcal', good: 1, d: 0 },
];

/** Progression des bilans Biody : tableau premier → dernier bilan et courbes. Utilisé côté client et côté coach. */
export function BiodyProgress({
  clientId,
  startWeight,
  targetWeight,
  reloadKey,
  coach,
}: {
  clientId: string;
  startWeight?: number | null;
  targetWeight?: number | null;
  reloadKey?: number;
  coach?: boolean;
}) {
  const [rows, setRows] = useState<Metric[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('body_metrics').select('*').eq('client_id', clientId).order('measured_on');
    setRows((data as Metric[]) ?? []);
  }, [clientId]);
  useEffect(() => {
    load();
  }, [load, reloadKey]);

  if (!rows) return null;
  if (rows.length === 0)
    return coach ? null : (
      <Card>
        <Body>Tes résultats apparaîtront ici après ton premier bilan Biody au studio.</Body>
      </Card>
    );

  const first = rows[0];
  const last = rows[rows.length - 1];
  const weight = series(rows, 'weight_kg');
  const start = startWeight ?? weight[0]?.value ?? null;
  const target = targetWeight ?? last.healthy_weight_kg ?? null;
  const current = weight[weight.length - 1]?.value ?? null;
  const pct = start != null && target != null && current != null && start !== target ? ((start - current) / (start - target)) * 100 : null;
  const d = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString(dl());

  return (
    <>
      <Card>
        <Label>{`${t('Évolution · bilans Biody')} (${rows.length})`}</Label>
        <Body muted>{rows.length > 1 ? `${d(first.measured_on)} → ${d(last.measured_on)}` : `${t('Premier bilan le')} ${d(first.measured_on)}`}</Body>
        <View style={{ flexDirection: 'row', paddingVertical: 6 }}>
          <Text style={{ flex: 1.6, fontFamily: fonts.label, ...typo.columnHeader, color: colors.muted }}> </Text>
          {rows.length > 1 ? <Text style={{ flex: 1, fontFamily: fonts.label, ...typo.columnHeader, color: colors.muted, textAlign: 'right', paddingLeft: 6 }}>{t('PREMIER')}</Text> : null}
          <Text style={{ flex: 1, fontFamily: fonts.label, ...typo.columnHeader, color: colors.muted, textAlign: 'right', paddingLeft: 6 }}>{t('DERNIER')}</Text>
          {rows.length > 1 ? <Text style={{ flex: 1, fontFamily: fonts.label, ...typo.columnHeader, color: colors.muted, textAlign: 'right', paddingLeft: 6 }}>{t('ÉCART')}</Text> : null}
        </View>
        {ROWS.filter((r) => last[r.key] != null || first[r.key] != null).map((r) => {
          const a = first[r.key] as number | null;
          const b = last[r.key] as number | null;
          const diff = a != null && b != null ? b - a : null;
          const color =
            diff == null || Math.abs(diff) < 0.05 || r.good === 0 ? colors.text : (diff > 0) === (r.good === 1) ? colors.success : colors.danger;
          return (
            <View key={r.key} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ flex: 1.6, fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>{t(r.label)}</Text>
              {rows.length > 1 ? (
                <Text style={{ flex: 1, fontFamily: fonts.body, color: colors.muted, fontSize: 16, textAlign: 'right' }}>{fmt(a, r.d ?? 1)}</Text>
              ) : null}
              <Text style={{ flex: 1, fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16, textAlign: 'right' }}>
                {fmt(b, r.d ?? 1)} {r.unit}
              </Text>
              {rows.length > 1 ? (
                <Text style={{ flex: 1, fontFamily: fonts.bodyBold, color, fontSize: 16, textAlign: 'right' }}>
                  {diff == null ? '—' : `${diff > 0 ? '+' : ''}${fmt(diff, r.d ?? 1)}`}
                </Text>
              ) : null}
            </View>
          );
        })}
      </Card>

      <Card>
        <Label>Poids</Label>
        {/* Le poids n'a PAS de sens « bon » : perdre est un progres pour un client,
            une regression pour un autre. Les barres restent donc oranges, neutres. */}
        <DeltaChart points={weight} unit="kg" label="Poids" reference={target} />
        {pct != null ? (
          <View style={{ gap: 6 }}>
            <ProgressBar pct={pct} />
            <Body muted>{`${t('Départ')} ${fmt(start)} kg · ${t('objectif')} ${fmt(target)} kg`}</Body>
          </View>
        ) : null}
      </Card>
      <Card>
        <Label>Composition corporelle · Bilan Biody</Label>
        <DeltaChart points={series(rows, 'muscle_kg')} unit="kg" label="Masse musculaire" reference={last.muscle_ref_kg} bon="up" />
        <DeltaChart points={series(rows, 'fat_pct')} unit="%" label="Masse grasse" reference={last.fat_ref_pct} bon="down" />
        <DeltaChart points={series(rows, 'fat_kg')} unit="kg" label="Masse grasse (kg)" bon="down" />
        <DeltaChart points={series(rows, 'fat_free_kg')} unit="kg" label="Masse maigre" bon="up" />
        <DeltaChart points={series(rows, 'water_l')} unit="L" label="Hydratation (eau totale)" bon="up" />
        <Body muted>{`${t('Dernier bilan le')} ${d(last.measured_on)}. ${t('Chaque barre montre ce qui a changé depuis le bilan précédent.')}`}</Body>
      </Card>
    </>
  );
}
