import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text , exName} from '../../lib/i18n';
import { Badge, Body, Button, Card, Field, Label, Notice, Row, Screen, Skeleton, Title } from '../../components/ui';
import { YouTube } from '../../components/YouTube';
import { youtubeId, type Exercise } from '../../lib/data';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

// Recherche YouTube filtrée sur les vidéos sous licence Creative Commons
const ccSearch = (q: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(q + ' exercise how to')}&sp=EgIwAQ%253D%253D`;

export default function Exercices() {
  const [list, setList] = useState<Exercise[] | null>(null);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [credit, setCredit] = useState('');
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newEq, setNewEq] = useState('');
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('exercises').select('*').order('name_fr');
    setList((data as Exercise[]) ?? []);
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (list ?? []).filter((e) => !q || `${exName(e)} ${e.name_en ?? ''} ${e.category ?? ''}`.toLowerCase().includes(q));
  }, [list, search]);
  const withVideo = (list ?? []).filter((e) => e.youtube_id).length;

  function open(e: Exercise) {
    setOpenId(openId === e.id ? null : e.id);
    setLink(e.youtube_id ? `https://youtu.be/${e.youtube_id}` : '');
    setCredit(e.video_credit ?? '');
    setMsg(null);
  }

  async function saveVideo(e: Exercise) {
    const vid = link.trim() ? youtubeId(link) : null;
    if (link.trim() && !vid) return setMsg({ kind: 'error', text: "Ce lien YouTube n'est pas reconnu." });
    await supabase.from('exercises').update({ youtube_id: vid, video_credit: credit.trim() || null }).eq('id', e.id);
    setMsg({ kind: 'ok', text: vid ? 'Vidéo enregistrée.' : 'Vidéo retirée.' });
    load();
  }

  async function addExercise() {
    if (!newName.trim()) return;
    await supabase.from('exercises').insert({ name_fr: newName.trim(), category: newCat.trim() || null, equipment: newEq.trim() || null });
    setNewName('');
    setNewCat('');
    setNewEq('');
    load();
  }

  return (
    <Screen wide>
      <Title accent={list ? `${withVideo}/${list.length} avec vidéo.` : undefined}>Exercices.</Title>
      <Field label="Rechercher" value={search} onChangeText={setSearch} placeholder="squat, gainage, cardio…" />

      {list === null ? (
        <Skeleton lines={6} />
      ) : (
        <Card style={{ gap: 0 }}>
          {filtered.map((e, idx) => (
            // Pas de filet au-dessus de la première ligne : il doublait le bord de la carte.
            <View key={e.id} style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.lineSoft }}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: openId === e.id }}
                onPress={() => open(e)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 52 }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{exName(e)}</Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                    {[e.category, e.equipment].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {/* Seuls les exercices QUI ONT une vidéo sont marqués. « SANS VIDÉO »
                    s'affichait sur 139 lignes sur 141 : répété à ce point, un état n'est
                    plus une information, c'est du bruit qui mange un tiers de la ligne. */}
                {e.youtube_id ? <Badge label="Vidéo" kind="ok" /> : null}
              </Pressable>
              {openId === e.id ? (
                <View style={{ gap: 10, paddingBottom: 16 }}>
                  {e.youtube_id ? <YouTube id={e.youtube_id} title={exName(e)} credit={e.video_credit} /> : null}
                  <Button
                    title="Chercher sur YouTube (libre de droit)"
                    variant="ghost"
                    small
                    onPress={() => Linking.openURL(ccSearch(e.name_en ?? e.name_fr))}
                  />
                  <Body muted>
                    La recherche s'ouvre filtrée sur les vidéos Creative Commons. Copie le lien de la vidéo choisie et colle-le ici, avec le nom de la chaîne.
                  </Body>
                  <Row style={{ alignItems: 'flex-end' }}>
                    <Field label="Lien YouTube" value={link} onChangeText={setLink} placeholder="https://youtu.be/…" autoCapitalize="none" />
                    <Field label="Chaîne / crédit" value={credit} onChangeText={setCredit} placeholder="Nom de la chaîne (CC BY)" />
                  </Row>
                  <Button title="Enregistrer la vidéo" variant="secondary" small onPress={() => saveVideo(e)} />
                  <Notice text={msg?.text ?? null} kind={msg?.kind} />
                </View>
              ) : null}
            </View>
          ))}
        </Card>
      )}

      <Card>
        <Label>Nouvel exercice</Label>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Nom" value={newName} onChangeText={setNewName} placeholder="Clean kettlebell" />
          <Field label="Catégorie" value={newCat} onChangeText={setNewCat} placeholder="Puissance" />
          <Field label="Matériel" value={newEq} onChangeText={setNewEq} placeholder="Kettlebell" />
        </Row>
        <Button title="Ajouter à la bibliothèque" onPress={addExercise} disabled={!newName.trim()} />
      </Card>
    </Screen>
  );
}
