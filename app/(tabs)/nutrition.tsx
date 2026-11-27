import { withUnlock } from '../../components/Locked';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput, dl } from '../../lib/i18n';
import { Body, Button, Card, Chip, Label, Loading, Notice, ProgressBar, Row, Screen, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { FOODS, macrosFor, type Food } from '../../lib/foods';
import { buildDayPlan, dietFrom, MEALS, portionLabel, type Meal, type Targets } from '../../lib/mealplan';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

type Entry = { id: string; meal: Meal; name: string; grams: number | null; kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null };
type Candidate = { key: string; name: string; per100: { kcal: number; p: number; c: number; f: number }; defaultGrams: number; barcode?: string; source: 'hmt' | 'off' };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromFood = (f: Food): Candidate => ({ key: 'hmt-' + f.id, name: f.name, per100: { kcal: f.kcal, p: f.p, c: f.c, f: f.f }, defaultGrams: f.unit?.grams ?? 100, source: 'hmt' });

// Open Food Facts : base collaborative gratuite (produits vendus en Suisse inclus)
function fromOff(p: Record<string, any>): Candidate | null {
  const n = p.nutriments ?? {};
  const kcal = Number(n['energy-kcal_100g'] ?? (n['energy_100g'] ? n['energy_100g'] / 4.184 : NaN));
  if (!p.product_name || !Number.isFinite(kcal)) return null;
  return {
    key: 'off-' + (p.code ?? p.product_name),
    name: [p.product_name, (Array.isArray(p.brands) ? p.brands[0] : String(p.brands ?? '').split(',')[0]) || null].filter(Boolean).join(' · '),
    per100: { kcal: Math.round(kcal), p: Number(n.proteins_100g ?? 0), c: Number(n.carbohydrates_100g ?? 0), f: Number(n.fat_100g ?? 0) },
    defaultGrams: Number(String(p.serving_quantity ?? '').replace(',', '.')) || 100,
    barcode: p.code,
    source: 'off',
  };
}

function NutritionInner() {
  const { session } = useAuth();
  const router = useRouter();
  const uid = session?.user.id;
  const [day, setDay] = useState(new Date());
  const [targets, setTargets] = useState<Targets | null | undefined>(undefined);
  const [diet, setDiet] = useState(dietFrom(null));
  const [entries, setEntries] = useState<Entry[]>([]);
  const [adding, setAdding] = useState<Meal | null>(null);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!uid) return;
      (async () => {
        const { data: p } = await supabase
          .from('profiles')
          .select('daily_kcal_target, protein_target_g, carbs_target_g, fat_target_g')
          .eq('id', uid)
          .single();
        setTargets(
          p?.daily_kcal_target
            ? { kcal: p.daily_kcal_target, p: p.protein_target_g ?? 0, c: p.carbs_target_g ?? 0, f: p.fat_target_g ?? 0 }
            : null
        );
        const { data: a } = await supabase.from('anamneses').select('data').eq('client_id', uid).maybeSingle();
        setDiet(dietFrom(a?.data as Record<string, unknown>));
      })();
    }, [uid])
  );

  const loadEntries = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('food_entries').select('*').eq('client_id', uid).eq('eaten_on', iso(day)).order('created_at');
    setEntries((data as Entry[]) ?? []);
  }, [uid, day]);
  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const plan = useMemo(() => (targets ? buildDayPlan(targets, diet, day) : []), [targets, diet, day]);
  const eaten = entries.reduce(
    (s, e) => ({ kcal: s.kcal + (e.kcal ?? 0), p: s.p + (e.protein_g ?? 0), c: s.c + (e.carbs_g ?? 0), f: s.f + (e.fat_g ?? 0) }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  );

  async function insertRows(rows: Omit<Entry, 'id'>[]) {
    if (!uid) return;
    const { error } = await supabase.from('food_entries').insert(rows.map((r) => ({ ...r, client_id: uid, eaten_on: iso(day) })));
    if (error) setMsg({ kind: 'error', text: "L'ajout n'a pas fonctionné. Réessaie." });
    else setMsg(null);
    loadEntries();
  }

  async function logPlannedMeal(meal: Meal) {
    const pm = plan.find((m) => m.meal === meal);
    if (!pm) return;
    await insertRows(
      pm.items.map((it) => {
        const m = macrosFor(it.food, it.grams);
        return { meal, name: it.food.name, grams: it.grams, kcal: m.kcal, protein_g: m.p, carbs_g: m.c, fat_g: m.f };
      })
    );
    setMsg({ kind: 'ok', text: `${pm.label} ajouté à ton journal.` });
  }

  async function remove(id: string) {
    await supabase.from('food_entries').delete().eq('id', id);
    loadEntries();
  }

  const shift = (n: number) => setDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + n));
  const isToday = iso(day) === iso(new Date());

  if (targets === undefined) return <Screen><Loading /></Screen>;

  return (
    <Screen>
      <Title accent="Simple.">Nutrition.</Title>
      <Button title="💡 Idées repas" variant="ghost" small onPress={() => router.push('/idees')} />
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <NavBtn label="‹" a11y="Jour précédent" onPress={() => shift(-1)} />
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16 }}>
          {isToday ? "Aujourd'hui" : day.toLocaleDateString(dl(), { weekday: 'long', day: 'numeric', month: 'long' })}
        </Text>
        <NavBtn label="›" a11y="Jour suivant" onPress={() => shift(1)} />
      </Row>

      {!targets ? (
        <Card>
          <Label>Tes objectifs</Label>
          <Body>Ton coach définira tes calories et tes macros après ton bilan Biody. Tu peux déjà noter ce que tu manges ci-dessous.</Body>
        </Card>
      ) : (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Label>Objectif du jour</Label>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>Calculé depuis ton bilan Biody</Text>
          </Row>
          <Text>
            <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 34 }}>{Math.round(eaten.kcal).toLocaleString(dl())}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 15 }}>
              {' '}
              / {targets.kcal.toLocaleString(dl())} kcal · reste {Math.max(0, Math.round(targets.kcal - eaten.kcal)).toLocaleString(dl())}
            </Text>
          </Text>
          <ProgressBar pct={(eaten.kcal / targets.kcal) * 100} />
          {[
            ['Protéines', eaten.p, targets.p],
            ['Glucides', eaten.c, targets.c],
            ['Lipides', eaten.f, targets.f],
          ].map(([l, v, t]) => (
            <View key={l as string} style={{ gap: 6 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 14 }}>{l}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 14 }}>
                  <Text style={{ color: colors.text, fontFamily: fonts.bodyBold }}>{Math.round(v as number)}</Text> / {t} g
                </Text>
              </Row>
              <ProgressBar pct={((v as number) / Math.max(1, t as number)) * 100} color={colors.blue} />
            </View>
          ))}
        </Card>
      )}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {MEALS.map((m) => {
        const pm = plan.find((p) => p.meal === m.key);
        const mine = entries.filter((e) => e.meal === m.key);
        const kcal = mine.reduce((n, e) => n + (e.kcal ?? 0), 0);
        return (
          <Card key={m.key}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 20 }}>{m.label}</Text>
              <Text style={{ fontFamily: fonts.bodyBold, color: kcal ? colors.orange : colors.muted, fontSize: 14 }}>
                {Math.round(kcal)} {pm ? `/ ${pm.target.kcal}` : ''} kcal
              </Text>
            </Row>

            {pm && mine.length === 0 ? (
              <View style={{ gap: 6, padding: 12, borderRadius: 8, backgroundColor: colors.surface2 }}>
                <Text style={{ fontFamily: fonts.label, color: colors.blueText, fontSize: 12, letterSpacing: 1 }}>PROPOSITION DE TON PLAN</Text>
                {pm.items.map((it) => (
                  <Text key={it.food.id} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 14 }}>
                    • {it.food.name} — <Text style={{ fontFamily: fonts.bodyBold }}>{portionLabel(it)}</Text>
                  </Text>
                ))}
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12 }}>
                  ≈ {pm.totals.kcal} kcal · P {pm.totals.p} g · G {pm.totals.c} g · L {pm.totals.f} g
                </Text>
                <Button title="J'ai mangé ce repas" small onPress={() => logPlannedMeal(m.key)} />
              </View>
            ) : null}

            {mine.map((e) => (
              <Row key={e.id} style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 14 }}>{e.name}</Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12 }}>
                    {e.grams ? `${e.grams} g · ` : ''}
                    {Math.round(e.kcal ?? 0)} kcal · P {Math.round(e.protein_g ?? 0)} · G {Math.round(e.carbs_g ?? 0)} · L {Math.round(e.fat_g ?? 0)}
                  </Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel={`Supprimer ${e.name}`} onPress={() => remove(e.id)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: colors.muted, fontSize: 16 }}>✕</Text>
                </Pressable>
              </Row>
            ))}

            {adding === m.key ? (
              <AddFood
                onCancel={() => setAdding(null)}
                onAdd={async (c, grams) => {
                  const mm = macrosFor(c.per100, grams);
                  await insertRows([{ meal: m.key, name: c.name, grams, kcal: mm.kcal, protein_g: mm.p, carbs_g: mm.c, fat_g: mm.f }]);
                  setAdding(null);
                }}
              />
            ) : (
              <Button title="+ Ajouter un aliment" variant="ghost" small onPress={() => setAdding(m.key)} />
            )}
          </Card>
        );
      })}
      <Body muted>Les propositions sont calculées à partir de tes objectifs{diet.vegetarian ? ' et de ton régime' : ''}. Les quantités sont des repères, adapte-les avec ton coach.</Body>
    </Screen>
  );
}

function AddFood({ onAdd, onCancel }: { onAdd: (c: Candidate, grams: number) => Promise<void>; onCancel: () => void }) {
  const [q, setQ] = useState('');
  const [off, setOff] = useState<Candidate[]>([]);
  const [searching, setSearching] = useState(false);
  const [sel, setSel] = useState<Candidate | null>(null);
  const [grams, setGrams] = useState('100');
  const [busy, setBusy] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const local = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? FOODS.filter((f) => f.name.toLowerCase().includes(s)).slice(0, 5).map(fromFood) : [];
  }, [q]);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const s = q.trim();
    if (s.length < 3) return setOff([]);
    timer.current = setTimeout(async () => {
      setSearching(true);
      try {
        if (/^\d{8,14}$/.test(s)) {
          // Code-barres
          const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${s}.json?fields=code,product_name,brands,nutriments,serving_quantity`);
          const j = await r.json();
          const c = j.product ? fromOff(j.product) : null;
          setOff(c ? [c] : []);
        } else {
          const r = await fetch(
            `https://search.openfoodfacts.org/search?q=${encodeURIComponent(s)}&page_size=12&fields=code,product_name,brands,nutriments,serving_quantity`
          );
          const j = await r.json();
          setOff(((j.hits ?? []) as Record<string, any>[]).map(fromOff).filter(Boolean).slice(0, 8) as Candidate[]);
        }
      } catch {
        setOff([]);
      }
      setSearching(false);
    }, 450);
  }, [q]);

  if (sel) {
    const g = Number(grams.replace(',', '.')) || 0;
    const m = macrosFor(sel.per100, g);
    return (
      <View style={{ gap: 10, padding: 12, borderRadius: 8, backgroundColor: colors.surface2 }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 15 }}>{sel.name}</Text>
        <Row style={{ alignItems: 'center' }}>
          <TextInput
            accessibilityLabel="Quantité en grammes"
            value={grams}
            onChangeText={setGrams}
            keyboardType="decimal-pad"
            style={{ width: 110, height: 48, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 12, fontFamily: fonts.body, fontSize: 18 }}
          />
          <Text style={{ fontFamily: fonts.body, color: colors.muted }}>grammes</Text>
        </Row>
        <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 14 }}>
          {m.kcal} kcal · P {m.p} g · G {m.c} g · L {m.f} g
        </Text>
        <Row>
          <View style={{ flexGrow: 1 }}>
            <Button
              title="Ajouter"
              small
              loading={busy}
              disabled={g <= 0}
              onPress={async () => {
                setBusy(true);
                await onAdd(sel, g);
                setBusy(false);
              }}
            />
          </View>
          <Button title="Retour" variant="ghost" small onPress={() => setSel(null)} />
        </Row>
      </View>
    );
  }

  const results = [...local, ...off];
  return (
    <View style={{ gap: 8 }}>
      <TextInput
        accessibilityLabel="Rechercher un aliment ou taper un code-barres"
        value={q}
        onChangeText={setQ}
        autoFocus
        placeholder="Rechercher un aliment ou taper le code-barres"
        placeholderTextColor={colors.muted}
        style={{ height: 48, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 16 }}
      />
      {searching ? <Body muted>Recherche…</Body> : null}
      {results.map((c) => (
        <Pressable
          key={c.key}
          accessibilityRole="button"
          onPress={() => {
            setSel(c);
            setGrams(String(Math.round(c.defaultGrams)));
          }}
          style={({ pressed }) => ({ padding: 10, borderRadius: 8, backgroundColor: colors.surface2, opacity: pressed ? 0.75 : 1 })}
        >
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 14 }}>{c.name}</Text>
          <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12 }}>
            {c.per100.kcal} kcal / 100 g · {c.source === 'hmt' ? 'liste HMT' : 'Open Food Facts'}
          </Text>
        </Pressable>
      ))}
      {q.trim().length >= 3 && !searching && results.length === 0 ? <Body muted>Aucun aliment trouvé.</Body> : null}
      <Row>
        <Chip label="Annuler" onPress={onCancel} />
      </Row>
    </View>
  );
}

function NavBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: colors.text, fontSize: 20 }}>{label}</Text>
    </Pressable>
  );
}

export default withUnlock(NutritionInner, 'Nutrition.');
