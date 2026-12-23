// Dépôt d'un export Kinvent (PDF) et relecture des tests lus, avant enregistrement.
//
// Rien n'est écrit en base sans qu'Eric ait vu les valeurs. C'est volontaire et ce n'est
// pas négociable : la lecture passe par de la reconnaissance d'images, elle se trompe, et
// une donnée de santé fausse vaut moins que pas de donnée. L'écran propose, le coach signe.

import { createElement, useCallback, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Text } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, typo } from '../lib/theme';
import type { TestLu } from '../lib/kinvent-parse';
import { todayISO } from '../lib/measures';
import { Body, Button, DateField, Field, Label, Notice, Row } from './ui';

type Ligne = TestLu & { garder: boolean; id: string; dateSupposee: boolean };

const nb = (s: string) => (s.trim() === '' ? null : Number(s.replace(',', '.')));

// toISOString() calcule en UTC : entre minuit et 1 h à Genève il renvoie la veille,
// ce qui datait un test de la veille et bloquait la saisie du jour. todayISO lit
// l'heure locale.
const aujourdhui = todayISO;

/**
 * Une date valable, au format que la base attend. Kinvent n'imprime pas toujours la date
 * là où on sait la lire, et une date absente faisait échouer l'enregistrement entier avec
 * un message qui n'indiquait même pas quelle ligne corriger.
 */
function dateValable(s: string | null): boolean {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Le mot qui résume le recoupement, et la couleur qui va avec. */
function verdict(t: TestLu): { texte: string; couleur: string } | null {
  switch (t.controle) {
    case 'confirme':
      return { texte: "Confirmé par l'asymétrie imprimée", couleur: colors.success };
    case 'reconstruit':
      return { texte: "Valeur retrouvée depuis l'asymétrie — à vérifier", couleur: colors.warning };
    case 'virgule':
      return { texte: 'Virgule rétablie — à vérifier', couleur: colors.warning };
    case 'ecart':
      return { texte: "Ne concorde pas avec l'asymétrie imprimée — à vérifier", couleur: colors.danger };
    case 'incomplet':
      return { texte: 'Valeur illisible — à saisir', couleur: colors.danger };
    default:
      return null;
  }
}

export default function KinventImport({ clientId, onEnregistre }: { clientId: string; onEnregistre: () => void }) {
  const [lignes, setLignes] = useState<Ligne[] | null>(null);
  const [etat, setEtat] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);
  const fichier = useRef<{ nom: string; data: ArrayBuffer } | null>(null);

  const traiter = useCallback(async (nom: string, data: ArrayBuffer) => {
    setMsg(null);
    setLignes(null);
    setBusy(true);
    fichier.current = { nom, data };
    try {
      const { lireExportKinvent } = await import('../lib/kinvent-ocr');
      const tests = await lireExportKinvent(data, (a) => {
        setEtat(
          a.etape === 'pdf'
            ? `Préparation des pages… ${a.fait} sur ${a.total}`
            : `Lecture de la page ${a.fait} sur ${a.total}`,
        );
      });
      setEtat(null);
      if (tests.length === 0) {
        setMsg({ kind: 'error', text: "Aucun test reconnu dans ce PDF. Vérifie que c'est bien un export Kinvent." });
      } else {
        setLignes(
          tests.map((t, i) => ({
            ...t,
            // Date non lue : on propose celle du jour plutôt qu'un champ vide. Elle est
            // visible et modifiable, donc le coach la corrige s'il se souvient du jour.
            tested_on: t.tested_on ?? aujourdhui(),
            dateSupposee: t.tested_on == null,
            garder: true,
            id: `${i}`,
          })),
        );
      }
    } catch (e) {
      setEtat(null);
      setMsg({ kind: 'error', text: `La lecture a échoué : ${e instanceof Error ? e.message : 'erreur inconnue'}` });
    } finally {
      setBusy(false);
    }
  }, []);

  // Glisser-déposer : web uniquement. Sur téléphone le coach n'a pas ses PDF Kinvent.
  const zoneWeb =
    Platform.OS === 'web'
      ? {
          onDragOver: (e: unknown) => {
            (e as { preventDefault: () => void }).preventDefault();
            setSurvol(true);
          },
          onDragLeave: () => setSurvol(false),
          onDrop: (e: unknown) => {
            const ev = e as { preventDefault: () => void; dataTransfer?: { files: FileList } };
            ev.preventDefault();
            setSurvol(false);
            const f = ev.dataTransfer?.files?.[0];
            if (!f) return;
            if (!/\.pdf$/i.test(f.name)) return setMsg({ kind: 'error', text: 'Ce fichier n’est pas un PDF.' });
            f.arrayBuffer().then((b) => traiter(f.name, b));
          },
        }
      : {};

  // Le champ de fichier est rendu dans la page, masqué, plutôt que fabriqué au clic.
  // Un input détaché du document marche sur Chrome mais pas partout, et surtout il
  // n'existe nulle part tant qu'on n'a pas cliqué : impossible à vérifier autrement
  // qu'à la main.
  const champ = useRef<HTMLInputElement | null>(null);
  function choisir() {
    champ.current?.click();
  }

  function modifier(id: string, champ: 'gauche' | 'droite' | 'seule', texte: string) {
    setLignes((ls) =>
      (ls ?? []).map((l) => (l.id === id ? { ...l, [champ]: { valeur: nb(texte), doute: null } } : l)),
    );
  }
  function modifierDate(id: string, texte: string) {
    setLignes((ls) => (ls ?? []).map((l) => (l.id === id ? { ...l, tested_on: texte, dateSupposee: false } : l)));
  }

  async function enregistrer() {
    const garder = (lignes ?? []).filter((l) => l.garder);
    if (garder.length === 0) return;

    const mauvaises = garder.filter((l) => !dateValable(l.tested_on));
    if (mauvaises.length > 0) {
      return setMsg({
        kind: 'error',
        text: `Date à corriger au format AAAA-MM-JJ : ${mauvaises.map((l) => l.test_type).join(', ')}.`,
      });
    }

    setBusy(true);
    setMsg(null);

    // Le PDF est déposé une seule fois et rattaché à tous les tests qu'il contient.
    let document_id: string | null = null;
    if (fichier.current) {
      const chemin = `${clientId}/kinvent-${Date.now()}.pdf`;
      const up = await supabase.storage
        .from('documents')
        .upload(chemin, fichier.current.data, { contentType: 'application/pdf' });
      if (!up.error) {
        const { data: doc } = await supabase
          .from('documents')
          .insert({ client_id: clientId, title: `Kinvent · ${fichier.current.nom}`, kind: 'kinvent', storage_path: chemin })
          .select('id')
          .single();
        document_id = doc?.id ?? null;
      }
    }

    const { error } = await supabase.from('kinvent_tests').insert(
      garder.map((l) => ({
        client_id: clientId,
        tested_on: l.tested_on,
        test_type: l.test_type,
        metric: l.metric,
        unit: l.unit,
        left_value: l.bilateral ? l.gauche.valeur : null,
        right_value: l.bilateral ? l.droite.valeur : null,
        value: l.bilateral ? null : l.seule.valeur,
        notes: `Lu dans l'export Kinvent, page ${l.page}`,
        document_id,
      })),
    );
    setBusy(false);
    // Le message de la base est affiché tel quel. Un message maison qui devine la cause
    // envoie le coach corriger ce qui n'est pas en cause : c'est arrivé, avec les dates.
    if (error) return setMsg({ kind: 'error', text: `L'enregistrement a échoué : ${error.message}` });
    setLignes(null);
    fichier.current = null;
    setMsg({ kind: 'ok', text: `${garder.length} mesure${garder.length > 1 ? 's' : ''} enregistrée${garder.length > 1 ? 's' : ''}.` });
    onEnregistre();
  }

  if (Platform.OS !== 'web') return null;

  const retenus = (lignes ?? []).filter((l) => l.garder).length;

  return (
    <View style={{ gap: 12 }}>
      {!lignes ? (
        <View
          {...zoneWeb}
          style={{
            borderWidth: 2,
            borderStyle: 'dashed',
            borderColor: survol ? colors.accent : colors.line,
            backgroundColor: survol ? colors.tintNeutral : 'transparent',
            borderRadius: radius.card,
            padding: 20,
            gap: 10,
            alignItems: 'center',
          }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.body, textAlign: 'center' }}>
            Glisse ici l’export Kinvent en PDF
          </Text>
          <Body muted>
            Les tests se remplissent tout seuls. Le PDF est lu sur ton Mac : il ne part sur aucun serveur.
          </Body>
          <Button title="Choisir un fichier" variant="ghost" small onPress={choisir} disabled={busy} />
          {createElement('input', {
            ref: champ,
            type: 'file',
            accept: 'application/pdf',
            'aria-label': 'Export Kinvent en PDF',
            style: { position: 'absolute', width: 1, height: 1, opacity: 0 },
            onChange: (e: { target: { files: FileList | null } }) => {
              const f = e.target.files?.[0];
              if (f) f.arrayBuffer().then((b) => traiter(f.name, b));
            },
          })}
          {busy ? <Body muted>{etat ?? 'Lecture en cours…'}</Body> : null}
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Label>{`${lignes.length} mesure${lignes.length > 1 ? 's' : ''} lue${lignes.length > 1 ? 's' : ''} — relis avant d’enregistrer`}</Label>
          <Row style={{ justifyContent: 'flex-end' }}>
            <Button
              title={retenus === lignes.length ? 'Tout décocher' : 'Tout cocher'}
              variant="ghost"
              small
              onPress={() => {
                const cocher = retenus !== lignes.length;
                setLignes((ls) => (ls ?? []).map((x) => ({ ...x, garder: cocher })));
              }}
            />
          </Row>
          {lignes.map((l, i) => {
            const v = verdict(l);
            // Un export tient en 25 mesures réparties sur 5 ou 6 tests. Sans séparateur,
            // la relecture est un mur. Le nom du test n'est donc écrit qu'une fois, en
            // tête de son groupe, et les lignes en dessous ne portent que leur mesure.
            const nouveauTest = i === 0 || lignes[i - 1].test_type !== l.test_type;
            return (
              <View key={`g${l.id}`} style={{ gap: 8 }}>
              {nouveauTest ? (
                <Text
                  style={{
                    fontFamily: fonts.bodyBold, fontWeight: '600',
                    color: colors.text,
                    ...typo.body,
                    marginTop: i === 0 ? 0 : 10,
                  }}
                >
                  {l.test_type}
                </Text>
              ) : null}
              <View
                key={l.id}
                style={{
                  padding: 12,
                  borderRadius: radius.card,
                  backgroundColor: colors.surface2,
                  borderLeftWidth: 4,
                  borderLeftColor: v?.couleur ?? colors.line,
                  gap: 8,
                  opacity: l.garder ? 1 : 0.45,
                }}
              >
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.body, flex: 1 }}>
                    {l.metric || l.test_type}
                  </Text>
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: l.garder }}
                    accessibilityLabel={`Enregistrer ce test : ${l.test_type}`}
                    onPress={() => setLignes((ls) => (ls ?? []).map((x) => (x.id === l.id ? { ...x, garder: !x.garder } : x)))}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
                  >
                    <Text style={{ color: l.garder ? colors.accent : colors.muted, ...typo.caption, fontFamily: fonts.bodyBold, fontWeight: '600' }}>
                      {l.garder ? '✓ à enregistrer' : 'ignoré'}
                    </Text>
                  </Pressable>
                </Row>
                {v ? <Text style={{ color: v.couleur, ...typo.caption, fontFamily: fonts.body }}>{v.texte}</Text> : null}
                <Row style={{ alignItems: 'flex-end' }}>
                  <DateField label="Date" value={l.tested_on ?? ''} onChange={(t) => modifierDate(l.id, t)} max={aujourdhui()} />
                  {l.bilateral ? (
                    <>
                      <Field
                        label={`Gauche${l.unit ? ` (${l.unit})` : ''}`}
                        value={l.gauche.valeur == null ? '' : String(l.gauche.valeur)}
                        onChangeText={(t) => modifier(l.id, 'gauche', t)}
                        keyboardType="decimal-pad"
                      />
                      <Field
                        label={`Droite${l.unit ? ` (${l.unit})` : ''}`}
                        value={l.droite.valeur == null ? '' : String(l.droite.valeur)}
                        onChangeText={(t) => modifier(l.id, 'droite', t)}
                        keyboardType="decimal-pad"
                      />
                    </>
                  ) : (
                    <Field
                      label={`Valeur${l.unit ? ` (${l.unit})` : ''}`}
                      value={l.seule.valeur == null ? '' : String(l.seule.valeur)}
                      onChangeText={(t) => modifier(l.id, 'seule', t)}
                      keyboardType="decimal-pad"
                    />
                  )}
                </Row>
                {l.nomDeduit ? (
                  <Text style={{ color: colors.warning, ...typo.caption, fontFamily: fonts.body }}>
                    Nom de mesure déduit de la phrase — vérifie qu'il te parle
                  </Text>
                ) : null}
                {l.dateSupposee ? (
                  <Text style={{ color: colors.warning, ...typo.caption, fontFamily: fonts.body }}>
                    Date non lue dans le PDF — celle du jour est proposée, corrige-la si besoin
                  </Text>
                ) : null}
                <Body muted>
                  Page {l.page} de l’export
                  {l.source === 'texte' ? ' · lu dans le texte de synthèse' : ''}
                  {l.asym_lue != null ? ` · asymétrie imprimée ${l.asym_lue} %` : ''}
                </Body>
              </View>
              </View>
            );
          })}
          <Row>
            <View style={{ flexGrow: 1 }}>
              <Button
                title={`Enregistrer ${retenus} mesure${retenus > 1 ? 's' : ''}`}
                onPress={enregistrer}
                loading={busy}
                disabled={retenus === 0}
              />
            </View>
            <Button title="Tout annuler" variant="ghost" onPress={() => setLignes(null)} />
          </Row>
        </View>
      )}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />
    </View>
  );
}
