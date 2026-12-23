import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Image, Linking, Platform, Pressable, View } from 'react-native';
import { exName, t, Text } from '../../lib/i18n';
import { Badge, Body, Button, Card, Divider, Field, Label, Notice, Row, Screen, SearchBox, SectionHead, Skeleton, Title } from '../../components/ui';
import { YouTube } from '../../components/YouTube';
import { youtubeId, type Exercise } from '../../lib/data';
import { importerImageLibre, poserImageExercice, retirerImageExercice, urlImageExercice } from '../../lib/exerciseimages';
import { proposerImages, type Proposition } from '../../lib/exercisematch';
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
  const [ajout, setAjout] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCat, setNewCat] = useState('');
  const [newEq, setNewEq] = useState('');
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  /** Crédit saisi pour l'image en cours de dépôt. Le champ est vidé à chaque ouverture
   *  de fiche, comme les champs de la vidéo. */
  const [creditImage, setCreditImage] = useState('');
  const [depot, setDepot] = useState(false);
  /** L'exercice dont on vient de cliquer « Déposer une image » : le champ de fichier
   *  est unique pour tout l'écran, il faut se souvenir de qui l'a demandé. */
  const cible = useRef<string | null>(null);
  const champ = useRef<HTMLInputElement | null>(null);
  /** Propositions libres pour la fiche ouverte. Calculées à l'ouverture, pas au rendu :
   *  873 entrées renormalisées à chaque frappe se sentiraient sur un téléphone. */
  const [propositions, setPropositions] = useState<Proposition[]>([]);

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
  const withImage = (list ?? []).filter((e) => e.image_path).length;

  function open(e: Exercise) {
    setOpenId(openId === e.id ? null : e.id);
    setLink(e.youtube_id ? `https://youtu.be/${e.youtube_id}` : '');
    setCredit(e.video_credit ?? '');
    setCreditImage(e.image_credit ?? '');
    setPropositions(openId === e.id ? [] : proposerImages(e.name_en, e.name_fr));
    setMsg(null);
  }

  async function importer(id: string, p: Proposition) {
    setDepot(true);
    try {
      await importerImageLibre(id, p.url);
      setMsg({ kind: 'ok', text: 'Image enregistrée.' });
      await load();
    } catch {
      setMsg({ kind: 'error', text: "Le dépôt de l'image a échoué. Réessaie." });
    } finally {
      setDepot(false);
    }
  }

  function choisirImage(id: string) {
    cible.current = id;
    champ.current?.click();
  }

  async function deposerImage(fichier: Blob) {
    const id = cible.current;
    cible.current = null;
    if (!id) return;
    // Le crédit est exigé ici, pas en base. La base accepterait null ; l'écran, non.
    // C'est le seul endroit où quelqu'un sait encore d'où vient le fichier, et c'est
    // maintenant ou jamais qu'on l'écrit.
    if (!creditImage.trim()) {
      return setMsg({ kind: 'error', text: "Indique d'où vient l'image avant de la déposer." });
    }
    setDepot(true);
    try {
      await poserImageExercice(id, fichier, creditImage);
      setMsg({ kind: 'ok', text: 'Image enregistrée.' });
      await load();
    } catch {
      setMsg({ kind: 'error', text: "Le dépôt de l'image a échoué. Réessaie." });
    } finally {
      setDepot(false);
    }
  }

  async function enleverImage(id: string) {
    setDepot(true);
    try {
      await retirerImageExercice(id);
      setMsg({ kind: 'ok', text: 'Image retirée.' });
      await load();
    } catch {
      setMsg({ kind: 'error', text: "Le retrait de l'image a échoué. Réessaie." });
    } finally {
      setDepot(false);
    }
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
      {/* Deux compteurs plutôt qu'un : c'est ce qui dit, en ouvrant l'écran, où en est
          le travail d'illustration de la bibliothèque. Sans le second, « 93 sans image »
          est une information que personne ne va chercher. */}
      <Title accent={list ? `${withVideo}/${list.length} avec vidéo · ${withImage} avec image.` : undefined}>Exercices.</Title>
      {/* Le champ de recherche passe en `SearchBox` : meme role, une ligne de moins
          (le libelle « Rechercher » au-dessus disait ce que l'espace reserve dit deja),
          et la loupe le rend reconnaissable sans le lire. */}
      <SearchBox value={search} onChangeText={setSearch} placeholder="squat, gainage, cardio…" />

      {/* Le formulaire « Nouvel exercice » restait deploye en permanence en bas de
          l'ecran, sous toute la bibliotheque. Il se replie derriere l'action d'en-tete :
          on ajoute un exercice de temps en temps, on parcourt la liste tous les jours. */}
      {/* Un seul champ de fichier pour toute la bibliothèque, rendu dans la page plutôt
          que fabriqué au clic : un input détaché du document marche sur Chrome et pas
          partout. `cible` retient quel exercice l'a demandé. Il est posé ici, au niveau
          de l'écran, et non dans la liste : la liste vit dans une branche de ternaire,
          et le champ doit survivre au passage par l'état de chargement. */}
      {Platform.OS === 'web' ? (
        <View style={{ height: 0, overflow: 'hidden' }}>
          <input
            ref={champ}
            type="file"
            accept="image/*"
            onChange={(ev: { target: { files: FileList | null; value: string } }) => {
              const f = ev.target.files?.[0];
              ev.target.value = '';
              if (f) deposerImage(f);
            }}
          />
        </View>
      ) : null}

      <SectionHead
        title="Bibliothèque"
        count={list ? `${filtered.length} ${filtered.length > 1 ? t('exercices') : t('exercice')}` : undefined}
        actionLabel={ajout ? 'Fermer' : 'Ajouter'}
        actionIcon={ajout ? undefined : 'plus'}
        onAction={() => setAjout(!ajout)}
      />
      {ajout ? (
        <Card>
          <Label>Nouvel exercice</Label>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Nom" value={newName} onChangeText={setNewName} placeholder="Clean kettlebell" />
            <Field label="Catégorie" value={newCat} onChangeText={setNewCat} placeholder="Puissance" />
            <Field label="Matériel" value={newEq} onChangeText={setNewEq} placeholder="Kettlebell" />
          </Row>
          <Button title="Ajouter à la bibliothèque" onPress={addExercise} disabled={!newName.trim()} />
        </Card>
      ) : null}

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
                {/* La vignette sert à retrouver un mouvement sans lire son nom. C'est le
                    seul gain réel d'une image fixe dans une liste de 93 lignes : on
                    reconnaît une position d'un coup d'œil, on ne lit pas « Fente
                    bulgare » pour vérifier que c'est bien celle-là. */}
                {urlImageExercice(e.image_path) ? (
                  <Image
                    source={{ uri: urlImageExercice(e.image_path)! }}
                    accessibilityLabel={exName(e)}
                    style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.surfaceRaised }}
                    resizeMode="cover"
                  />
                ) : null}
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{exName(e)}</Text>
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
                  {/* L'image AVANT la vidéo : elle s'affiche tout de suite, là où un
                      lecteur YouTube met une seconde à se poser. Pour qui ouvre une
                      fiche en studio entre deux séries, c'est elle qui répond. */}
                  {urlImageExercice(e.image_path) ? (
                    <View style={{ gap: 6 }}>
                      <Image
                        source={{ uri: urlImageExercice(e.image_path)! }}
                        accessibilityLabel={exName(e)}
                        style={{ width: '100%', height: 200, borderRadius: 12, backgroundColor: colors.surfaceRaised }}
                        resizeMode="cover"
                      />
                      {e.image_credit ? <Body muted>{e.image_credit}</Body> : null}
                    </View>
                  ) : null}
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

                  <Divider />

                  {/* Les images libres AVANT le dépôt manuel, et seulement quand la fiche
                      n'en a pas : c'est le chemin qu'Eric prendra 60 fois sur 93, le
                      dépôt manuel reste pour les mouvements qu'il photographiera lui-même.
                      Rien n'est rattaché automatiquement — une photo de squat collée sur
                      une respiration 90/90 ne se verrait qu'une fois chez le client. */}
                  {!e.image_path && propositions.length > 0 ? (
                    <View style={{ gap: 8 }}>
                      <Label>Images libres de droit</Label>
                      <Body muted>
                        Proposées d'après le nom du mouvement. Clique celle qui correspond, ou ignore-les et
                        dépose la tienne plus bas. Rien n'est enregistré tant que tu n'as pas cliqué.
                      </Body>
                      <Row style={{ gap: 8 }}>
                        {propositions.map((prop) => (
                          <Pressable
                            key={prop.dossier}
                            accessibilityRole="button"
                            accessibilityLabel={`Utiliser l'image « ${prop.nom} »`}
                            disabled={depot}
                            onPress={() => importer(e.id, prop)}
                            style={{ width: 104, gap: 4 }}
                          >
                            <Image
                              source={{ uri: prop.url }}
                              style={{ width: 104, height: 104, borderRadius: 10, backgroundColor: colors.surfaceRaised }}
                              resizeMode="cover"
                            />
                            <Text numberOfLines={2} style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
                              {prop.nom}
                            </Text>
                          </Pressable>
                        ))}
                      </Row>
                      <Body muted>Free Exercise DB · domaine public</Body>
                    </View>
                  ) : null}
                  {!e.image_path && propositions.length === 0 ? (
                    <Body muted>
                      Aucune image libre ne correspond à ce mouvement. C'est attendu pour la mobilité et le
                      conditionnement : dépose la tienne quand tu l'auras.
                    </Body>
                  ) : null}

                  <Field
                    label="D'où vient l'image"
                    value={creditImage}
                    onChangeText={setCreditImage}
                    placeholder="Photo HMT, ou nom de l'auteur et licence"
                  />
                  <Body muted>
                    Ce champ n'est pas une formalité : c'est lui qui dit à quel titre tu as le droit d'afficher
                    cette image. Pour une photo prise au studio, « Photo HMT » suffit.
                  </Body>
                  <Row style={{ gap: 8 }}>
                    <Button
                      title={e.image_path ? "Remplacer l'image" : 'Déposer une image'}
                      icon="photo"
                      variant="secondary"
                      small
                      loading={depot}
                      disabled={depot}
                      onPress={() => choisirImage(e.id)}
                    />
                    {e.image_path ? (
                      <Button title="Retirer l'image" variant="ghost" small disabled={depot} onPress={() => enleverImage(e.id)} />
                    ) : null}
                  </Row>
                  <Notice text={msg?.text ?? null} kind={msg?.kind} />
                </View>
              ) : null}
            </View>
          ))}
        </Card>
      )}

    </Screen>
  );
}
