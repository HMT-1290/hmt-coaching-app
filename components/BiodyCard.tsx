import { rebalance } from '../lib/macros';
import { MacroSplit } from './MacroSplit';
import * as DocumentPicker from 'expo-document-picker';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text, dl, t as tr } from '../lib/i18n';
import { computeTargets, type BiodyValues, type Goal } from '../lib/biody';
import { supabase } from '../lib/supabase';
import { colors, fonts, touch } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Notice, Row } from './ui';

type Metric = {
  id: string;
  measured_on: string;
  weight_kg: number | null;
  fat_pct: number | null;
  muscle_kg: number | null;
  source: string | null;
  document_id: string | null;
};

const fmt = (n: number | null | undefined, unit = '', d = 1) =>
  n == null ? '—' : `${n.toLocaleString(dl(), { maximumFractionDigits: d })}${unit ? ' ' + unit : ''}`;

export default function BiodyCard({ clientId, goal: initialGoal, onSaved }: { clientId: string; goal: Goal; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' | 'info' } | null>(null);
  const [path, setPath] = useState<string | null>(null);
  const [values, setValues] = useState<BiodyValues | null>(null);
  const [goal, setGoal] = useState<Goal>(initialGoal);
  const [t, setT] = useState({ kcal: '', protein: '', carbs: '', fat: '' });
  const [history, setHistory] = useState<Metric[]>([]);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    const { data } = await supabase
      .from('body_metrics')
      .select('id, measured_on, weight_kg, fat_pct, muscle_kg, source, document_id')
      .eq('client_id', clientId)
      .order('measured_on', { ascending: false });
    setHistory((data as Metric[]) ?? []);
  }, [clientId]);
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  // Recalcul automatique quand les valeurs ou l'objectif changent
  const targets = values ? computeTargets(values, goal) : null;
  useEffect(() => {
    if (targets)
      setT({ kcal: String(targets.kcal), protein: String(targets.protein_g), carbs: String(targets.carbs_g), fat: String(targets.fat_g) });
  }, [values, goal]);

  async function pick() {
    setMsg(null);
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setBusy(true);
    setMsg({ kind: 'info', text: 'Lecture du bilan en cours…' });
    try {
      const body =
        Platform.OS === 'web' && asset.file ? asset.file : await (await fetch(asset.uri)).arrayBuffer();
      const p = `${clientId}/biody-${Date.now()}.pdf`;
      const up = await supabase.storage.from('documents').upload(p, body, { contentType: 'application/pdf' });
      if (up.error) throw new Error('upload');
      const { data, error } = await supabase.functions.invoke('parse-biody', { body: { path: p } });
      if (error || !data?.values) throw new Error('parse');
      setPath(p);
      setValues(data.values as BiodyValues);
      setMsg(
        data.ok
          ? { kind: 'ok', text: 'Bilan lu. Vérifie les valeurs et les objectifs, puis valide.' }
          : { kind: 'error', text: "Certaines valeurs n'ont pas pu être lues. Vérifie qu'il s'agit bien d'un PDF Biody Manager." }
      );
    } catch (e) {
      setMsg({ kind: 'error', text: 'Le bilan n’a pas pu être lu. Réessaie avec le PDF exporté depuis Biody Manager.' });
    }
    setBusy(false);
  }

  /** Enregistre un bilan (document + mesures). Si un bilan existe déjà à cette date, il est remplacé. */
  async function saveMetrics(v: BiodyValues, storagePath: string, healthy: number | null) {
    const date = v.measured_on ?? new Date().toISOString().slice(0, 10);
    const { data: doc } = await supabase
      .from('documents')
      .insert({ client_id: clientId, title: `Bilan Biody du ${new Date(date + 'T00:00:00').toLocaleDateString('fr-CH')}`, kind: 'biody', storage_path: storagePath })
      .select('id')
      .single();
    const row = {
      client_id: clientId,
      measured_on: date,
      source: 'biody',
      document_id: doc?.id ?? null,
      weight_kg: v.weight_kg,
      fat_pct: v.fat_pct,
      fat_kg: v.fat_kg,
      fat_ref_pct: v.fat_ref_pct,
      muscle_kg: v.muscle_kg,
      muscle_ref_kg: v.muscle_ref_kg,
      fat_free_kg: v.fat_free_kg,
      water_l: v.water_l,
      bmi: v.bmi,
      bmr_kcal: v.bmr_kcal,
      tdee_kcal: v.tdee_kcal,
      healthy_weight_kg: healthy,
    };
    const { data: existing } = await supabase.from('body_metrics').select('id').eq('client_id', clientId).eq('measured_on', date).eq('source', 'biody').limit(1);
    if (existing?.length) await supabase.from('body_metrics').update(row).eq('id', existing[0].id);
    else await supabase.from('body_metrics').insert(row);
    return date;
  }

  /** Import de plusieurs anciens bilans d'un coup : les mesures s'ajoutent à la progression, sans changer les objectifs. */
  async function importMany() {
    setMsg(null);
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: true });
    if (res.canceled || !res.assets?.length) return;
    setBusy(true);
    let ok = 0;
    let failed = 0;
    for (const [i, asset] of res.assets.entries()) {
      setMsg({ kind: 'info', text: `${tr('Lecture des bilans…')} ${i + 1}/${res.assets.length}` });
      try {
        const body = Platform.OS === 'web' && asset.file ? asset.file : await (await fetch(asset.uri)).arrayBuffer();
        const p = `${clientId}/biody-${Date.now()}-${i}.pdf`;
        const up = await supabase.storage.from('documents').upload(p, body, { contentType: 'application/pdf' });
        if (up.error) throw new Error('upload');
        const { data, error } = await supabase.functions.invoke('parse-biody', { body: { path: p } });
        if (error || !data?.values?.measured_on || !data.values.weight_kg) throw new Error('parse');
        const v = data.values as BiodyValues;
        await saveMetrics(v, p, computeTargets(v, 'maintain')?.healthy_weight_kg ?? null);
        ok++;
      } catch {
        failed++;
      }
    }
    // Poids de départ = premier bilan si non renseigné
    const { data: prof } = await supabase.from('profiles').select('start_weight_kg').eq('id', clientId).single();
    if (prof && prof.start_weight_kg == null) {
      const { data: firstM } = await supabase.from('body_metrics').select('weight_kg').eq('client_id', clientId).not('weight_kg', 'is', null).order('measured_on').limit(1);
      if (firstM?.[0]?.weight_kg) await supabase.from('profiles').update({ start_weight_kg: firstM[0].weight_kg }).eq('id', clientId);
    }
    setBusy(false);
    setMsg(
      failed
        ? { kind: 'error', text: `${ok} ${tr('bilan(s) ajouté(s),')} ${failed} ${tr('non lisible(s). Vérifie que ce sont des PDF Biody Manager.')}` }
        : { kind: 'ok', text: `${ok} ${tr('bilan(s) ajouté(s) à la progression.')}` }
    );
    loadHistory();
    onSaved();
  }

  async function removeMetric(h: Metric) {
    setBusy(true);
    await supabase.from('body_metrics').delete().eq('id', h.id);
    if (h.document_id) {
      const { data: doc } = await supabase.from('documents').select('storage_path').eq('id', h.document_id).maybeSingle();
      await supabase.from('documents').delete().eq('id', h.document_id);
      if (doc?.storage_path) await supabase.storage.from('documents').remove([doc.storage_path]);
    }
    setBusy(false);
    setConfirmId(null);
    loadHistory();
    onSaved();
  }

  async function validate() {
    if (!values || !path) return;
    setBusy(true);
    await saveMetrics(values, path, targets?.healthy_weight_kg ?? null);
    const { data: prof } = await supabase.from('profiles').select('start_weight_kg').eq('id', clientId).single();
    await supabase
      .from('profiles')
      .update({
        goal_type: goal,
        daily_kcal_target: Number(t.kcal) || null,
        protein_target_g: Number(t.protein) || null,
        carbs_target_g: Number(t.carbs) || null,
        fat_target_g: Number(t.fat) || null,
        target_weight_kg: targets?.healthy_weight_kg ?? undefined,
        start_weight_kg: prof?.start_weight_kg ?? values.weight_kg,
      })
      .eq('id', clientId);
    setBusy(false);
    setValues(null);
    setPath(null);
    setMsg({ kind: 'ok', text: 'Bilan enregistré et objectifs mis à jour. Le client les voit dans son app.' });
    loadHistory();
    onSaved();
  }

  const row = (label: string, v: string, ref?: string) => (
    <Row key={label} style={{ justifyContent: 'space-between', flexWrap: 'nowrap', paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.line }}>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, flex: 1 }}>{label}</Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{v}</Text>
      {ref ? <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, width: 110, textAlign: 'right' }}>{ref}</Text> : null}
    </Row>
  );

  return (
    <Card>
      <Label>Bilan Biody Manager</Label>
      {!values ? (
        <>
          <Body muted>Dépose le PDF exporté depuis Biody Manager : l'app lit les valeurs et calcule les objectifs nutritionnels.</Body>
          <Button title="Déposer un bilan Biody (PDF)" variant="secondary" onPress={pick} loading={busy} />
          <Button title="Importer d'anciens bilans (plusieurs PDF)" variant="ghost" small onPress={importMany} disabled={busy} />
          <Body muted>Chaque nouveau bilan s'ajoute à la progression (poids, masse grasse, muscle, eau…) visible par le client dans l'onglet Progrès.</Body>
        </>
      ) : (
        <View style={{ gap: 12 }}>
          <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>
            BILAN DU {values.measured_on ? new Date(values.measured_on + 'T00:00:00').toLocaleDateString(dl()) : '—'}
          </Text>
          <View>
            <Row style={{ justifyContent: 'flex-end' }}>
              <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, fontSize: 16, width: 110, textAlign: 'right' }}>RÉFÉRENCE SAINE</Text>
            </Row>
            {row('Poids', fmt(values.weight_kg, 'kg'), targets?.healthy_weight_kg ? fmt(targets.healthy_weight_kg, 'kg') : undefined)}
            {row('Masse grasse', `${fmt(values.fat_pct, '%')} · ${fmt(values.fat_kg, 'kg')}`, fmt(values.fat_ref_pct, '%'))}
            {row('Masse musculaire squelettique', fmt(values.muscle_kg, 'kg'), fmt(values.muscle_ref_kg, 'kg'))}
            {row('Masse maigre', fmt(values.fat_free_kg, 'kg'))}
            {row('Eau totale', fmt(values.water_l, 'L'))}
            {row('Métabolisme de base (Biody)', fmt(values.bmr_kcal, 'kcal', 0))}
            {targets?.energy.bmr_lean_kcal != null
              ? row('Métabolisme de base (masse maigre)', fmt(targets.energy.bmr_lean_kcal, 'kcal', 0))
              : null}
            {row(`Dépense énergétique${values.activity ? ` (activité ${values.activity.toLowerCase()})` : ''}`, fmt(values.tdee_kcal, 'kcal', 0))}
          </View>

          <Label>Objectif</Label>
          <Row>
            <Chip label="Perte de poids" active={goal === 'loss'} onPress={() => setGoal('loss')} />
            <Chip label="Maintien" active={goal === 'maintain'} onPress={() => setGoal('maintain')} />
            <Chip label="Prise de masse" active={goal === 'gain'} onPress={() => setGoal('gain')} />
          </Row>
          {targets?.notes.map((n) => (
            <Notice key={n} text={n} kind="info" />
          ))}

          <Label>Objectifs calculés (modifiables)</Label>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Calories / jour" value={t.kcal} onChangeText={(v) => setT(rebalance('kcal', v, t))} keyboardType="number-pad" />
            <Field label="Protéines (g)" value={t.protein} onChangeText={(v) => setT(rebalance('protein', v, t))} keyboardType="number-pad" />
            <Field label="Glucides (g)" value={t.carbs} onChangeText={(v) => setT(rebalance('carbs', v, t))} keyboardType="number-pad" />
            <Field label="Lipides (g)" value={t.fat} onChangeText={(v) => setT(rebalance('fat', v, t))} keyboardType="number-pad" />
          </Row>
          <MacroSplit m={t} />
          <Body muted>
            Calcul : dépense énergétique Biody {goal === 'loss' ? '−20 %' : goal === 'gain' ? '+10 %' : ''} · protéines 2 g/kg de masse maigre · lipides 0,8 g/kg (min. 25 % des calories) · glucides = le reste.
          </Body>
          <Row>
            <View style={{ flexGrow: 1 }}>
              <Button title="Valider le bilan et les objectifs" onPress={validate} loading={busy} />
            </View>
            <Button title="Annuler" variant="ghost" onPress={() => { setValues(null); setMsg(null); }} />
          </Row>
        </View>
      )}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {history.length > 0 ? (
        <View style={{ gap: 4 }}>
          <Label>{`${tr('Historique')} (${history.length})`}</Label>
          {history.map((h) => (
            <View key={h.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: 6, gap: 6 }}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, width: 96 }}>
                  {new Date(h.measured_on + 'T00:00:00').toLocaleDateString(dl())}
                </Text>
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16, flex: 1 }}>
                  {fmt(h.weight_kg, 'kg')} · MG {fmt(h.fat_pct, '%')} · Muscle {fmt(h.muscle_kg, 'kg')}
                </Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Supprimer ce bilan" onPress={() => setConfirmId(confirmId === h.id ? null : h.id)} style={{ minWidth: touch.min, minHeight: touch.min, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: colors.muted, fontSize: 16 }}>✕</Text>
                </Pressable>
              </Row>
              {confirmId === h.id ? (
                <Row>
                  <Text style={{ fontFamily: fonts.body, color: colors.danger, fontSize: 16, flex: 1 }}>Supprimer ce bilan et son PDF ?</Text>
                  <Button title="Supprimer" variant="ghost" small loading={busy} onPress={() => removeMetric(h)} />
                </Row>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
