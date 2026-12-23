import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { Text, dl } from '../lib/i18n';
import { signerPhotosRepas } from '../lib/mealphotos';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Label, Row } from './ui';

// Vue coach : ce que le client a noté ces 7 derniers jours, comparé à ses objectifs
export default function NutritionSummary({ clientId, kcalTarget, proteinTarget }: { clientId: string; kcalTarget: number | null; proteinTarget: number | null }) {
  const router = useRouter();
  const [days, setDays] = useState<{ date: string; kcal: number; p: number; n: number }[]>([]);
  /** Les assiettes photographiées de la semaine, la plus récente en premier. */
  const [assiettes, setAssiettes] = useState<{ url: string; nom: string; kcal: number; date: string }[]>([]);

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

  // Les photos partent dans une requête à part, et c'est voulu : la requête du dessus
  // n'a besoin que de trois colonnes sur sept jours entiers, celle-ci n'a besoin que
  // des lignes qui portent une photo. Les mélanger ferait descendre `photo_path`,
  // `name` et `meal` pour chaque aliment pesé de la semaine.
  useEffect(() => {
    let vivant = true;
    const since = new Date(Date.now() - 6 * 86400000);
    const iso = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, '0')}-${String(since.getDate()).padStart(2, '0')}`;
    (async () => {
      const { data } = await supabase
        .from('food_entries')
        .select('eaten_on, name, kcal, photo_path')
        .eq('client_id', clientId)
        .gte('eaten_on', iso)
        .not('photo_path', 'is', null)
        .order('eaten_on', { ascending: false })
        .limit(12);
      const lignes = (data ?? []) as { eaten_on: string; name: string; kcal: number | null; photo_path: string }[];
      if (!vivant || lignes.length === 0) return;
      const urls = await signerPhotosRepas(lignes.map((l) => l.photo_path));
      if (!vivant) return;
      setAssiettes(
        lignes
          .filter((l) => urls.has(l.photo_path))
          .map((l) => ({ url: urls.get(l.photo_path)!, nom: l.name, kcal: Math.round(l.kcal ?? 0), date: l.eaten_on })),
      );
    })();
    return () => {
      vivant = false;
    };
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
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color, fontSize: 16 }}>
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
      {/* Les assiettes photographiées. C'est la seule chose de cet encart qui montre
          ce que le client a RÉELLEMENT mangé, et non ce qu'il a déclaré : un total de
          2 100 kcal peut recouvrir n'importe quoi, une photo non. Les calories affichées
          dessous sont une estimation faite sur l'image, pas une mesure. */}
      {assiettes.length > 0 ? (
        <>
          <Label>Assiettes photographiées</Label>
          <Row style={{ gap: 8 }}>
            {assiettes.map((a, i) => (
              <View key={`${a.date}-${i}`} style={{ width: 92, gap: 4 }}>
                <Image
                  source={{ uri: a.url }}
                  accessibilityLabel={`${a.nom}, ${new Date(a.date + 'T00:00:00').toLocaleDateString(dl(), { day: 'numeric', month: 'numeric' })}`}
                  style={{ width: 92, height: 92, borderRadius: 10, backgroundColor: colors.surfaceRaised }}
                  resizeMode="cover"
                />
                <Text numberOfLines={2} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>{a.nom}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  {new Date(a.date + 'T00:00:00').toLocaleDateString(dl(), { day: 'numeric', month: 'numeric' })} · {a.kcal} kcal
                </Text>
              </View>
            ))}
          </Row>
        </>
      ) : null}
      <Button title="Voir la bibliothèque d'idées repas" variant="ghost" small onPress={() => router.push('/idees')} />
    </Card>
  );
}
