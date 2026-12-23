import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { dl, t, Text } from '../lib/i18n';
import { daysUntilNext, FIELDS, type Frequency, type Measure, type MeasureKey, todayISO } from '../lib/measures';
import { supabase } from '../lib/supabase';
import { colors, fonts, touch } from '../lib/theme';
import { BodyAvatar, type Shape } from './BodyAvatar';
import { LineChart } from './LineChart';
import { Body, Button, Card, DateField, EmptyState, Field, Label, Notice, Row } from './ui';

const num = (s: string) => {
  const v = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(v) && v > 0 ? Math.round(v * 10) / 10 : null;
};
const fmt = (n: number | null | undefined) => (n == null ? '—' : Number(n).toLocaleString(dl(), { maximumFractionDigits: 1 }));
const fmtDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString(dl(), { day: 'numeric', month: 'short', year: 'numeric' });

/** Exagère l'écart pour que l'évolution se voie sur la silhouette (1 cm compte). */
const factor = (first: number | null, last: number | null) => (first && last ? 1 + ((last - first) / first) * 2.5 : 1);

/** Poids et mensurations saisis par le client, avec rappel de fréquence, courbes et silhouette. */
export function SelfMeasures({ clientId, frequency, tape, coach }: { clientId: string; frequency: Frequency; tape: boolean; coach?: boolean }) {
  const [rows, setRows] = useState<Measure[] | null>(null);
  const [form, setForm] = useState<Record<MeasureKey, string>>({ weight_kg: '', waist_cm: '', hips_cm: '', thigh_cm: '', chest_cm: '', arm_cm: '' });
  const [date, setDate] = useState(todayISO());
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const fields = FIELDS.filter((f) => tape || !f.tape);

  const load = useCallback(async () => {
    const { data } = await supabase.from('self_measurements').select('*').eq('client_id', clientId).order('measured_on');
    setRows((data as Measure[]) ?? []);
  }, [clientId]);
  useEffect(() => {
    load();
  }, [load]);

  async function save() {
    setMsg(null);
    const values = Object.fromEntries(fields.map((f) => [f.key, num(form[f.key])]));
    if (!Object.values(values).some((v) => v != null)) return setMsg({ kind: 'error', text: t('Entre au moins une mesure.') });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return setMsg({ kind: 'error', text: t('Vérifie la date (AAAA-MM-JJ).') });
    setBusy(true);
    const existing = rows?.find((r) => r.measured_on === date);
    const { error } = existing
      ? await supabase.from('self_measurements').update(values).eq('id', existing.id)
      : await supabase.from('self_measurements').insert({ client_id: clientId, measured_on: date, ...values });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: t("L'enregistrement n'a pas fonctionné. Réessaie.") });
    setForm({ weight_kg: '', waist_cm: '', hips_cm: '', thigh_cm: '', chest_cm: '', arm_cm: '' });
    setMsg({ kind: 'ok', text: t('Mesures enregistrées. Bravo pour ta régularité !') });
    load();
  }

  async function remove(id: string) {
    await supabase.from('self_measurements').delete().eq('id', id);
    setConfirm(null);
    load();
  }

  if (!rows) return null;
  const last = rows[rows.length - 1];
  const first = rows[0];
  const until = daysUntilNext(last?.measured_on, frequency);
  const firstOf = (k: MeasureKey) => rows.find((r) => r[k] != null)?.[k] ?? null;
  const lastOf = (k: MeasureKey) => [...rows].reverse().find((r) => r[k] != null)?.[k] ?? null;
  const shape: Shape = {
    chest: factor(firstOf('chest_cm'), lastOf('chest_cm')),
    waist: factor(firstOf('waist_cm'), lastOf('waist_cm')),
    hips: factor(firstOf('hips_cm'), lastOf('hips_cm')),
    thigh: factor(firstOf('thigh_cm'), lastOf('thigh_cm')),
    arm: factor(firstOf('arm_cm'), lastOf('arm_cm')),
  };
  const tapeLost = (['waist_cm', 'hips_cm', 'thigh_cm', 'chest_cm'] as MeasureKey[]).reduce((s, k) => {
    const a = firstOf(k);
    const b = lastOf(k);
    return a != null && b != null ? s + (Number(a) - Number(b)) : s;
  }, 0);
  const hasTape = tape && rows.some((r) => r.waist_cm || r.hips_cm || r.thigh_cm || r.chest_cm || r.arm_cm);

  return (
    <View style={{ gap: 16 }}>
      {!coach ? (
        <Card style={until != null && until <= 0 ? { borderColor: colors.accent } : undefined}>
          <Label>{until != null && until <= 0 ? 'C’est le moment de te mesurer' : 'Mes mesures'}</Label>
          <Body muted>
            {frequency === 'none'
              ? t('Ton coach te dira quand prendre tes mesures. Tu peux en ajouter quand tu veux.')
              : until != null && until > 0
                ? `${t('Prochaine mesure dans')} ${until} ${until > 1 ? t('jours') : t('jour')}.`
                : t('Mesure-toi le matin, à jeun, au même endroit à chaque fois. Le mètre ruban bien à plat, sans serrer.')}
          </Body>
          <Row>
            {/* Une mesure est un constat : elle ne se prend pas dans le futur. */}
            <DateField label="Date" value={date} onChange={setDate} max={todayISO()} />
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            {fields.map((f) => (
              <Field
                key={f.key}
                label={`${t(f.label)} (${f.unit})`}
                value={form[f.key]}
                onChangeText={(v) => setForm({ ...form, [f.key]: v })}
                keyboardType="decimal-pad"
                placeholder={lastOf(f.key) != null ? fmt(lastOf(f.key)) : ''}
              />
            ))}
          </Row>
          <Notice text={msg?.text ?? null} kind={msg?.kind} />
          <Button title="Enregistrer mes mesures" onPress={save} loading={busy} />
        </Card>
      ) : null}

      {rows.length === 0 ? (
        // Cette phrase flottait hors de toute carte, posée sur le fond entre deux cartes :
        // elle se lisait comme un reste de page, pas comme l'état d'un bloc.
        coach ? (
          <Card>
            <EmptyState title="Pas encore de mesures" text="Le client saisit son poids et ses mensurations depuis Progrès › Mes mesures." />
          </Card>
        ) : null
      ) : (
        <>
          {hasTape && rows.length > 1 ? (
            <Card>
              <Label>Ta silhouette</Label>
              <BodyAvatar now={shape} startLabel={fmtDate(first.measured_on)} nowLabel={fmtDate(last.measured_on)} />
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: tapeLost > 0 ? colors.success : colors.text, fontSize: 20, textAlign: 'center' }}>
                {tapeLost > 0
                  ? `−${fmt(tapeLost)} cm ${t('au total')}`
                  : tapeLost < 0
                    ? `+${fmt(-tapeLost)} cm ${t('au total')}`
                    : t('Stable')}
              </Text>
              <Body muted style={{ textAlign: 'center' }}>Total taille + hanches + cuisse + poitrine, depuis ta première mesure.</Body>
            </Card>
          ) : null}

          <Card>
            <Label>{`${t('Évolution')} (${rows.length})`}</Label>
            {fields.map((f) => {
              const a = firstOf(f.key);
              const b = lastOf(f.key);
              if (b == null) return null;
              const d = a != null ? Number(b) - Number(a) : null;
              return (
                <View key={f.key} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <Text style={{ flex: 1.6, fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>{t(f.label)}</Text>
                  <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16, textAlign: 'right' }}>
                    {fmt(b)} {f.unit}
                  </Text>
                  <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontWeight: '600', fontSize: 16, textAlign: 'right', color: d == null || Math.abs(d) < 0.05 || f.key === 'arm_cm' ? colors.muted : d < 0 ? colors.success : colors.warning }}>
                    {d == null || rows.length < 2 ? '' : `${d > 0 ? '+' : ''}${fmt(d)}`}
                  </Text>
                </View>
              );
            })}
          </Card>

          {rows.length > 1 ? (
            <Card>
              {fields.map((f) => (
                <LineChart
                  key={f.key}
                  points={rows.filter((r) => r[f.key] != null).map((r) => ({ date: r.measured_on, value: Number(r[f.key]) }))}
                  unit={f.unit}
                  label={t(f.label)}
                  color={f.key === 'weight_kg' ? colors.accent : colors.accent}
                />
              ))}
            </Card>
          ) : null}

          <Card>
            <Label>Historique</Label>
            {[...rows].reverse().map((r) => (
              <View key={r.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 6, gap: 6 }}>
                <Row style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16, width: 100 }}>{fmtDate(r.measured_on)}</Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, flex: 1 }}>
                    {fields
                      .filter((f) => r[f.key] != null)
                      .map((f) => `${t(f.label).replace(/^Tour de |^Tour du /, '')} ${fmt(r[f.key])}`)
                      .join(' · ')}
                  </Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Supprimer" onPress={() => setConfirm(confirm === r.id ? null : r.id)} style={{ minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.muted }}>✕</Text>
                  </Pressable>
                </Row>
                {confirm === r.id ? (
                  <Row>
                    <Text style={{ flex: 1, color: colors.danger, fontFamily: fonts.body, fontSize: 16 }}>Supprimer cette mesure ?</Text>
                    <Button title="Supprimer" variant="ghost" small onPress={() => remove(r.id)} />
                  </Row>
                ) : null}
              </View>
            ))}
          </Card>
        </>
      )}
    </View>
  );
}
