import { withUnlock } from '../../components/Locked';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text, TextInput, t , exName} from '../../lib/i18n';
import { Body, Button, Card, Chip, EmptyState, Field, Label, Notice, Row, Screen, Skeleton, Title } from '../../components/ui';
import { YouTube } from '../../components/YouTube';
import { urlImageExercice } from '../../lib/exerciseimages';
import { useAuth } from '../../lib/auth';
import { DAYS, phaseFor, todayISO, type WorkoutExercise } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import { colors, fonts, typo } from '../../lib/theme';
import { useCurrentWeek } from '../../lib/useProgram';
import { milestone, sessionMessage, weekMessage } from '../../lib/encourage';

type SetRow = { weight: string; reps: string; done: boolean };

function SeanceInner() {
  const { session } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ w?: string }>();
  const { program, week, workouts, doneIds, loading, reload } = useCurrentWeek(session?.user.id);
  const [selected, setSelected] = useState<string | null>(null);
  const [items, setItems] = useState<WorkoutExercise[] | null>(null);
  const [sets, setSets] = useState<Record<string, SetRow[]>>({});
  const [openVideo, setOpenVideo] = useState<string | null>(null);
  const [rpe, setRpe] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; text: string; extra: string | null; total: number; weekDone: boolean } | null>(null);

  // Choix de la séance : celle passée en paramètre, sinon la prochaine non faite
  useEffect(() => {
    if (!workouts.length) return;
    if (params.w && workouts.some((w) => w.id === params.w)) setSelected(params.w);
    else if (!selected) setSelected((workouts.find((w) => !doneIds.has(w.id)) ?? workouts[0]).id);
  }, [workouts, params.w]);

  useEffect(() => {
    if (!selected) return;
    setItems(null);
    setRpe(null);
    setNotes('');
    setMsg(null);
    supabase
      .from('workout_exercises')
      .select('*, exercise:exercises(*)')
      .eq('workout_id', selected)
      .order('position')
      .then(({ data }) => {
        const list = (data as WorkoutExercise[]) ?? [];
        setItems(list);
        setSets(
          Object.fromEntries(
            list.map((i) => [
              i.id,
              Array.from({ length: i.sets }, () => ({ weight: '', reps: /^\d+$/.test(i.reps) ? i.reps : '', done: false })),
            ])
          )
        );
      });
  }, [selected]);

  function setCell(itemId: string, idx: number, patch: Partial<SetRow>) {
    setSets((prev) => ({ ...prev, [itemId]: prev[itemId].map((s, i) => (i === idx ? { ...s, ...patch } : s)) }));
  }

  async function finish() {
    if (!session || !selected) return;
    setSaving(true);
    setMsg(null);
    const { data: log, error } = await supabase
      .from('workout_logs')
      .insert({ client_id: session.user.id, workout_id: selected, performed_on: todayISO(), completed: true, rpe, notes: notes.trim() || null })
      .select('id')
      .single();
    if (error || !log) {
      setSaving(false);
      return setMsg({ kind: 'error', text: "La séance n'a pas pu être enregistrée. Vérifie ta connexion et réessaie." });
    }
    const rows = Object.entries(sets).flatMap(([itemId, rs]) =>
      rs
        .map((s, i) => ({ s, i }))
        .filter(({ s }) => s.done || s.weight || s.reps)
        .map(({ s, i }) => ({
          log_id: log.id,
          workout_exercise_id: itemId,
          set_no: i + 1,
          weight_kg: s.weight ? Number(s.weight.replace(',', '.')) : null,
          reps: s.reps ? Number(s.reps) : null,
          done: s.done,
        }))
    );
    if (rows.length) await supabase.from('set_logs').insert(rows);
    // Encouragements : séance, semaine complète, paliers
    const doneThisWeek = new Set([...doneIds, selected]);
    const weekDone = workouts.length > 0 && workouts.every((w) => doneThisWeek.has(w.id));
    const { count } = await supabase
      .from('workout_logs')
      .select('id', { count: 'exact', head: true })
      .eq('client_id', session.user.id)
      .eq('completed', true);
    const total = count ?? 0;
    setCelebration({
      title: weekDone ? `Semaine ${week} terminée !` : 'Séance terminée !',
      text: weekDone && program ? weekMessage(week, phaseFor(week), program.weeks) : sessionMessage(),
      extra: milestone(total),
      total,
      weekDone,
    });
    setSaving(false);
    await reload();
  }

  if (celebration)
    return (
      <Screen>
        <View style={{ alignItems: 'center', gap: 16, paddingTop: 40 }}>
          <Text style={{ fontSize: 64 }} accessibilityElementsHidden>
            {celebration.weekDone ? '🏆' : '💪'}
          </Text>
          <Title accent={celebration.weekDone ? '100 %.' : 'Bravo.'} size={36}>
            {celebration.title}
          </Title>
          <Body style={{ textAlign: 'center', fontSize: 17, lineHeight: 25 }}>{celebration.text}</Body>
          {celebration.extra ? (
            <Card style={{ borderColor: colors.accent, alignSelf: 'stretch' }}>
              <Body style={{ textAlign: 'center', color: colors.accent, fontFamily: fonts.bodyBold, fontWeight: '600' }}>{celebration.extra}</Body>
            </Card>
          ) : null}
          <Card style={{ alignSelf: 'stretch', alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 44 }}>{celebration.total}</Text>
            <Body muted>séance{celebration.total > 1 ? 's' : ''} réalisée{celebration.total > 1 ? 's' : ''} depuis le début</Body>
          </Card>
          <View style={{ alignSelf: 'stretch' }}>
            <Button
              title="Retour à l'accueil"
              onPress={() => {
                setCelebration(null);
                router.replace('/');
              }}
            />
          </View>
        </View>
      </Screen>
    );
  if (loading)
    return (
      <Screen>
        <Card>
          <Skeleton lines={6} />
        </Card>
      </Screen>
    );
  // L'écran vide était une carte avec une phrase et rien d'autre, puis un demi-écran de
  // vide. Il dit maintenant la même chose et propose les deux gestes possibles en attendant.
  if (!program || workouts.length === 0)
    return (
      <Screen>
        <Title accent="Bientôt.">Séance.</Title>
        <Card>
          <EmptyState title="Aucune séance prévue cette semaine" text="Ton coach va bientôt publier ton programme.">
            <Row style={{ justifyContent: 'center' }}>
              <Button title="Réserver un cours" variant="secondary" small icon="reserver" onPress={() => router.push('/reserver')} />
              <Button title="Écrire à mon coach" variant="secondary" small icon="messages" onPress={() => router.push('/messages')} />
            </Row>
          </EmptyState>
        </Card>
      </Screen>
    );

  const current = workouts.find((w) => w.id === selected);
  const totalSets = Object.values(sets).reduce((n, r) => n + r.length, 0);
  const doneSets = Object.values(sets).reduce((n, r) => n + r.filter((s) => s.done).length, 0);

  return (
    <Screen>
      <Title accent={phaseFor(week)}>{`Semaine ${week}.`}</Title>
      <Row style={{ gap: 6 }}>
        {workouts.map((w) => (
          <Chip
            key={w.id}
            label={`${t(DAYS[w.day - 1])}${doneIds.has(w.id) ? ' ✓' : ''}`}
            active={w.id === selected}
            onPress={() => setSelected(w.id)}
          />
        ))}
      </Row>

      {current ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 26 }}>{current.title}</Text>
          <Body muted>
            {current.duration_min ? `${current.duration_min} min · ` : ''}
            {doneSets} / {totalSets} séries faites
            {doneIds.has(current.id) ? ' · déjà faite cette semaine' : ''}
          </Body>
          {current.notes ? <Body style={{ color: colors.muted }}>{current.notes}</Body> : null}
        </View>
      ) : null}

      {items === null ? (
        <Skeleton lines={5} />
      ) : (
        items.map((i, idx) => (
          <Card key={i.id}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              {/* L'image fixe se voit SANS ouvrir quoi que ce soit, là où la vidéo
                  demande un geste et une seconde de chargement. Entre deux séries, avec
                  les mains occupées, c'est elle qui rappelle la position. Elle ne
                  remplace pas la vidéo : le bouton reste à droite quand il y en a une. */}
              {urlImageExercice(i.exercise?.image_path) ? (
                <Image
                  source={{ uri: urlImageExercice(i.exercise?.image_path)! }}
                  accessibilityLabel={exName(i.exercise)}
                  style={{ width: 64, height: 64, borderRadius: 10, marginRight: 12, backgroundColor: colors.surfaceRaised }}
                  resizeMode="cover"
                />
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 19 }}>
                  {String(idx + 1).padStart(2, '0')} · {exName(i.exercise)}
                </Text>
                <Body muted>
                  {i.sets} × {i.reps}
                  {i.rest_sec ? ` · repos ${i.rest_sec} s` : ''}
                </Body>
              </View>
              {i.exercise?.youtube_id ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Vidéo : ${exName(i.exercise)}`}
                  onPress={() => setOpenVideo(openVideo === i.id ? null : i.id)}
                  style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: 8, backgroundColor: colors.accentTint, justifyContent: 'center' }}
                >
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent }}>{openVideo === i.id ? 'Fermer' : '▶ Vidéo'}</Text>
                </Pressable>
              ) : null}
            </Row>
            {openVideo === i.id && i.exercise?.youtube_id ? (
              <YouTube id={i.exercise.youtube_id} title={exName(i.exercise)} credit={i.exercise.video_credit} />
            ) : null}
            {i.notes ? <Body style={{ color: colors.muted }}>{i.notes}</Body> : null}

            <View style={{ gap: 8 }}>
              <Row style={{ flexWrap: 'nowrap' }}>
                <Text style={[headCell, { width: 52 }]}>SÉRIE</Text>
                <Text style={[headCell, { flex: 1 }]}>CHARGE (KG)</Text>
                <Text style={[headCell, { flex: 1 }]}>REPS</Text>
                <Text style={[headCell, { width: 48, textAlign: 'center' }]}>OK</Text>
              </Row>
              {(sets[i.id] ?? []).map((s, k) => (
                <Row key={k} style={{ flexWrap: 'nowrap' }}>
                  <Text style={{ width: 52, fontFamily: fonts.head, fontWeight: '600', color: colors.muted, fontSize: 18 }}>{k + 1}</Text>
                  <TextInput
                    accessibilityLabel={`Charge série ${k + 1}`}
                    value={s.weight}
                    onChangeText={(v) => setCell(i.id, k, { weight: v })}
                    keyboardType="decimal-pad"
                    placeholder="—"
                    placeholderTextColor={colors.muted}
                    style={cell}
                  />
                  <TextInput
                    accessibilityLabel={`Répétitions série ${k + 1}`}
                    value={s.reps}
                    onChangeText={(v) => setCell(i.id, k, { reps: v.replace(/\D/g, '') })}
                    keyboardType="number-pad"
                    placeholder={i.reps}
                    placeholderTextColor={colors.muted}
                    style={cell}
                  />
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: s.done }}
                    accessibilityLabel={`Série ${k + 1} faite`}
                    onPress={() => setCell(i.id, k, { done: !s.done })}
                    style={{
                      width: 48,
                      height: 44,
                      borderRadius: 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: s.done ? colors.accent : 'transparent',
                      borderWidth: s.done ? 0 : 2,
                      borderColor: colors.muted,
                    }}
                  >
                    <Text style={{ color: colors.onAccent, fontSize: 18, fontFamily: fonts.bodyBold, fontWeight: '600' }}>{s.done ? '✓' : ''}</Text>
                  </Pressable>
                </Row>
              ))}
            </View>
          </Card>
        ))
      )}

      {items && items.length > 0 ? (
        <Card>
          <Label>Effort ressenti (1 = très facile, 10 = maximal)</Label>
          <Row style={{ gap: 6 }}>
            {Array.from({ length: 10 }, (_, k) => k + 1).map((n) => (
              <Chip key={n} label={String(n)} active={rpe === n} onPress={() => setRpe(n)} />
            ))}
          </Row>
          <Field label="Un commentaire pour ton coach ? (facultatif)" value={notes} onChangeText={setNotes} multiline placeholder="Douleur, sensations, charge trop légère…" />
          <Button title="Terminer la séance" variant="secondary" onPress={finish} loading={saving} />
          <Notice text={msg?.text ?? null} kind={msg?.kind} />
        </Card>
      ) : null}
    </Screen>
  );
}

const headCell = { fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.columnHeader } as const;
const cell = {
  flex: 1,
  minWidth: 0,
  height: 44,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.surface2,
  color: colors.text,
  paddingHorizontal: 12,
  fontFamily: fonts.body,
  fontSize: 16,
} as const;

export default withUnlock(SeanceInner, 'Séance.');
