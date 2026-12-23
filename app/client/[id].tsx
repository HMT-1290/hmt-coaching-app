import { MeasureSettings } from '../../components/MeasureSettings';
import type { Frequency } from '../../lib/measures';
import { CoachingModesCard } from '../../components/CoachingModesCard';
import { ClientPassesCard } from '../../components/ClientPassesCard';
import { BiodyProgress } from '../../components/BiodyProgress';
import { DailyTracker } from '../../components/DailyTracker';
import { DeleteClientCard } from '../../components/DeleteClientCard';
import { useAuth } from '../../lib/auth';
import { CallButtons } from '../../components/WhatsAppButton';
import { VideoClassCard } from '../../components/VideoClassCard';
import { MacroSplit } from '../../components/MacroSplit';
import { rebalance, type MacroField } from '../../lib/macros';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, dl, t } from '../../lib/i18n';
import BiodyCard from '../../components/BiodyCard';
import KinventCard from '../../components/KinventCard';
import NutritionSummary from '../../components/NutritionSummary';
import { AvatarPicker } from '../../components/AvatarPicker';
import { Avatar, BackLink, Body, Button, Card, Chip, DateField, Field, Label, Notice, Row, Screen, Section, SectionHead, Skeleton, Title } from '../../components/ui';
import { currentWeek, DAYS, phaseFor, todayISO, type Program, type Workout } from '../../lib/data';
import { signerAvatar } from '../../lib/avatars';
import { supabase } from '../../lib/supabase';
import { colors, fonts, touch } from '../../lib/theme';

type ClientProfile = {
  id: string;
  full_name: string | null;
  email: string | null;
  start_weight_kg: number | null;
  target_weight_kg: number | null;
  daily_kcal_target: number | null;
  protein_target_g: number | null;
  carbs_target_g: number | null;
  fat_target_g: number | null;
  goal_type: 'loss' | 'maintain' | 'gain' | null;
  phone: string | null;
};
type WorkoutWithCount = Workout & { workout_exercises: { count: number }[] };
type Log = { id: string; performed_on: string; completed: boolean; rpe: number | null; notes: string | null; workouts: { title: string } | null };

const num = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

export default function ClientDetail() {
  const { session } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [client, setClient] = useState<ClientProfile | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [biodyKey, setBiodyKey] = useState(0);
  const [program, setProgram] = useState<Program | null | undefined>(undefined);
  const [workouts, setWorkouts] = useState<WorkoutWithCount[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [week, setWeek] = useState(1);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  // Formulaires
  const [targets, setTargets] = useState<Record<string, string>>({});
  function setMacro(field: MacroField, v: string) {
    const cur = { kcal: targets.daily_kcal_target ?? '', protein: targets.protein_target_g ?? '', carbs: targets.carbs_target_g ?? '', fat: targets.fat_target_g ?? '' };
    const r = rebalance(field, v, cur);
    setTargets({ ...targets, daily_kcal_target: r.kcal, protein_target_g: r.protein, carbs_target_g: r.carbs, fat_target_g: r.fat });
  }
  const [phone, setPhone] = useState('');
  const [pTitle, setPTitle] = useState('HMT Transform 12');
  const [pStart, setPStart] = useState(todayISO());
  const [pWeeks, setPWeeks] = useState('12');
  const [wDay, setWDay] = useState(1);
  const [wTitle, setWTitle] = useState('');
  const [wDuration, setWDuration] = useState('45');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data: c } = await supabase.from('profiles').select('*').eq('id', id).single();
    setClient(c as ClientProfile);
    setPhoto(await signerAvatar((c as { avatar_path?: string | null } | null)?.avatar_path));
    if (c) {
      setPhone(c.phone ?? '');
      setTargets({
        start_weight_kg: c.start_weight_kg?.toString() ?? '',
        target_weight_kg: c.target_weight_kg?.toString() ?? '',
        daily_kcal_target: c.daily_kcal_target?.toString() ?? '',
        protein_target_g: c.protein_target_g?.toString() ?? '',
        carbs_target_g: c.carbs_target_g?.toString() ?? '',
        fat_target_g: c.fat_target_g?.toString() ?? '',
      });
    }
    const { data: p } = await supabase
      .from('programs')
      .select('*')
      .eq('client_id', id)
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setProgram((p as Program) ?? null);
    if (p) {
      const { data: w } = await supabase
        .from('workouts')
        .select('*, workout_exercises(count)')
        .eq('program_id', p.id)
        .order('week')
        .order('day')
        .order('position');
      setWorkouts((w as WorkoutWithCount[]) ?? []);
    }
    const { data: l } = await supabase
      .from('workout_logs')
      .select('id, performed_on, completed, rpe, notes, workouts(title)')
      .eq('client_id', id)
      .order('performed_on', { ascending: false })
      .limit(8);
    setLogs((l as unknown as Log[]) ?? []);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load().then(() => {});
    }, [load])
  );

  // Positionner la semaine affichée sur la semaine en cours au premier chargement
  const [weekInit, setWeekInit] = useState(false);
  useEffect(() => {
    if (program && !weekInit) {
      setWeek(currentWeek(program));
      setWeekInit(true);
    }
  }, [program, weekInit]);

  async function saveTargets() {
    const patch = Object.fromEntries(Object.entries(targets).map(([k, v]) => [k, num(v)]));
    const { error } = await supabase.from('profiles').update({ ...patch, phone: phone.trim() || null }).eq('id', id);
    setMsg(error ? { kind: 'error', text: 'Enregistrement impossible.' } : { kind: 'ok', text: 'Objectifs enregistrés.' });
  }

  async function createProgram() {
    setBusy(true);
    const { error } = await supabase
      .from('programs')
      .insert({ client_id: id, title: pTitle.trim() || 'HMT Transform 12', start_date: pStart, weeks: Number(pWeeks) || 12 });
    setBusy(false);
    if (error) setMsg({ kind: 'error', text: 'Création du programme impossible. Vérifie la date (AAAA-MM-JJ).' });
    else load();
  }

  async function addWorkout() {
    if (!program || !wTitle.trim()) return;
    setBusy(true);
    const { data, error } = await supabase
      .from('workouts')
      .insert({
        program_id: program.id,
        week,
        day: wDay,
        title: wTitle.trim(),
        phase: phaseFor(week),
        duration_min: Number(wDuration) || null,
      })
      .select('id')
      .single();
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: "La séance n'a pas pu être créée." });
    setWTitle('');
    router.push(`/workout/${data.id}`);
  }

  async function copyWeekForward() {
    if (!program) return;
    setBusy(true);
    setMsg(null);
    const source = workouts.filter((w) => w.week === week);
    const { data: exs } = await supabase
      .from('workout_exercises')
      .select('*')
      .in('workout_id', source.map((s) => s.id));
    let created = 0;
    for (let target = week + 1; target <= program.weeks; target++) {
      if (workouts.some((w) => w.week === target)) continue; // on ne touche pas aux semaines déjà remplies
      for (const s of source) {
        const { data: nw } = await supabase
          .from('workouts')
          .insert({
            program_id: program.id,
            week: target,
            day: s.day,
            title: s.title,
            phase: phaseFor(target),
            duration_min: s.duration_min,
            notes: s.notes,
            position: s.position,
          })
          .select('id')
          .single();
        const rows = (exs ?? [])
          .filter((e) => e.workout_id === s.id)
          .map((e) => ({
            workout_id: nw!.id,
            exercise_id: e.exercise_id,
            position: e.position,
            sets: e.sets,
            reps: e.reps,
            rest_sec: e.rest_sec,
            notes: e.notes,
          }));
        if (rows.length) await supabase.from('workout_exercises').insert(rows);
        created++;
      }
    }
    setBusy(false);
    setMsg({
      kind: 'ok',
      text: created ? `${created} séance(s) copiée(s) sur les semaines suivantes encore vides.` : 'Les semaines suivantes sont déjà remplies.',
    });
    load();
  }

  if (!client)
    return (
      <Screen wide>
        {/* Un rond qui tourne au milieu d'une page vide ne dit rien de ce qui arrive et
            fait sauter toute la mise en page quand les données tombent. Les blocs tiennent
            la forme de l'écran pendant la seconde et demie de chargement. */}
        <Skeleton lines={2} />
        <Card>
          <Skeleton lines={4} />
        </Card>
        <Card>
          <Skeleton lines={3} />
        </Card>
      </Screen>
    );
  const weekWorkouts = workouts.filter((w) => w.week === week);
  const filledWeeks = new Set(workouts.map((w) => w.week));

  return (
    <Screen wide>
      <BackLink label="Mes clients" onPress={() => router.replace('/')} />
      <Row style={{ flexWrap: 'nowrap' }}>
        <Avatar name={client.full_name ?? client.email} size={52} url={photo} />
        <View style={{ flex: 1, gap: 2 }}>
          <Title size={30}>{client.full_name ?? client.email ?? 'Client'}</Title>
          <Body muted>{client.email}</Body>
        </View>
      </Row>
      {/* L'écran était une pile d'une douzaine de cartes de même poids, chacune avec son
          libellé en capitales, sans rien pour dire où l'une finit et l'autre commence. Il
          suit maintenant l'ordre dans lequel on travaille un client : qui il est, son
          programme, ses bilans, son quotidien, ses cibles, puis l'administratif. */}

      {/* « Envoyer un message » etait un bouton seul sous le titre. C'est l'action la
          plus frequente de cette fiche : elle monte dans l'en-tete, a cote du titre, et
          rend sa ligne a l'ecran. */}
      <Section first>
      <SectionHead title="Contact et format" actionLabel="Message" actionIcon="messages" onAction={() => router.push(`/chat/${client.id}`)} />
      {/* Eric peut poser la photo depuis la fiche : certains clients ne le feront
          jamais eux-mêmes. Le client garde la main sur la sienne depuis son espace. */}
      <AvatarPicker profilId={client.id} nom={client.full_name ?? client.email} pour="client" onChange={load} />
      <CoachingModesCard key={client.id} clientId={client.id} value={(client as { coaching_modes?: string[] }).coaching_modes} coach />
      {client.phone ? (
        <CallButtons phone={client.phone} />
      ) : (
        <Notice
          text={t('Ajoute son numéro WhatsApp dans « Infos et objectifs » (plus bas) pour afficher les boutons d’appel et d’appel vidéo.')}
        />
      )}
      {session?.user.id ? <VideoClassCard clients={[]} me={session.user.id} onlyClientId={client.id} /> : null}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />
      </Section>

      <Section>

      {/* Programme. Le panneau « Assigner un programme type » a été retiré le 04.12 à la
          demande d'Eric. Les tables program_templates, template_sessions et template_items
          et leurs 842 lignes restent en base, inertes : la RPC assign_template n'est plus
          appelée par personne. Pour revenir en arrière, remettre ce composant ici — il est
          toujours dans components/AssignTemplateCard.tsx. */}
      {/* Le titre de section est repete dans les TROIS branches, et ce n'est pas une
          maladresse : il vit maintenant dans l'en-tete, qui porte aussi le nom du
          programme. Pose une seule fois au-dessus du ternaire, il aurait fallu le laisser
          sans son sous-titre. Oublie dans les deux premieres branches, la section perdait
          purement et simplement son titre pour un client sans programme — vu a l'ecran. */}
      {program === undefined ? (
        <>
          <SectionHead title="Son programme" />
          <Card>
            <Skeleton lines={3} />
          </Card>
        </>
      ) : program === null ? (
        <>
        <SectionHead title="Son programme" count="Aucun programme actif" />
        <Card>
          <Label>Créer un programme à la main</Label>
          <Body muted>Pour un programme sur mesure plutôt qu'un modèle. Crée d'abord le programme : le panneau pour ajouter les séances apparaîtra juste après.</Body>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Nom du programme" value={pTitle} onChangeText={setPTitle} />
            <DateField label="Date de début" value={pStart} onChange={setPStart} />
            <Field label="Nombre de semaines" value={pWeeks} onChangeText={setPWeeks} keyboardType="number-pad" />
          </Row>
          <Button title="Créer le programme" onPress={createProgram} loading={busy} />
        </Card>
        </>
      ) : (
        <>
        {/* Meme deplacement que dans l'espace client : le nom du programme et la semaine
            en cours sont ce qu'on vient lire, ils appartiennent a l'en-tete et pas a une
            ligne de plus dans la carte. */}
        <SectionHead title="Son programme" count={`${t(program.title)} · ${t('semaine')} ${currentWeek(program)}/${program.weeks}`} />
        <Card>
          <Body muted>Début le {new Date(program.start_date + 'T00:00:00').toLocaleDateString(dl())}</Body>
          <Label>Semaine</Label>
          <Row style={{ gap: 6 }}>
            {Array.from({ length: program.weeks }, (_, i) => i + 1).map((w) => (
              <Chip key={w} label={`S${w}${filledWeeks.has(w) ? ' •' : ''}`} active={w === week} onPress={() => setWeek(w)} />
            ))}
          </Row>
          <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 22 }}>
            Semaine {week} · <Text style={{ color: colors.accent, fontFamily: fonts.headItalic, fontWeight: '600' }}>{phaseFor(week)}</Text>
          </Text>

          {weekWorkouts.length === 0 ? <Body muted>Aucune séance cette semaine.</Body> : null}
          {weekWorkouts.map((w) => (
            <Pressable
              key={w.id}
              accessibilityRole="link"
              onPress={() => router.push(`/workout/${w.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                borderRadius: 8,
                backgroundColor: colors.surface2,
                opacity: pressed ? 0.75 : 1,
              })}
            >
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.muted, fontSize: 18, width: 44 }}>{t(DAYS[w.day - 1])}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{w.title}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  {w.workout_exercises?.[0]?.count ?? 0} exercice(s){w.duration_min ? ` · ${w.duration_min} min` : ''}
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))}

          <View style={{ gap: 10, paddingTop: 6 }}>
            <Label>Ajouter une séance</Label>
            <Row style={{ gap: 6 }}>
              {DAYS.map((d, i) => (
                <Chip key={d} label={d} active={wDay === i + 1} onPress={() => setWDay(i + 1)} />
              ))}
            </Row>
            <Row style={{ alignItems: 'flex-end' }}>
              <Field label="Titre" value={wTitle} onChangeText={setWTitle} placeholder="Full body métabolique" />
              <Field label="Durée (min)" value={wDuration} onChangeText={setWDuration} keyboardType="number-pad" />
            </Row>
            <Button title="Créer et ajouter les exercices" onPress={addWorkout} loading={busy} disabled={!wTitle.trim()} />
            {weekWorkouts.length > 0 && week < program.weeks ? (
              <Button
                title={`Copier la semaine ${week} sur les suivantes`}
                variant="ghost"
                onPress={copyWeekForward}
                loading={busy}
              />
            ) : null}
          </View>
        </Card>
        </>
      )}

      {/* Les séances faites appartiennent au programme : elles étaient reléguées en
          avant-dernière carte de l'écran, loin de ce qu'elles mesurent. */}
      <Card>
        <Label>Dernières séances faites</Label>
        {logs.length === 0 ? <Body muted>Pas encore de séance enregistrée.</Body> : null}
        {logs.map((l) => (
          <Row key={l.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text }}>{l.workouts?.title ?? 'Séance'}</Text>
              <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                {new Date(l.performed_on + 'T00:00:00').toLocaleDateString(dl())}
                {l.notes ? ` · « ${l.notes} »` : ''}
              </Text>
            </View>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.accent, fontSize: 18 }}>{l.rpe ? `RPE ${l.rpe}` : ''}</Text>
          </Row>
        ))}
      </Card>
      </Section>

      <Section title="Ses bilans">
      <Card>
        <Label>Anamnèse</Label>
        <Body muted>Le client la remplit depuis son app. Tu peux la consulter, la compléter et remplir la partie « Réservé au coach ».</Body>
        <Button title="Ouvrir l'anamnèse" variant="secondary" onPress={() => router.push(`/anamnese?client=${client.id}`)} />
      </Card>

      <BiodyCard clientId={client.id} goal={client.goal_type ?? 'loss'} onSaved={() => { load(); setBiodyKey((k) => k + 1); }} />
      <BiodyProgress clientId={client.id} coach reloadKey={biodyKey} startWeight={client.start_weight_kg} targetWeight={client.target_weight_kg} />
      <KinventCard clientId={client.id} />
      <MeasureSettings key={`m-${client.id}`} clientId={client.id} frequency={((client as { measure_frequency?: string }).measure_frequency ?? 'none') as Frequency} tape={(client as { measure_tape?: boolean }).measure_tape !== false} />
      </Section>

      <Section title="Son quotidien">
      <DailyTracker key={`d-${client.id}`} clientId={client.id} readOnly waterGoal={(client as { water_goal_ml?: number }).water_goal_ml ?? 2000} sleepGoal={Number((client as { sleep_goal_h?: number }).sleep_goal_h ?? 8)} />
      <NutritionSummary clientId={client.id} kcalTarget={client.daily_kcal_target} proteinTarget={client.protein_target_g} />
      </Section>

      {/* L'offre souscrite vient AVANT les cibles chiffrées et l'administration : c'est
          ce qu'Eric vient vérifier quand un client lui demande combien il lui reste, et
          ça ne se cherche pas au fond d'un écran de douze cartes. */}
      {/* `Section` SANS titre : la carte porte déjà son propre en-tête, qui tient le
          compte des offres en cours et le bouton « Attribuer ». Le titre de section
          par-dessus écrivait la même chose une ligne plus haut — vu à l'écran. */}
      <Section>
        <ClientPassesCard key={`p-${client.id}`} clientId={client.id} />
      </Section>

      <Section title="Infos et cibles">
      <Card>
        <Label>Infos et objectifs</Label>
        <Field label="Téléphone WhatsApp (ex. +41 79 123 45 67)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Poids de départ (kg)" value={targets.start_weight_kg} onChangeText={(v) => setTargets({ ...targets, start_weight_kg: v })} keyboardType="decimal-pad" />
          <Field label="Poids visé (kg)" value={targets.target_weight_kg} onChangeText={(v) => setTargets({ ...targets, target_weight_kg: v })} keyboardType="decimal-pad" />
          <Field label="Calories / jour" value={targets.daily_kcal_target} onChangeText={(v) => setMacro('kcal', v)} keyboardType="number-pad" />
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Protéines (g)" value={targets.protein_target_g} onChangeText={(v) => setMacro('protein', v)} keyboardType="number-pad" />
          <Field label="Glucides (g)" value={targets.carbs_target_g} onChangeText={(v) => setMacro('carbs', v)} keyboardType="number-pad" />
          <Field label="Lipides (g)" value={targets.fat_target_g} onChangeText={(v) => setMacro('fat', v)} keyboardType="number-pad" />
        </Row>
        <MacroSplit m={{ kcal: targets.daily_kcal_target, protein: targets.protein_target_g, carbs: targets.carbs_target_g, fat: targets.fat_target_g }} />
        <Button title="Enregistrer" variant="secondary" onPress={saveTargets} />
      </Card>
      </Section>

      <Section title="Administration">
        <DeleteClientCard clientId={client.id} name={client.full_name ?? client.email ?? ''} />
      </Section>
    </Screen>
  );
}
