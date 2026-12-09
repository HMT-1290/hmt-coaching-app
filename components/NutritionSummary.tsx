import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text, dl } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Label, Row } from './ui';

// Vue coach : ce que le client a noté ces 7 derniers jours, comparé à ses objectifs
export default function NutritionSummary({ clientId, kcalTarget, proteinTarget }: { clientId: string; kcalTarget: number | null; proteinTarget: number | null }) {
  const router = useRouter();
  const [days, setDays] = useState<{ date: string; kcal: number; p: number; n: number }[]>([]);

  useEffect(() => {
    const since = new Date(Date.now() - 6 * 86400000);
    const iso = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    supabase
      .from('food_entries')
      .select('eaten_on, kcal, protein_g')
      .eq('client_id', clientId)
      .gte('eaten_on', iso)
      .then(({ data }) => {
        const map = new Map<string, { kcal: number; p: number; n: number }>();
        (data ?? []).forEach((e) => {
          const d = map.get(e.eaten_on) ?? { kcal: 0, p: 0, n: 0 };
          map.set(e.eaten_on, { kcal: d.kcal + Number(e.kcal ?? 0), p: d.p + Number(e.protein_g ?? 0), n: d.n + 1 });
        });
        setDays([...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, v]) => ({ date, ...v })));
      });
  }, [clientId]);

  return (
    <Card>
      <Label>Nutrition · 7 derniers jours</Label>
      {days.length === 0 ? <Body muted>Le client n'a encore rien noté cette semaine.</Body> : null}
      {days.map((d) => {
        const pct = kcalTarget ? Math.round((d.kcal / kcalTarget) * 100) : null;
        const color = pct == null ? colors.text : pct > 115 || pct < 75 ? colors.warning : colors.success;
        return (
          <Row key={d.date} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, width: 110 }}>
              {new Date(d.date + 'T00:00:00').toLocaleDateString(dl(), { weekday: 'short', day: 'numeric', month: 'numeric' })}
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.bodyBold, color, fontSize: 16 }}>
                {Math.round(d.kcal)} kcal{pct != null ? ` (${pct} %)` : ''}
              </Text>
            </View>
            <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
              P {Math.round(d.p)}
              {proteinTarget ? ` / ${proteinTarget}` : ''} g
            </Text>
          </Row>
        );
      })}
      <Button title="Voir la bibliothèque d'idées repas" variant="ghost" small onPress={() => router.push('/idees')} />
    </Card>
  );
}
