import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput, t , exName} from '../../lib/i18n';
import { BackLink, Body, Button, Card, Field, Label, Notice, Row, Screen, Skeleton, Title } from '../../components/ui';
import { DAYS, type Exercise, type Workout, type WorkoutExercise } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

type WorkoutFull = Workout & { programs: { client_id: string } };

export default function WorkoutEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [workout, setWorkout] = useState<WorkoutFull | null>(null);
  const [items, setItems] = useState<WorkoutExercise[]>([]);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState('');
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data: w } = await supabase.from('workouts').select('*, programs(client_id)').eq('id', id).single();
    setWorkout(w as WorkoutFull);
    setNotes(w?.notes ?? '');
    const { data: it } = await supabase
      .from('workout_exercises')
      .select('*, exercise:exercises(*)')
      .eq('workout_id', id)
      .order('position');
    setItems((it as WorkoutExercise[]) ?? []);
    const { data: lib } = await supabase.from('exercises').select('*').order('name_fr');
    setLibrary((lib as Exercise[]) ?? []);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return library
      .filter((e) => `${exName(e)} ${e.name_en ?? ''} ${e.category ?? ''}`.toLowerCase().includes(q))
      .slice(0, 8);
  }, [search, library]);

  async function add(ex: Exercise) {
    const position = items.length ? Math.max(...items.map((i) => i.position)) + 1 : 0;
    await supabase.from('workout_exercises').insert({ workout_id: id, exercise_id: ex.id, position, sets: 3, reps: '10', rest_sec: 60 });
    setSearch('');
    load();
  }

  function patchLocal(itemId: string, patch: Partial<WorkoutExercise>) {
    setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...patch } : i)));
  }

  async function saveAll() {
    setMsg(null);
    for (const i of items) {
      await supabase
        .from('workout_exercises')
        .update({ sets: Number(i.sets) || 1, reps: String(i.reps), rest_sec: i.rest_sec, notes: i.notes, position: i.position })
        .eq('id', i.id);
    }
    await supabase.from('workouts').update({ notes: notes.trim() || null }).eq('id', id);
    setMsg({ kind: 'ok', text: 'Séance enregistrée.' });
  }

  async function remove(itemId: string) {
    await supabase.from('workout_exercises').delete().eq('id', itemId);
    load();
  }

  async function move(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    const a = items[index];
    const b = items[j];
    await supabase.from('workout_exercises').update({ position: b.position }).eq('id', a.id);
    await supabase.from('workout_exercises').update({ position: a.position }).eq('id', b.id);
    load();
  }

  async function deleteWorkout() {
    if (!workout) return;
    await supabase.from('workouts').delete().eq('id', id);
    router.replace(`/client/${workout.programs.client_id}`);
  }

  if (!workout) return <Screen wide><Card><Skeleton lines={6} /></Card></Screen>;

  return (
    <Screen wide>
      <BackLink label="Retour au client" onPress={() => router.replace(`/client/${workout.programs.client_id}`)} />
      <View style={{ gap: 4 }}>
        <Title size={30} accent={`S${workout.week} · ${t(DAYS[workout.day - 1])}`}>{workout.title}</Title>
        <Body muted>
          Phase {workout.phase ?? '—'}
          {workout.duration_min ? ` · ${workout.duration_min} min` : ''}
        </Body>
      </View>

      <Card>
        <Label>Ajouter un exercice</Label>
        <Field label="Rechercher dans la bibliothèque" value={search} onChangeText={setSearch} placeholder="squat, swing, gainage…" />
        {results.map((e) => (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            onPress={() => add(e)}
            style={({ pressed }) => ({ padding: 12, borderRadius: 8, backgroundColor: colors.surface2, opacity: pressed ? 0.75 : 1 })}
          >
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text }}>+ {exName(e)}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
              {[e.category, e.equipment, e.youtube_id ? 'vidéo ✓' : 'sans vidéo'].filter(Boolean).join(' · ')}
            </Text>
          </Pressable>
        ))}
        {search.trim() && results.length === 0 ? (
          <Body muted>Aucun exercice trouvé. Ajoute-le dans l'onglet Exercices.</Body>
        ) : null}
      </Card>

      <Card>
        <Label>{`Exercices (${items.length})`}</Label>
        {items.length === 0 ? <Body muted>Ajoute des exercices avec la recherche ci-dessus.</Body> : null}
        {items.map((i, idx) => (
          <View key={i.id} style={{ gap: 10, padding: 12, borderRadius: 8, backgroundColor: colors.surface2 }}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 18, flex: 1 }}>
                {String(idx + 1).padStart(2, '0')} · {exName(i.exercise)}
              </Text>
              <Row style={{ gap: 4, flexWrap: 'nowrap' }}>
                <SmallBtn label="↑" a11y="Monter" onPress={() => move(idx, -1)} />
                <SmallBtn label="↓" a11y="Descendre" onPress={() => move(idx, 1)} />
                <SmallBtn label="✕" a11y="Retirer l'exercice" onPress={() => remove(i.id)} />
              </Row>
            </Row>
            <Row style={{ alignItems: 'flex-end' }}>
              <Mini label="Séries" value={String(i.sets)} onChange={(v) => patchLocal(i.id, { sets: Number(v) || 0 })} numeric />
              <Mini label="Reps / durée" value={i.reps} onChange={(v) => patchLocal(i.id, { reps: v })} />
              <Mini label="Repos (s)" value={i.rest_sec?.toString() ?? ''} onChange={(v) => patchLocal(i.id, { rest_sec: Number(v) || null })} numeric />
            </Row>
            <Field label="Consigne (facultatif)" value={i.notes ?? ''} onChangeText={(v) => patchLocal(i.id, { notes: v })} placeholder="Tempo 3-1-1, charge modérée…" />
          </View>
        ))}
        <Field label="Note pour le client (facultatif)" value={notes} onChangeText={setNotes} multiline placeholder="Échauffement 10 min avant de commencer…" />
        <Button title="Enregistrer la séance" onPress={saveAll} />
        <Notice text={msg?.text ?? null} kind={msg?.kind} />
      </Card>

      <Button title="Supprimer cette séance" variant="ghost" onPress={deleteWorkout} />
    </Screen>
  );
}

function SmallBtn({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text style={{ color: colors.text, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

function Mini({ label, value, onChange, numeric }: { label: string; value: string; onChange: (v: string) => void; numeric?: boolean }) {
  return (
    <View style={{ gap: 6, width: 110 }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'number-pad' : 'default'}
        style={{
          height: 44,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.surface,
          color: colors.text,
          paddingHorizontal: 12,
          fontFamily: fonts.body,
          fontSize: 16,
        }}
      />
    </View>
  );
}
