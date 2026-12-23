import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, TextInput, dl , t} from '../lib/i18n';
import { FormField } from '../components/FormFields';
import { BackLink, Body, Button, Card, Label, Notice, ProgressBar, Row, Screen, Skeleton, Title } from '../components/ui';
import { COACH_SECTION, progress, redFlags, SECTIONS, type Answers, type Section } from '../lib/anamnese';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';

type Row = {
  client_id: string;
  data: Answers;
  status: 'draft' | 'submitted';
  consent_internal: boolean;
  consent_marketing: boolean;
  signed_name: string | null;
  signed_at: string | null;
  submitted_at: string | null;
};

export default function Anamnese() {
  const { profile, session } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ client?: string }>();
  const isCoach = profile?.role === 'coach';
  const clientId = isCoach ? params.client : session?.user.id;

  const [row, setRow] = useState<Row | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [coachNotes, setCoachNotes] = useState<Answers>({});
  const [open, setOpen] = useState<string | null>(SECTIONS[0].key);
  const [consentInternal, setConsentInternal] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [signedName, setSignedName] = useState('');
  const [clientName, setClientName] = useState('');
  const [approved, setApproved] = useState<boolean | null>(null);
  const [approving, setApproving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  useEffect(() => {
    if (!clientId) return;
    (async () => {
      const { data } = await supabase.from('anamneses').select('*').eq('client_id', clientId).maybeSingle();
      const r = (data as Row) ?? {
        client_id: clientId,
        data: {},
        status: 'draft',
        consent_internal: false,
        consent_marketing: false,
        signed_name: null,
        signed_at: null,
        submitted_at: null,
      };
      setRow(r);
      setAnswers(r.data ?? {});
      setConsentInternal(r.consent_internal);
      setConsentMarketing(r.consent_marketing);
      setSignedName(r.signed_name ?? '');
      const { data: p } = await supabase.from('profiles').select('full_name, email, approved').eq('id', clientId).single();
      setClientName(p?.full_name ?? p?.email ?? '');
      setApproved(p?.approved ?? null);
      if (!data && p?.full_name && !isCoach) {
        const [first, ...rest] = p.full_name.split(' ');
        setAnswers((a) => ({ first_name: first, last_name: rest.join(' '), email: p.email ?? '', ...a }));
      }
      if (isCoach) {
        const { data: n } = await supabase.from('anamnesis_coach_notes').select('data').eq('client_id', clientId).maybeSingle();
        setCoachNotes((n?.data as Answers) ?? {});
      }
    })();
  }, [clientId, isCoach]);

  async function setAccess(on: boolean) {
    if (!clientId || !session) return;
    setApproving(true);
    const { error } = await supabase.from('profiles').update({ approved: on, approved_at: on ? new Date().toISOString() : null }).eq('id', clientId);
    if (!error && on) {
      await supabase.from('messages').insert({
        client_id: clientId,
        sender_id: session.user.id,
        kind: 'text',
        body: t('✅ Ton anamnèse est validée ! Toutes les fonctions de l’app sont maintenant débloquées : séances, nutrition, progrès, réservations et fiches. On commence ?'),
      });
    }
    setApproving(false);
    if (error) return setMsg({ text: t('La validation n’a pas fonctionné. Réessaie.'), kind: 'error' });
    setApproved(on);
    setMsg({ text: on ? t('Anamnèse validée : l’app est débloquée pour ce client, il a reçu un message.') : t('Accès retiré : le client voit de nouveau l’écran d’attente.'), kind: 'ok' });
  }

  const set = (k: string, v: Answers[string]) => setAnswers((a) => ({ ...a, [k]: v }));
  const setNote = (k: string, v: Answers[string]) => setCoachNotes((a) => ({ ...a, [k]: v }));

  async function save(submit = false) {
    if (!clientId) return;
    setBusy(true);
    setMsg(null);
    const now = new Date().toISOString();
    const payload: Partial<Row> & { client_id: string; updated_at: string } = {
      client_id: clientId,
      data: answers,
      consent_internal: consentInternal,
      consent_marketing: consentMarketing,
      updated_at: now,
    };
    if (submit) {
      Object.assign(payload, { status: 'submitted', signed_name: signedName.trim(), signed_at: now, submitted_at: now });
    }
    const { error } = await supabase.from('anamneses').upsert(payload);
    if (!error && isCoach) {
      await supabase.from('anamnesis_coach_notes').upsert({ client_id: clientId, data: coachNotes, updated_at: now });
    }
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: "L'enregistrement a échoué. Vérifie ta connexion et réessaie." });
    if (submit) {
      setRow((r) => (r ? { ...r, status: 'submitted', signed_name: signedName.trim(), signed_at: now, submitted_at: now } : r));
      setMsg({ kind: 'ok', text: 'Merci ! Ton anamnèse a été envoyée à ton coach.' });
    } else setMsg({ kind: 'ok', text: 'Enregistré.' });
  }

  if (!row) return <Screen wide><Card><Skeleton lines={7} /></Card></Screen>;
  const flags = redFlags(answers);
  const pct = progress(answers);
  const canSubmit = consentInternal && signedName.trim().length > 2;

  const renderSection = (s: Section, values: Answers, setter: typeof set, coach = false) => {
    const isOpen = open === s.key;
    return (
      <Card key={s.key} style={coach ? { borderColor: colors.accent } : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isOpen }}
          onPress={() => setOpen(isOpen ? null : s.key)}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}
        >
          <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: coach ? colors.accent : colors.text, fontSize: 19, flex: 1 }}>{s.title}</Text>
          <Text style={{ color: colors.muted, fontSize: 18 }}>{isOpen ? '−' : '+'}</Text>
        </Pressable>
        {isOpen ? (
          <>
            {s.hint ? <Body muted>{s.hint}</Body> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
              {s.fields.map((f) => (
                <FormField key={f.key} f={f} a={values} set={setter} />
              ))}
            </View>
          </>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen wide>
      <BackLink label={isCoach ? 'Fiche client' : 'Accueil'} onPress={() => router.replace(isCoach ? `/client/${clientId}` : '/')} />
      <View style={{ gap: 6 }}>
        <Title accent={isCoach ? clientName : 'Bilan initial.'}>Anamnèse.</Title>
        <Body muted>
          {row.status === 'submitted'
            ? `Envoyée le ${new Date(row.submitted_at!).toLocaleDateString(dl())}${row.signed_name ? ` · signée par ${row.signed_name}` : ''}`
            : isCoach
              ? 'Pas encore envoyée par le client.'
              : 'Prends 10 à 15 minutes pour répondre. Tes réponses sont enregistrées au fur et à mesure et restent confidentielles.'}
        </Body>
        <ProgressBar pct={pct} />
      </View>

      {isCoach && approved !== null ? (
        <Card style={{ borderColor: approved ? colors.success : colors.accent }}>
          <Label>Accès à l'app</Label>
          {approved ? (
            <>
              <Body>✓ Anamnèse validée : toutes les fonctions sont débloquées pour ce client.</Body>
              <Button title="Retirer l'accès" variant="ghost" small loading={approving} onPress={() => setAccess(false)} />
            </>
          ) : row.status === 'submitted' ? (
            <>
              <Body>Le client a envoyé son anamnèse. Relis-la (et complète la partie coach si besoin), puis valide pour lui débloquer l'app.</Body>
              <Button title="Valider l'anamnèse et débloquer l'app" loading={approving} onPress={() => setAccess(true)} />
            </>
          ) : (
            <>
              <Body muted>En attente : le client n'a pas encore envoyé son anamnèse. Il n'a accès qu'à l'accueil, aux messages et au paiement.</Body>
              <Button title="Débloquer quand même" variant="ghost" small loading={approving} onPress={() => setAccess(true)} />
            </>
          )}
        </Card>
      ) : null}

      {isCoach && flags.length > 0 ? (
        <Card style={{ borderColor: colors.danger }}>
          <Label>Points de vigilance santé</Label>
          {flags.map((f) => (
            <Body key={f} style={{ color: colors.danger }}>
              • {f}
            </Body>
          ))}
          <Body muted>Pense à demander un avis médical si nécessaire avant de démarrer.</Body>
        </Card>
      ) : null}

      {SECTIONS.map((s) => renderSection(s, answers, set))}
      {isCoach ? renderSection(COACH_SECTION, coachNotes, setNote, true) : null}

      {!isCoach ? (
        <Card>
          <Label>13. Consentement</Label>
          <Body>
            Je certifie l’exactitude des informations fournies et m’engage à informer HMT de tout changement de mon état de santé. Je reconnais avoir été informé(e) que l’activité physique comporte des risques et que HMT peut demander un avis médical préalable. J’accepte que mes données soient traitées de manière confidentielle par l’équipe HMT, conformément à la loi suisse sur la protection des données (nLPD), uniquement dans le cadre de mon suivi.
          </Body>
          <Check label="J'accepte les conditions ci-dessus et l'utilisation de photos/vidéos de suivi (usage interne)" on={consentInternal} onPress={() => setConsentInternal(!consentInternal)} />
          <Check label="J'accepte l'usage de mes photos/vidéos à des fins marketing (facultatif)" on={consentMarketing} onPress={() => setConsentMarketing(!consentMarketing)} />
          <View style={{ gap: 6 }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>Signature : tape ton prénom et ton nom</Text>
            <TextInput
              accessibilityLabel="Signature : prénom et nom"
              value={signedName}
              onChangeText={setSignedName}
              placeholder="Prénom Nom"
              placeholderTextColor={colors.muted}
              style={{ height: 48, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface2, color: colors.text, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 16 }}
            />
          </View>
          <Button
            title={row.status === 'submitted' ? 'Mettre à jour et renvoyer' : 'Envoyer à mon coach'}
            onPress={() => save(true)}
            loading={busy}
            disabled={!canSubmit}
          />
        </Card>
      ) : row.status === 'submitted' ? (
        <Card>
          <Label>13. Consentement</Label>
          <Body>Conditions et usage interne des photos/vidéos : {t(row.consent_internal ? 'accepté' : 'non accepté')}</Body>
          <Body>Usage marketing : {t(row.consent_marketing ? 'accepté' : 'refusé')}</Body>
          <Body muted>
            Signé par {row.signed_name} le {new Date(row.signed_at!).toLocaleString(dl())}
          </Body>
        </Card>
      ) : null}

      <Notice text={msg?.text ?? null} kind={msg?.kind} />
      <Row>
        <View style={{ flexGrow: 1 }}>
          <Button title={isCoach ? 'Enregistrer' : 'Enregistrer le brouillon'} variant="secondary" onPress={() => save(false)} loading={busy} />
        </View>
      </Row>
    </Screen>
  );
}

function Check({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 44 }}>
      <View
        style={{
          width: 26,
          height: 26,
          borderRadius: 6,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: on ? colors.accent : 'transparent',
          borderWidth: on ? 0 : 2,
          borderColor: colors.muted,
        }}
      >
        <Text style={{ color: colors.onAccent, fontFamily: fonts.bodyBold, fontWeight: '600' }}>{on ? '✓' : ''}</Text>
      </View>
      <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 17, flex: 1 }}>{label}</Text>
    </Pressable>
  );
}
