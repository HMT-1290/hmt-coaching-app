import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text, dl } from '../lib/i18n';
import { todayISO } from '../lib/data';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Notice, Row } from './ui';

// Tests Kinvent les plus utilisés chez HMT (repris de l'export Kinvent)
export const KINVENT_TESTS: { key: string; label: string; metric: string; unit: string; bilateral: boolean; lowerIsBetter?: boolean }[] = [
  { key: 'grip', label: 'Force de préhension', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'squat', label: 'Analyse de squats', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'cmj', label: 'CMJ (saut)', metric: 'Hauteur', unit: 'cm', bilateral: false },
  { key: 'skipping', label: 'Skipping', metric: 'Temps de contact moyen', unit: 'ms', bilateral: true, lowerIsBetter: true },
  { key: 'balance_bi', label: 'Équilibre bipodal', metric: 'Répartition du poids', unit: '%', bilateral: true },
  { key: 'balance_uni', label: 'Équilibre unipodal', metric: "Surface d'ellipse", unit: 'mm²', bilateral: true, lowerIsBetter: true },
  { key: 'dyna', label: 'Dynamométrie', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'other', label: 'Autre test', metric: '', unit: '', bilateral: true },
];

type Test = {
  id: string;
  tested_on: string;
  test_type: string;
  metric: string | null;
  left_value: number | null;
  right_value: number | null;
  value: number | null;
  unit: string | null;
  notes: string | null;
};

export const asymmetry = (l: number | null, r: number | null) =>
  l != null && r != null && Math.max(l, r) > 0 ? Math.round((Math.abs(l - r) / Math.max(l, r)) * 1000) / 10 : null;

const fmt = (n: number | null) => (n == null ? '—' : n.toLocaleString(dl(), { maximumFractionDigits: 1 }));
const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

export default function KinventCard({ clientId }: { clientId: string }) {
  const [tests, setTests] = useState<Test[]>([]);
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState(KINVENT_TESTS[0].key);
  const [date, setDate] = useState(todayISO());
  const [metric, setMetric] = useState(KINVENT_TESTS[0].metric);
  const [unit, setUnit] = useState(KINVENT_TESTS[0].unit);
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [single, setSingle] = useState('');
  const [notes, setNotes] = useState('');
  const [pdf, setPdf] = useState<{ name: string; data: Blob | ArrayBuffer } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const def = KINVENT_TESTS.find((t) => t.key === type)!;

  const load = useCallback(async () => {
    const { data } = await supabase.from('kinvent_tests').select('*').eq('client_id', clientId).order('tested_on', { ascending: false });
    setTests((data as Test[]) ?? []);
  }, [clientId]);
  useEffect(() => {
    load();
  }, [load]);

  function chooseType(k: string) {
    const d = KINVENT_TESTS.find((t) => t.key === k)!;
    setType(k);
    setMetric(d.metric);
    setUnit(d.unit);
  }

  async function pickPdf() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    const data = Platform.OS === 'web' && a.file ? a.file : await (await fetch(a.uri)).arrayBuffer();
    setPdf({ name: a.name, data });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    let document_id: string | null = null;
    if (pdf) {
      const path = `${clientId}/kinvent-${Date.now()}.pdf`;
      const up = await supabase.storage.from('documents').upload(path, pdf.data, { contentType: 'application/pdf' });
      if (!up.error) {
        const { data: doc } = await supabase
          .from('documents')
          .insert({ client_id: clientId, title: `Kinvent · ${def.label} · ${new Date(date + 'T00:00:00').toLocaleDateString(dl())}`, kind: 'kinvent', storage_path: path })
          .select('id')
          .single();
        document_id = doc?.id ?? null;
      }
    }
    const { error } = await supabase.from('kinvent_tests').insert({
      client_id: clientId,
      tested_on: date,
      test_type: type === 'other' ? metric || 'Autre test' : def.label,
      metric: metric || null,
      unit: unit || null,
      left_value: def.bilateral ? num(left) : null,
      right_value: def.bilateral ? num(right) : null,
      value: def.bilateral ? null : num(single),
      notes: notes.trim() || null,
      document_id,
    });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: "Le test n'a pas pu être enregistré. Vérifie la date (AAAA-MM-JJ)." });
    setLeft('');
    setRight('');
    setSingle('');
    setNotes('');
    setPdf(null);
    setAdding(false);
    setMsg({ kind: 'ok', text: 'Test Kinvent enregistré.' });
    load();
  }

  async function remove(id: string) {
    await supabase.from('kinvent_tests').delete().eq('id', id);
    load();
  }

  // Évolution : on compare chaque test au précédent du même type
  const previousOf = (t: Test) => tests.find((x) => x.test_type === t.test_type && x.metric === t.metric && x.tested_on < t.tested_on);

  return (
    <Card>
      <Label>Tests Kinvent</Label>
      {!adding ? (
        <Button title="+ Ajouter un test Kinvent" variant="blue" onPress={() => setAdding(true)} />
      ) : (
        <View style={{ gap: 12 }}>
          <Row style={{ gap: 6 }}>
            {KINVENT_TESTS.map((t) => (
              <Chip key={t.key} label={t.label} active={type === t.key} onPress={() => chooseType(t.key)} />
            ))}
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Date du test (AAAA-MM-JJ)" value={date} onChangeText={setDate} />
            <Field label="Mesure" value={metric} onChangeText={setMetric} placeholder="Force max" />
            <Field label="Unité" value={unit} onChangeText={setUnit} placeholder="kg" />
          </Row>
          {def.bilateral ? (
            <Row style={{ alignItems: 'flex-end' }}>
              <Field label={`Gauche${unit ? ` (${unit})` : ''}`} value={left} onChangeText={setLeft} keyboardType="decimal-pad" />
              <Field label={`Droite${unit ? ` (${unit})` : ''}`} value={right} onChangeText={setRight} keyboardType="decimal-pad" />
              <View style={{ flexGrow: 1, flexBasis: 140, gap: 6 }}>
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16 }}>Asymétrie</Text>
                <Text style={{ fontFamily: fonts.head, color: colors.orange, fontSize: 26 }}>
                  {asymmetry(num(left), num(right)) != null ? `${fmt(asymmetry(num(left), num(right)))} %` : '—'}
                </Text>
              </View>
            </Row>
          ) : (
            <Field label={`Valeur${unit ? ` (${unit})` : ''}`} value={single} onChangeText={setSingle} keyboardType="decimal-pad" />
          )}
          <Field label="Commentaire (facultatif)" value={notes} onChangeText={setNotes} placeholder="Déficit RFD côté gauche…" />
          <Row>
            <Button title={pdf ? `PDF joint : ${pdf.name.slice(0, 28)}` : 'Joindre le rapport PDF (facultatif)'} variant="ghost" small onPress={pickPdf} />
          </Row>
          <Row>
            <View style={{ flexGrow: 1 }}>
              <Button title="Enregistrer le test" onPress={save} loading={busy} disabled={def.bilateral ? !left && !right : !single} />
            </View>
            <Button title="Annuler" variant="ghost" onPress={() => setAdding(false)} />
          </Row>
        </View>
      )}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {tests.length === 0 ? <Body muted>Aucun test Kinvent enregistré.</Body> : null}
      {tests.map((t) => {
        const asym = asymmetry(t.left_value, t.right_value);
        const prev = previousOf(t);
        const prevAsym = prev ? asymmetry(prev.left_value, prev.right_value) : null;
        const def2 = KINVENT_TESTS.find((d) => d.label === t.test_type);
        return (
          <View key={t.id} style={{ padding: 12, borderRadius: 8, backgroundColor: colors.surface2, gap: 4 }}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17, flex: 1 }}>
                {t.test_type}
                {t.metric ? ` · ${t.metric}` : ''}
              </Text>
              <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{new Date(t.tested_on + 'T00:00:00').toLocaleDateString(dl())}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Supprimer ce test" onPress={() => remove(t.id)} style={{ width: 44, height: 32, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: colors.muted }}>✕</Text>
              </Pressable>
            </Row>
            {t.value != null ? (
              <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 22 }}>
                {fmt(t.value)} {t.unit}
                {prev?.value != null ? (
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.blueText }}>
                    {'  '}
                    {t.value - prev.value >= 0 ? '+' : ''}
                    {fmt(t.value - prev.value)} vs précédent
                  </Text>
                ) : null}
              </Text>
            ) : (
              <Row style={{ gap: 16 }}>
                <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 17 }}>
                  G <Text style={{ fontFamily: fonts.head, fontSize: 20 }}>{fmt(t.left_value)}</Text> · D{' '}
                  <Text style={{ fontFamily: fonts.head, fontSize: 20 }}>{fmt(t.right_value)}</Text> {t.unit}
                </Text>
                {asym != null ? (
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: asym > 15 ? colors.danger : asym > 10 ? colors.orange : colors.success }}>
                    Asymétrie {fmt(asym)} %
                    {prevAsym != null ? ` (avant ${fmt(prevAsym)} %)` : ''}
                  </Text>
                ) : null}
              </Row>
            )}
            {t.notes ? <Body muted>{t.notes}</Body> : null}
            {def2?.lowerIsBetter ? <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>Pour ce test, une valeur plus basse est meilleure.</Text> : null}
          </View>
        );
      })}
      <Body muted>Repères asymétrie : vert &lt; 10 %, orange 10–15 %, rouge &gt; 15 %.</Body>
    </Card>
  );
}
