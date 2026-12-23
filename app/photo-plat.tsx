// Photographier son assiette, et obtenir ses calories.
//
// Trois temps, et ils ne se mélangent pas : on choisit la photo, on attend
// l'analyse, on relit et on corrige avant d'enregistrer. Le troisième n'est pas
// un luxe : une estimation faite sur une image EST une estimation, et le journal
// doit porter ce que la personne a validé, pas ce que la machine a deviné. Tous
// les chiffres sont donc modifiables, et la remarque du modèle est affichée telle
// quelle plutôt que résumée.
//
// Le fichier est réduit AVANT l'envoi, pour trois raisons qui vont dans le même
// sens : une photo de téléphone pèse 4 à 6 Mo et le dépôt échouerait sur un
// réseau de studio, le coût de l'analyse se compte en pixels, et au-delà de 1024
// px de côté le modèle ne reconnaît rien de plus.
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { BackLink, Badge, Body, Button, Card, Chip, Field, Label, Notice, Row, Screen, Title } from '../components/ui';
import { useAuth } from '../lib/auth';
import { Text, useLang } from '../lib/i18n';
import { reduireImage } from '../lib/images';
import { MEALS, type Meal } from '../lib/mealplan';
import { supabase } from '../lib/supabase';
import { colors, fonts, space } from '../lib/theme';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Le repas que l'heure rend le plus probable. Un repas photographié l'est presque
 *  toujours au moment où on le mange ; proposer « petit-déjeuner » à 20 h ferait
 *  corriger tout le monde à chaque fois. */
function repasProbable(): Meal {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 11) return 'snack';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack_pm';
  return 'dinner';
}

type Aliment = { nom: string; grammes: number };
type Estimation = {
  est_un_plat: boolean;
  plat: string;
  aliments: Aliment[];
  kcal: number;
  proteines_g: number;
  glucides_g: number;
  lipides_g: number;
  confiance: 'haute' | 'moyenne' | 'basse';
  remarque: string;
};

const ERREURS: Record<string, string> = {
  quota_atteint: "Tu as atteint la limite de photos pour aujourd'hui. Saisis ce repas à la main, ou reviens demain.",
  trop_de_demandes: "Le service est surchargé en ce moment. Réessaie dans une minute.",
  cle_absente: "L'analyse de photo n'est pas encore activée. Préviens Eric.",
  refus: "L'analyse a été refusée pour cette image. Prends-en une autre, ou saisis le repas à la main.",
  format_non_supporte: "Ce format d'image n'est pas pris en charge. Utilise une photo JPEG ou PNG.",
  photo_vide: "La photo est arrivée vide. Reprends-la.",
};
const messageErreur = (code: string | undefined) =>
  (code && ERREURS[code]) || "L'analyse n'a pas abouti. Réessaie, ou saisis le repas à la main.";

const MOT_CONFIANCE: Record<Estimation['confiance'], string> = {
  haute: 'Estimation plutôt sûre',
  moyenne: 'Estimation approximative',
  basse: 'Estimation très approximative',
};

export default function PhotoPlat() {
  const { session } = useAuth();
  const { lang } = useLang();
  const router = useRouter();
  const uid = session?.user.id;

  const [etape, setEtape] = useState<'choix' | 'analyse' | 'relecture'>('choix');
  const [apercu, setApercu] = useState<string | null>(null);
  const [chemin, setChemin] = useState<string | null>(null);
  const [est, setEst] = useState<Estimation | null>(null);
  const [repas, setRepas] = useState<Meal>(repasProbable());
  const [restantes, setRestantes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Les champs corrigeables sont tenus en texte, pas en nombre : un champ numérique
  // qui se vide pendant la frappe vaut NaN, et « 0 » apparaîtrait sous les doigts
  // de quelqu'un qui efface pour retaper.
  const [champs, setChamps] = useState({ plat: '', kcal: '', p: '', c: '', f: '' });

  const champ = useRef<HTMLInputElement | null>(null);

  function choisir() {
    champ.current?.click();
  }

  async function traiter(fichier: Blob) {
    if (!uid) return;
    setMsg(null);
    setBusy(true);
    setEtape('analyse');
    let pose: string | null = null;
    try {
      const { data: reduit, ext } = await reduireImage(fichier);
      setApercu(URL.createObjectURL(reduit));

      pose = `${uid}/${Date.now()}.${ext}`;
      const up = await supabase.storage.from('meal-photos').upload(pose, reduit, {
        contentType: ext === 'jpg' ? 'image/jpeg' : fichier.type || 'image/jpeg',
        upsert: false,
      });
      if (up.error) throw new Error('depot');
      setChemin(pose);

      // La langue part avec la requete : le nom du plat et la remarque viennent du
      // modele, pas du dictionnaire, donc rien ne les traduirait apres coup.
      const { data, error } = await supabase.functions.invoke('analyse-plat', { body: { path: pose, langue: lang } });
      // `invoke` ne lit pas le corps d'une réponse en erreur : le code précis de la
      // fonction (quota_atteint, refus...) n'arrive que par `data.error` quand elle
      // répond 200. Les deux chemins sont donc à traiter.
      const code = (data as { error?: string } | null)?.error;
      if (error || code || !(data as { ok?: boolean } | null)?.ok) {
        // La photo n'a servi à rien : on ne la garde pas.
        await supabase.storage.from('meal-photos').remove([pose]);
        setChemin(null);
        setEtape('choix');
        setMsg({ kind: 'error', text: messageErreur(code) });
        return;
      }

      const e = (data as { estimation: Estimation }).estimation;
      if (!e.est_un_plat) {
        await supabase.storage.from('meal-photos').remove([pose]);
        setChemin(null);
        setEtape('choix');
        setMsg({ kind: 'error', text: e.remarque || "Cette photo ne montre pas de nourriture." });
        return;
      }

      setEst(e);
      setRestantes((data as { restantes?: number }).restantes ?? null);
      setChamps({
        plat: e.plat,
        kcal: String(Math.round(e.kcal)),
        p: String(Math.round(e.proteines_g)),
        c: String(Math.round(e.glucides_g)),
        f: String(Math.round(e.lipides_g)),
      });
      setEtape('relecture');
    } catch {
      if (pose) await supabase.storage.from('meal-photos').remove([pose]);
      setChemin(null);
      setEtape('choix');
      setMsg({ kind: 'error', text: "L'envoi de la photo a échoué. Vérifie ta connexion et réessaie." });
    } finally {
      setBusy(false);
    }
  }

  const nb = (s: string) => {
    const v = Number(s.replace(',', '.'));
    return Number.isFinite(v) && v >= 0 ? v : null;
  };
  const platValide = champs.plat.trim().length > 0;
  const kcalValide = nb(champs.kcal) != null;

  async function enregistrer() {
    if (!uid || !est || !chemin || !platValide || !kcalValide) return;
    setBusy(true);
    const { error } = await supabase.from('food_entries').insert({
      client_id: uid,
      eaten_on: iso(new Date()),
      meal: repas,
      name: champs.plat.trim(),
      grams: est.aliments.reduce((s, a) => s + (a.grammes || 0), 0) || null,
      kcal: nb(champs.kcal),
      protein_g: nb(champs.p),
      carbs_g: nb(champs.c),
      fat_g: nb(champs.f),
      photo_path: chemin,
      source: 'photo',
      // Ce que le modèle a cru voir. Ça ne sert à aucun calcul, ça sert à relire.
      detail: { aliments: est.aliments, confiance: est.confiance, remarque: est.remarque },
    });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: "L'enregistrement n'a pas fonctionné. Réessaie." });
    router.replace('/nutrition');
  }

  async function annuler() {
    if (chemin) await supabase.storage.from('meal-photos').remove([chemin]);
    setChemin(null);
    setEst(null);
    setApercu(null);
    setEtape('choix');
    setMsg(null);
  }

  return (
    <Screen>
      <BackLink label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/nutrition'))} />
      <Title accent="En une photo.">Les calories de mon plat.</Title>

      {/* Le champ de fichier est rendu dans la page, masqué, plutôt que fabriqué au
          clic : un input détaché du document marche sur Chrome mais pas partout.
          `capture="environment"` ouvre directement l'appareil photo arrière du
          téléphone, ce qui est le geste attendu ; sur ordinateur, l'attribut est
          ignoré et le sélecteur de fichiers s'ouvre normalement. */}
      {Platform.OS === 'web' && (
        <View style={{ height: 0, overflow: 'hidden' }}>
          <input
            ref={champ}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e: { target: { files: FileList | null; value: string } }) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) traiter(f);
            }}
          />
        </View>
      )}

      {msg && <Notice kind={msg.kind} text={msg.text} />}

      {etape === 'choix' && (
        <Card>
          <Label>Photographie ton assiette</Label>
          <Body muted>
            Prends la photo d'en haut, l'assiette entière dans le cadre, avec les couverts ou le verre
            visibles : c'est ce qui permet de juger les quantités. Tu pourras corriger les chiffres avant
            de les enregistrer.
          </Body>
          <Button title="Prendre une photo" icon="photo" onPress={choisir} disabled={busy} />
          <Body muted>
            Les calories sont estimées à partir de l'image, pas mesurées. Pour un plat composé ou une
            sauce, compte un écart. Rien n'est enregistré tant que tu n'as pas validé.
          </Body>
        </Card>
      )}

      {etape === 'analyse' && (
        <Card>
          <Label>Analyse en cours</Label>
          {apercu && (
            <Image
              source={{ uri: apercu }}
              style={{ width: '100%', height: 220, borderRadius: 12, backgroundColor: colors.surfaceRaised }}
              resizeMode="cover"
            />
          )}
          <Body muted>On regarde ton assiette. Une dizaine de secondes.</Body>
        </Card>
      )}

      {etape === 'relecture' && est && (
        <>
          <Card>
            {apercu && (
              <Image
                source={{ uri: apercu }}
                style={{ width: '100%', height: 220, borderRadius: 12, backgroundColor: colors.surfaceRaised }}
                resizeMode="cover"
              />
            )}
            {/* Deux etats, pas deux pastilles de choix : ces badges disent quelque
                chose, ils ne se cliquent pas. Une confiance basse se signale en
                « warn » — c'est l'information la plus utile de l'ecran. */}
            <Row style={{ gap: 8 }}>
              <Badge label={MOT_CONFIANCE[est.confiance]} kind={est.confiance === 'basse' ? 'warn' : 'neutral'} />
              {restantes != null && <Badge label={`${restantes} photos restantes aujourd'hui`} />}
            </Row>
            {est.remarque ? <Body muted>{est.remarque}</Body> : null}
          </Card>

          <Card>
            <Label>Ce qui a été reconnu</Label>
            {est.aliments.length === 0 ? (
              <Body muted>Aucun aliment n'a pu être nommé séparément.</Body>
            ) : (
              est.aliments.map((a, i) => (
                <Row key={`${a.nom}-${i}`} style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16, flexShrink: 1 }}>{a.nom}</Text>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.muted, fontSize: 16 }}>
                    {Math.round(a.grammes)} g
                  </Text>
                </Row>
              ))
            )}
            <Body muted>
              Ces quantités expliquent le chiffre, elles ne le calculent pas. Si l'une d'elles est loin de la
              réalité, corrige directement les valeurs ci-dessous.
            </Body>
          </Card>

          <Card>
            <Label>À enregistrer</Label>
            <Field label="Nom du plat" value={champs.plat} onChangeText={(v) => setChamps((c) => ({ ...c, plat: v }))} />
            <Row style={{ gap: space.sm }}>
              <Field
                label="Calories (kcal)"
                value={champs.kcal}
                onChangeText={(v) => setChamps((c) => ({ ...c, kcal: v }))}
                keyboardType="numeric"
                inputMode="numeric"
              />
              <Field
                label="Protéines (g)"
                value={champs.p}
                onChangeText={(v) => setChamps((c) => ({ ...c, p: v }))}
                keyboardType="numeric"
                inputMode="numeric"
              />
            </Row>
            <Row style={{ gap: space.sm }}>
              <Field
                label="Glucides (g)"
                value={champs.c}
                onChangeText={(v) => setChamps((c) => ({ ...c, c: v }))}
                keyboardType="numeric"
                inputMode="numeric"
              />
              <Field
                label="Lipides (g)"
                value={champs.f}
                onChangeText={(v) => setChamps((c) => ({ ...c, f: v }))}
                keyboardType="numeric"
                inputMode="numeric"
              />
            </Row>

            <Label>Quel repas ?</Label>
            <Row style={{ gap: 8 }}>
              {MEALS.map((m) => (
                <Chip key={m.key} label={m.label} active={repas === m.key} onPress={() => setRepas(m.key)} />
              ))}
            </Row>

            {!platValide && <Body muted>Donne un nom au plat pour pouvoir l'enregistrer.</Body>}
            {!kcalValide && <Body muted>Les calories doivent être un nombre.</Body>}

            <Row style={{ gap: 8 }}>
              <Button
                title="Enregistrer dans mon journal"
                onPress={enregistrer}
                loading={busy}
                disabled={busy || !platValide || !kcalValide}
              />
              <Button title="Annuler" variant="ghost" onPress={annuler} disabled={busy} />
            </Row>
          </Card>
        </>
      )}
    </Screen>
  );
}
