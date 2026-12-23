// « Qu'est-ce que j'ai dans mon frigo ? » — on coche, l'app propose.
//
// Le classement et les recettes vivent dans `lib/recipes.ts`. Cet écran ne fait que
// cocher, filtrer et afficher. Deux partis pris d'affichage, tenus pour la cible 55-70 :
// les ingrédients manquants sont TOUJOURS dits, même quand il n'en manque qu'un, parce
// qu'une recette qu'on découvre incomplète devant les fourneaux est pire que pas de
// recette ; et on n'affiche jamais une recette dont rien n'est dans le frigo, elle
// n'aurait rien à voir avec la question posée.
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { BackLink, Body, Button, Card, Chip, Field, Label, Notice, Row, Screen, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { FOODS, foodById, macrosFor, type Food } from '../lib/foods';
import { IDEA_GOALS, IDEA_SLOTS, ideaGoalFromProfile, type IdeaGoal, type IdeaSlot } from '../lib/ideas';
import { Text, t } from '../lib/i18n';
import { ajuster, budgetRepas, macrosItems, proposer } from '../lib/recipes';
import { lireAliments } from '../lib/foodmatch';
import type { Targets } from '../lib/mealplan';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';

const RAYONS: { role: Food['role']; label: string }[] = [
  { role: 'protein', label: 'Viandes, poissons, œufs, légumineuses' },
  { role: 'dairy', label: 'Produits laitiers' },
  { role: 'veg', label: 'Légumes' },
  { role: 'carb', label: 'Féculents, pains, céréales' },
  { role: 'fruit', label: 'Fruits' },
  { role: 'fat', label: 'Matières grasses, graines, oléagineux' },
];

const MEMOIRE = 'hmt.frigo';
const lireMemoire = (): string[] => {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(MEMOIRE) ?? '[]') as string[];
  } catch {
    return [];
  }
};
const ecrireMemoire = (ids: string[]) => {
  try {
    globalThis.localStorage?.setItem(MEMOIRE, JSON.stringify(ids));
  } catch {
    /* pas de stockage, pas grave : la sélection vit le temps de la visite */
  }
};

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const pliage = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Quel repas vise-t-on quand l'utilisateur dit « peu importe » ?
 * Celui de l'heure qu'il est. Sans moment, pas de budget : la part d'un petit-déjeuner
 * et celle d'un dîner n'ont rien à voir, et caler une recette sur une moyenne ne
 * voudrait rien dire.
 */
function momentDeLHeure(): IdeaSlot {
  const d = new Date();
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 10.5) return 'breakfast';
  if (h < 11.75) return 'snack';
  if (h < 14.5) return 'lunch';
  if (h < 17.5) return 'snack_pm';
  return 'dinner';
}

export default function Frigo() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [coches, setCoches] = useState<Set<string>>(() => new Set(lireMemoire()));
  const [goal, setGoal] = useState<IdeaGoal>('loss');
  const [slot, setSlot] = useState<IdeaSlot | null>(null);
  const [cherche, setCherche] = useState('');
  const [dictee, setDictee] = useState('');
  const [inconnus, setInconnus] = useState<string[]>([]);
  const [cibles, setCibles] = useState<Targets | null>(null);
  const [mange, setMange] = useState<Targets>({ kcal: 0, p: 0, c: 0, f: 0 });
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { data: p } = await supabase.from('profiles').select('goal_type').eq('id', session.user.id).single();
      const { data: a } = await supabase.from('anamneses').select('data').eq('client_id', session.user.id).maybeSingle();
      const birth = String((a?.data as Record<string, unknown>)?.birth_date ?? '');
      const year = Number(birth.match(/(\d{4})/)?.[1]);
      setGoal(ideaGoalFromProfile(p?.goal_type, year ? new Date().getFullYear() - year : null));

      // Les cibles du coach et ce qui a déjà été mangé aujourd'hui : sans ces deux-là,
      // « en fonction de mes macros » ne veut rien dire.
      const { data: c } = await supabase
        .from('profiles')
        .select('daily_kcal_target, protein_target_g, carbs_target_g, fat_target_g')
        .eq('id', session.user.id)
        .single();
      setCibles(
        c?.daily_kcal_target
          ? { kcal: c.daily_kcal_target, p: c.protein_target_g ?? 0, c: c.carbs_target_g ?? 0, f: c.fat_target_g ?? 0 }
          : null,
      );
      const { data: j } = await supabase
        .from('food_entries')
        .select('kcal, protein_g, carbs_g, fat_g')
        .eq('client_id', session.user.id)
        .eq('eaten_on', today());
      setMange(
        (j ?? []).reduce(
          (a, e) => ({ kcal: a.kcal + (e.kcal ?? 0), p: a.p + (e.protein_g ?? 0), c: a.c + (e.carbs_g ?? 0), f: a.f + (e.fat_g ?? 0) }),
          { kcal: 0, p: 0, c: 0, f: 0 },
        ),
      );
    })();
  }, [session]);

  function basculer(id: string) {
    setCoches((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      ecrireMemoire([...n]);
      return n;
    });
  }

  function ajouterTexte() {
    const lu = lireAliments(dictee);
    if (!lu.ids.length && !lu.inconnus.length) return;
    setCoches((prev) => {
      const n = new Set(prev);
      for (const id of lu.ids) n.add(id);
      ecrireMemoire([...n]);
      return n;
    });
    setInconnus(lu.inconnus);
    setDictee('');
  }

  const momentCalcule = slot ?? momentDeLHeure();
  const budget = cibles ? budgetRepas(cibles, mange, momentCalcule) : null;
  const q = pliage(cherche.trim());
  const propositions = useMemo(
    () => proposer(coches, { goal, slot: slot ?? undefined, manqueMax: 2, limite: 12, budget }),
    [coches, goal, slot, budget?.kcal, budget?.p],
  );

  async function ajouterAuJournal(recId: string) {
    if (!session) return;
    const rec = propositions.find((p) => p.recipe.id === recId)?.recipe;
    if (!rec) return;
    // On enregistre ce qui est affiché, donc les quantités ajustées. Journaliser les
    // grammages d'origine ferait mentir le journal sur ce que la personne a vu et cuisiné.
    const rows = ajuster(rec, budget).items.map(([id, g]) => {
      const f = foodById(id);
      const m = macrosFor(f, g);
      return { client_id: session.user.id, eaten_on: today(), meal: rec.slot, name: f.name, grams: g, kcal: m.kcal, protein_g: m.p, carbs_g: m.c, fat_g: m.f };
    });
    const { error } = await supabase.from('food_entries').insert(rows);
    setMsg(
      error
        ? { kind: 'error', text: "L'ajout n'a pas fonctionné." }
        : { kind: 'ok', text: `« ${rec.title} » ajouté à ton journal d'aujourd'hui.` },
    );
  }

  return (
    <Screen>
      <BackLink label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/nutrition'))} />
      <Title accent="Ce que tu as déjà.">Dans mon frigo.</Title>
      <Body muted>
        Coche ce que tu as sous la main. On te propose les recettes les plus proches, et on te dit toujours ce
        qui manque.
      </Body>

      {/* La saisie libre d'abord : c'est la façon dont on énumère vraiment un frigo, à la
          voix ou au clavier. Les cases à cocher restent dessous pour compléter d'un œil.
          La dictée n'a pas de bouton dédié : sur téléphone, le micro du clavier remplit
          ce champ comme n'importe quel autre, et il est plus fiable que la reconnaissance
          vocale du navigateur. */}
      <Field
        label="Écris ou dicte ce que tu as"
        value={dictee}
        onChangeText={setDictee}
        placeholder="poulet, courgettes, riz, deux œufs…"
        onSubmitEditing={ajouterTexte}
        returnKeyType="done"
        multiline
      />
      <Row style={{ gap: 8 }}>
        <Button title="Ajouter à mon frigo" small onPress={ajouterTexte} />
      </Row>
      {inconnus.length ? (
        <Body style={{ color: colors.warning }}>
          {`${t('Pas reconnu :')} ${inconnus.join(', ')}. ${t('Cherche-le dans les listes ci-dessous.')}`}
        </Body>
      ) : null}

      <Field label="Chercher un aliment" value={cherche} onChangeText={setCherche} placeholder="poulet, courgette…" />

      {RAYONS.map((rayon) => {
        const liste = FOODS.filter((f) => f.role === rayon.role && (!q || pliage(f.name).includes(q)));
        if (!liste.length) return null;
        return (
          <View key={rayon.role} style={{ gap: 8 }}>
            <Label>{rayon.label}</Label>
            <Row style={{ gap: 6 }}>
              {liste.map((f) => (
                <Chip key={f.id} label={f.name} active={coches.has(f.id)} onPress={() => basculer(f.id)} />
              ))}
            </Row>
          </View>
        );
      })}

      <Row style={{ gap: 10 }}>
        <Body muted>
          {coches.size === 0
            ? 'Rien de coché pour le moment.'
            : `${coches.size} ${coches.size > 1 ? t('aliments cochés') : t('aliment coché')}.`}
        </Body>
        {coches.size ? (
          <Button
            title="Tout décocher"
            variant="ghost"
            small
            onPress={() => {
              setCoches(new Set());
              ecrireMemoire([]);
            }}
          />
        ) : null}
      </Row>

      <Label>Objectif</Label>
      <Row style={{ gap: 6 }}>
        {IDEA_GOALS.map((x) => (
          <Chip key={x.key} label={x.label} active={goal === x.key} onPress={() => setGoal(x.key)} />
        ))}
      </Row>

      <Label>Moment de la journée</Label>
      <Row style={{ gap: 6 }}>
        <Chip label="Peu importe" active={slot === null} onPress={() => setSlot(null)} />
        {IDEA_SLOTS.map((x) => (
          <Chip key={x.key} label={x.label} active={slot === x.key} onPress={() => setSlot(x.key)} />
        ))}
      </Row>

      {budget && budget.kcal > 0 ? (
        <Card>
          <Label>Ce qu'il te reste pour ce repas</Label>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent, fontSize: 18 }}>
            ≈ {Math.round(budget.kcal)} kcal · Protéines {Math.round(budget.p)} g
          </Text>
          <Body muted>
            {`${t('Calculé sur ta cible du jour, moins ce que tu as déjà mangé, pour le moment')} « ${IDEA_SLOTS.find((x) => x.key === momentCalcule)?.label ?? ''} »${slot === null ? t(' (déduit de l’heure)') : ''}. ${t('Les quantités des recettes sont ajustées à ce budget.')}`}
          </Body>
        </Card>
      ) : cibles === null ? (
        <Body muted>
          Ton coach n'a pas encore fixé tes cibles : les recettes gardent leurs quantités d'origine.
        </Body>
      ) : (
        <Body style={{ color: colors.warning }}>
          Tu as atteint ta cible du jour. Les quantités affichées restent celles de la recette.
        </Body>
      )}

      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {coches.size === 0 ? (
        <Card>
          <Body muted>Coche au moins un aliment pour voir des propositions.</Body>
        </Card>
      ) : propositions.length === 0 ? (
        <Card>
          <Body>Rien ne colle avec ce qui est coché, cet objectif et ce moment.</Body>
          <Body muted>
            Essaie « Peu importe » pour le moment de la journée, ou coche un féculent et un légume de plus.
          </Body>
        </Card>
      ) : (
        propositions.map((p) => {
          const ajuste = ajuster(p.recipe, budget);
          const m = macrosItems(ajuste.items);
          const modifie = budget != null && ajuste.items.some(([id, g], i) => g !== p.recipe.items[i][1]);
          return (
            <Card key={p.recipe.id}>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>{p.recipe.title}</Text>
              <Body muted>
                {`${p.recipe.minutes} ${t('min')} · ${p.possede.length}/${p.possede.length + p.manque.length} ${t('ingrédients dans ton frigo')}`}
              </Body>

              {p.manque.length ? (
                <Body style={{ color: colors.warning }}>
                  {`${t('Il te manque :')} ${p.manque.map((id) => foodById(id).name).join(', ')}.`}
                </Body>
              ) : (
                <Body style={{ color: colors.accent }}>Tu as tout ce qu'il faut.</Body>
              )}

              <View style={{ gap: 4 }}>
                {ajuste.items.map(([id, grams]) => {
                  const f = foodById(id);
                  const a = p.possede.includes(id);
                  const u = f.unit && grams >= f.unit.grams * 0.75 ? ` (≈ ${Math.round((grams / f.unit.grams) * 2) / 2} ${t(f.unit.label)})` : '';
                  return (
                    <Text key={id} style={{ fontFamily: fonts.body, color: a ? colors.text : colors.muted, fontSize: 16 }}>
                      {a ? '✓' : '•'} {f.name} — <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600' }}>{grams} g{u}</Text>
                    </Text>
                  );
                })}
              </View>

              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>
                ≈ {Math.round(m.kcal)} kcal · Protéines {Math.round(m.p)} g · Glucides {Math.round(m.c)} g · Lipides {Math.round(m.f)} g
              </Text>
              {modifie ? <Body muted>Quantités ajustées à ton budget du moment.</Body> : null}

              <View style={{ gap: 4 }}>
                {p.recipe.steps.map((etape, i) => (
                  <Text key={etape} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 26 }}>
                    {i + 1}. {etape}
                  </Text>
                ))}
              </View>

              {profile?.role !== 'coach' ? (
                <Button title="Ajouter à mon journal" small onPress={() => ajouterAuJournal(p.recipe.id)} />
              ) : null}
            </Card>
          );
        })
      )}

      <Body muted>
        Les quantités sont des repères pour une personne : ton coach peut les ajuster selon ton bilan Biody.
        Ce que tu ajoutes à ton journal, ce sont bien les quantités affichées ici.
      </Body>
    </Screen>
  );
}
