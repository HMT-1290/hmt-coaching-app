import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { BackLink, Body, Button, Card, Chip, Label, Notice, Row, Screen, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { foodById, macrosFor } from '../lib/foods';
import { IDEA_GOALS, IDEA_SLOTS, IDEAS, ideaGoalFromProfile, ideaMacros, type IdeaGoal, type IdeaSlot } from '../lib/ideas';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function Idees() {
  const { session, profile } = useAuth();
  const router = useRouter();
  const [goal, setGoal] = useState<IdeaGoal>('loss');
  const [slot, setSlot] = useState<IdeaSlot>('breakfast');
  const [msg, setMsg] = useState<string | null>(null);

  // Objectif par défaut : celui fixé par le coach (et anti-sarcopénie dès 60 ans)
  useEffect(() => {
    if (!session) return;
    (async () => {
      const { data: p } = await supabase.from('profiles').select('goal_type').eq('id', session.user.id).single();
      const { data: a } = await supabase.from('anamneses').select('data').eq('client_id', session.user.id).maybeSingle();
      const birth = String((a?.data as Record<string, unknown>)?.birth_date ?? '');
      const year = Number(birth.match(/(\d{4})/)?.[1]);
      const age = year ? new Date().getFullYear() - year : null;
      setGoal(ideaGoalFromProfile(p?.goal_type, age));
    })();
  }, [session]);

  async function addToJournal(idx: number) {
    if (!session) return;
    const idea = IDEAS[goal][slot][idx];
    const rows = idea.items.map(([id, g]) => {
      const f = foodById(id);
      const m = macrosFor(f, g);
      return { client_id: session.user.id, eaten_on: today(), meal: slot, name: f.name, grams: g, kcal: m.kcal, protein_g: m.p, carbs_g: m.c, fat_g: m.f };
    });
    const { error } = await supabase.from('food_entries').insert(rows);
    setMsg(error ? "L'ajout n'a pas fonctionné." : `« ${idea.title} » ajouté à ton journal d'aujourd'hui.`);
  }

  const g = IDEA_GOALS.find((x) => x.key === goal)!;
  return (
    <Screen>
      <BackLink label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/nutrition'))} />
      <Title accent="Inspire-toi.">Idées repas.</Title>

      <Label>Objectif</Label>
      <Row style={{ gap: 6 }}>
        {IDEA_GOALS.map((x) => (
          <Chip key={x.key} label={x.label} active={goal === x.key} onPress={() => setGoal(x.key)} />
        ))}
      </Row>
      <Body muted>{g.why}</Body>

      <Label>Moment de la journée</Label>
      <Row style={{ gap: 6 }}>
        {IDEA_SLOTS.map((x) => (
          <Chip key={x.key} label={x.label} active={slot === x.key} onPress={() => setSlot(x.key)} />
        ))}
      </Row>
      <Notice text={msg} kind="ok" />

      {IDEAS[goal][slot].map((idea, i) => {
        const m = ideaMacros(idea);
        return (
          <Card key={idea.title}>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>{idea.title}</Text>
            <View style={{ gap: 4 }}>
              {idea.items.map(([id, grams]) => {
                const f = foodById(id);
                const u = f.unit && grams >= f.unit.grams * 0.75 ? ` (≈ ${Math.round((grams / f.unit.grams) * 2) / 2} ${t(f.unit.label)})` : '';
                return (
                  <Text key={id} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
                    • {f.name} — <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600' }}>{grams} g{u}</Text>
                  </Text>
                );
              })}
            </View>
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>
              ≈ {Math.round(m.kcal)} kcal · Protéines {Math.round(m.p)} g · Glucides {Math.round(m.c)} g · Lipides {Math.round(m.f)} g
            </Text>
            {idea.tip ? <Body style={{ color: colors.muted }}>{idea.tip}</Body> : null}
            {profile?.role !== 'coach' ? <Button title="Ajouter à mon journal" small onPress={() => addToJournal(i)} /> : null}
          </Card>
        );
      })}
      <Body muted>Les quantités sont des repères : ton coach peut les ajuster selon ton bilan Biody.</Body>
    </Screen>
  );
}
