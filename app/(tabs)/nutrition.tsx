import { withUnlock } from '../../components/Locked';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text, TextInput, dl } from '../../lib/i18n';
import { Body, Button, Card, Chip, Label, Notice, ProgressBar, Row, Screen, Skeleton, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { FOODS, macrosFor, type Food } from '../../lib/foods';
import { buildDayPlan, dietFrom, MEALS, portionLabel, type Meal, type Targets } from '../../lib/mealplan';
import { oublierPhotoRepas, signerPhotosRepas } from '../../lib/mealphotos';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

type Entry = {
  id: string; meal: Meal; name: string; grams: number | null;
  kcal: number | null; protein_g: number | null; carbs_g: number | null; fat_g: number | null;
  fibres_g: number | null; calcium_mg: number | null; vit_d_ug: number | null;
  /** Optionnel, et pas seulement par souplesse : `insertRows` sert aussi aux saisies
   *  ordinaires et aux repas du plan, qui n'ont pas de photo à poser. */
  photo_path?: string | null;
};
/** Micronutriments suivis : fibres, calcium, vitamine D. Les trois qui comptent après 55 ans. */
type Micro = { fib?: number; ca?: number; vd?: number };
type Candidate = {
  key: string; name: string;
  per100: { kcal: number; p: number; c: number; f: number } & Micro;
  defaultGrams: number; barcode?: string; source: 'hmt' | 'off' | 'osav';
};

/** Proportionne un micronutriment à la quantité pesée. Absent de la source = null, pas zéro. */
/**
 * La photo de plat est écrite, déployée, et INACTIVE tant que les deux pièces
 * serveur manquent : la fonction `analyse-plat` n'est pas déployée et le secret
 * `ANTHROPIC_API_KEY` n'est pas posé. Sans elles, appuyer sur le bouton ne donne
 * pas une estimation approximative, ça donne une erreur — et une fonctionnalité
 * qui échoue coûte plus cher en confiance qu'une fonctionnalité absente.
 *
 * Pour la rallumer, dans cet ordre :
 *   1. npx supabase functions deploy analyse-plat --project-ref mspohtleqhhgfscosobf
 *   2. poser ANTHROPIC_API_KEY dans les secrets de la fonction (jamais dans le dépôt)
 *   3. passer cette constante à `true`, rebâtir, redéployer
 *
 * L'écran `app/photo-plat.tsx` reste en place et reste atteignable par son URL :
 * il n'y a plus de chemin pour y arriver depuis l'app, ce qui suffit ici.
 */
const PHOTO_PLAT_ACTIVE = false;

const micro = (v: number | undefined, grams: number) => (v == null ? null : +((v * grams) / 100).toFixed(1));

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromFood = (f: Food): Candidate => ({ key: 'hmt-' + f.id, name: f.name, per100: { kcal: f.kcal, p: f.p, c: f.c, f: f.f }, defaultGrams: f.unit?.grams ?? 100, source: 'hmt' });

/** Base suisse des valeurs nutritives (OSAV). Données officielles : elles passent avant tout le reste. */
type ChRow = {
  id: string; nom: string; kcal: number | null; proteines_g: number | null; glucides_g: number | null;
  lipides_g: number | null; fibres_g: number | null; calcium_mg: number | null; vit_d_ug: number | null;
};
const fromCh = (r: ChRow): Candidate => ({
  key: 'osav-' + r.id,
  name: r.nom,
  per100: {
    kcal: Math.round(r.kcal ?? 0), p: r.proteines_g ?? 0, c: r.glucides_g ?? 0, f: r.lipides_g ?? 0,
    fib: r.fibres_g ?? undefined, ca: r.calcium_mg ?? undefined, vd: r.vit_d_ug ?? undefined,
  },
  defaultGrams: 100,
  source: 'osav',
});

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
  /** `chemin → URL signée`. Le bucket est privé : sans signature, pas d'image. */
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());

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
    const lignes = (data as Entry[]) ?? [];
    setEntries(lignes);
    // Une seule requête pour toutes les photos du jour, et rien du tout s'il n'y en
    // a pas : la signature coûte un aller-retour, le journal d'une journée ordinaire
    // n'en contient aucune.
    const chemins = lignes.map((e) => e.photo_path).filter(Boolean) as string[];
    setPhotos(chemins.length ? await signerPhotosRepas(chemins) : new Map());
  }, [uid, day]);
  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const plan = useMemo(() => (targets ? buildDayPlan(targets, diet, day) : []), [targets, diet, day]);
  const eaten = entries.reduce(
    (s, e) => ({
      kcal: s.kcal + (e.kcal ?? 0), p: s.p + (e.protein_g ?? 0), c: s.c + (e.carbs_g ?? 0), f: s.f + (e.fat_g ?? 0),
      fib: s.fib + (e.fibres_g ?? 0), ca: s.ca + (e.calcium_mg ?? 0), vd: s.vd + (e.vit_d_ug ?? 0),
    }),
    { kcal: 0, p: 0, c: 0, f: 0, fib: 0, ca: 0, vd: 0 }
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
        return { meal, name: it.food.name, grams: it.grams, kcal: m.kcal, protein_g: m.p, carbs_g: m.c, fat_g: m.f, fibres_g: null, calcium_mg: null, vit_d_ug: null };
      })
    );
    setMsg({ kind: 'ok', text: `${pm.label} ajouté à ton journal.` });
  }

  async function remove(id: string) {
    // Le fichier part avec la ligne. Sans ça, « supprime ce repas » laisse la photo
    // dans le bucket, invisible de tous et pourtant bien là — exactement ce qu'un
    // bucket privé est censé empêcher de traîner.
    const chemin = entries.find((e) => e.id === id)?.photo_path ?? null;
    await supabase.from('food_entries').delete().eq('id', id);
    if (chemin) {
      await supabase.storage.from('meal-photos').remove([chemin]);
      oublierPhotoRepas(chemin);
    }
    loadEntries();
  }

  const shift = (n: number) => setDay(new Date(day.getFullYear(), day.getMonth(), day.getDate() + n));
  const isToday = iso(day) === iso(new Date());

  if (targets === undefined) return <Screen><Card><Skeleton lines={6} /></Card></Screen>;

  return (
    <Screen>
      <Title accent="Simple.">Nutrition.</Title>
      {/* Deux portes vers les recettes, et l'ordre compte : « j'ai ça dans mon frigo »
          est la question qu'on se pose vraiment, alors que la bibliothèque d'idées
          suppose de savoir déjà quoi chercher. */}
      <Row style={{ gap: 8 }}>
        <Button title="Dans mon frigo" icon="idee" small onPress={() => router.push('/frigo')} />
        <Button title="Idées repas" icon="idee" variant="ghost" small onPress={() => router.push('/idees')} />
      </Row>
      {/* La photo est une porte d'entrée sur le JOURNAL, pas sur les recettes : elle
          répond à « j'ai mangé ça, combien ça fait », là où les deux boutons du dessus
          répondent à « qu'est-ce que je mange ». Elle a donc sa propre ligne, et son
          propre verbe. */}
      {PHOTO_PLAT_ACTIVE ? (
        <Row style={{ gap: 8 }}>
          <Button title="Photographier mon plat" icon="photo" small onPress={() => router.push('/photo-plat')} />
        </Row>
      ) : null}
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <NavBtn label="‹" a11y="Jour précédent" onPress={() => shift(-1)} />
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>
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
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>Calculé depuis ton bilan Biody</Text>
          </Row>
          <Text>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 34 }}>{Math.round(eaten.kcal).toLocaleString(dl())}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 17 }}>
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
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{l}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  <Text style={{ color: colors.text, fontFamily: fonts.bodyBold, fontWeight: '600' }}>{Math.round(v as number)}</Text> / {t} g
                </Text>
              </Row>
              <ProgressBar pct={((v as number) / Math.max(1, t as number)) * 100} color={colors.muted} />
            </View>
          ))}
        </Card>
      )}
      {eaten.fib || eaten.ca || eaten.vd ? (
        <Card>
          <Label>Ce qu'on surveille aussi</Label>
          <Row style={{ justifyContent: 'space-between' }}>
            {[
              { l: 'Fibres', v: eaten.fib, u: 'g', cible: 30 },
              { l: 'Calcium', v: eaten.ca, u: 'mg', cible: 1000 },
              { l: 'Vitamine D', v: eaten.vd, u: 'µg', cible: 20 },
            ].map((x) => (
              <View key={x.l} style={{ gap: 4, flexGrow: 1, flexBasis: 90 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 22 }}>
                  {Math.round(x.v)}
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{` ${x.u}`}</Text>
                </Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{`${x.l} · repère ${x.cible} ${x.u}`}</Text>
              </View>
            ))}
          </Row>
          <Body muted>
            Comptés seulement sur les aliments issus de la base suisse. Les repères sont des ordres de grandeur pour un adulte,
            pas une prescription.
          </Body>
        </Card>
      ) : null}

      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {MEALS.map((m) => {
        const pm = plan.find((p) => p.meal === m.key);
        const mine = entries.filter((e) => e.meal === m.key);
        const kcal = mine.reduce((n, e) => n + (e.kcal ?? 0), 0);
        return (
          <Card key={m.key}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>{m.label}</Text>
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: kcal ? colors.accent : colors.muted, fontSize: 16 }}>
                {Math.round(kcal)} {pm ? `/ ${pm.target.kcal}` : ''} kcal
              </Text>
            </Row>

            {pm && mine.length === 0 ? (
              <View style={{ gap: 6, padding: 12, borderRadius: 8, backgroundColor: colors.surface2 }}>
                <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, fontSize: 16, letterSpacing: 1 }}>PROPOSITION DE TON PLAN</Text>
                {pm.items.map((it) => (
                  <Text key={it.food.id} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
                    • {it.food.name} — <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600' }}>{portionLabel(it)}</Text>
                  </Text>
                ))}
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  {/* Espaces fines insécables : « L 7 g » se coupait entre le 7 et le g. */}
                  {'≈ ' + pm.totals.kcal + ' kcal · P ' + pm.totals.p + ' g · G ' + pm.totals.c + ' g · L ' + pm.totals.f + ' g'}
                </Text>
                {/* En « orange », ce bouton apparaissait cinq fois sur un même écran, un par
                    repas : l'aplat réservé à l'action principale devenait la couleur de
                    fond de la page. Ce sont des actions égales et répétées, donc
                    secondaires. L'objectif du jour reste le seul point fort de l'écran. */}
                <Button title="J'ai mangé ce repas" variant="secondary" small icon="valide" onPress={() => logPlannedMeal(m.key)} />
              </View>
            ) : null}

            {mine.map((e) => (
              <Row key={e.id} style={{ flexWrap: 'nowrap', justifyContent: 'space-between' }}>
                {/* La vignette n'est pas décorative : c'est elle qui dit que ce
                    chiffre-là vient d'une photo, donc d'une estimation, et pas de la
                    base OSAV. Sans elle, « 640 kcal » devinés et « 640 kcal » pesés se
                    ressemblent trait pour trait dans le journal. */}
                {e.photo_path && photos.get(e.photo_path) ? (
                  <Image
                    source={{ uri: photos.get(e.photo_path)! }}
                    accessibilityLabel={`Photo de ${e.name}`}
                    style={{ width: 48, height: 48, borderRadius: 8, marginRight: 12, backgroundColor: colors.surfaceRaised }}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{e.name}</Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                    {e.grams ? `${e.grams} g · ` : ''}
                    {Math.round(e.kcal ?? 0) + ' kcal · P ' + Math.round(e.protein_g ?? 0) + ' · G ' + Math.round(e.carbs_g ?? 0) + ' · L ' + Math.round(e.fat_g ?? 0)}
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
                  await insertRows([
                    {
                      meal: m.key, name: c.name, grams,
                      kcal: mm.kcal, protein_g: mm.p, carbs_g: mm.c, fat_g: mm.f,
                      fibres_g: micro(c.per100.fib, grams),
                      calcium_mg: micro(c.per100.ca, grams),
                      vit_d_ug: micro(c.per100.vd, grams),
                    },
                  ]);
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
  const [osav, setOsav] = useState<Candidate[]>([]);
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

  // Base suisse OSAV : interrogée côté serveur, l'app ne télécharge que ce qu'elle affiche.
  useEffect(() => {
    const s = q.trim();
    if (s.length < 3) return setOsav([]);
    let annule = false;
    const id = setTimeout(async () => {
      const { data } = await supabase
        .from('foods_ch')
        .select('id, nom, kcal, proteines_g, glucides_g, lipides_g, fibres_g, calcium_mg, vit_d_ug')
        .ilike('nom', `%${s}%`)
        .order('nom')
        .limit(8);
      if (!annule) setOsav(((data ?? []) as ChRow[]).map(fromCh));
    }, 250);
    return () => {
      annule = true;
      clearTimeout(id);
    };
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
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{sel.name}</Text>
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
        <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
          {m.kcal + ' kcal · P ' + m.p + ' g · G ' + m.c + ' g · L ' + m.f + ' g'}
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

  // Ordre délibéré : la liste HMT d'abord (portions calées à la main), puis la base
  // officielle suisse, puis Open Food Facts dont les valeurs sont saisies par le public.
  const results = [...local, ...osav, ...off];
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
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{c.name}</Text>
          <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
            {c.per100.kcal} kcal / 100 g ·{' '}
            {c.source === 'hmt' ? 'liste HMT' : c.source === 'osav' ? 'base suisse OSAV' : 'Open Food Facts'}
            {c.per100.fib != null ? ` · ${c.per100.fib} g de fibres` : ''}
          </Text>
        </Pressable>
      ))}
      {q.trim().length >= 3 && !searching && results.length === 0 ? <Body muted>Aucun aliment trouvé.</Body> : null}
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, lineHeight: 24 }}>
        Valeurs nutritives : Base de données suisse des valeurs nutritives, OSAV. Produits de marque : Open Food Facts.
      </Text>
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
