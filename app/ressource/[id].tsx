import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { RichText } from '../../components/RichText';
import { BackLink, Badge, Body, Button, Card, Label, Notice, Row, Screen, Skeleton, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { dl, t } from '../../lib/i18n';
import { getContent, isPaid, openResourcePdf, RESOURCE_COLS, type Resource } from '../../lib/resources';
import { supabase } from '../../lib/supabase';
import { colors, space } from '../../lib/theme';

export default function RessourceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session, profile } = useAuth();
  const coach = profile?.role === 'coach';
  const [r, setR] = useState<Resource | null | undefined>(undefined);
  const [content, setContent] = useState<{ body: string | null; storage_path: string | null; unlocked: boolean } | null>(null);
  const [request, setRequest] = useState<'requested' | 'granted' | 'declined' | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('resources').select(RESOURCE_COLS).eq('id', id).maybeSingle();
    setR((data as Resource) ?? null);
    setContent(await getContent(id));
    if (session && !coach) {
      const { data: a } = await supabase.from('resource_access').select('status').eq('resource_id', id).eq('client_id', session.user.id).maybeSingle();
      setRequest((a?.status as 'requested' | 'granted' | 'declined') ?? null);
    }
  }, [id, session, coach]);
  useEffect(() => {
    load();
  }, [load]);

  async function paid() {
    if (!session || !r) return;
    setBusy(true);
    const { error } = await supabase.from('resource_access').upsert(
      { resource_id: r.id, client_id: session.user.id, status: 'requested' },
      { onConflict: 'resource_id,client_id', ignoreDuplicates: true }
    );
    if (!error) {
      await supabase.from('messages').insert({
        client_id: session.user.id,
        sender_id: session.user.id,
        kind: 'text',
        body: `💳 ${t("J'ai payé la fiche")} « ${r.title} »${r.price_chf != null ? ` (CHF ${r.price_chf})` : ''}. ${t('Merci de la débloquer.')}`,
      });
    }
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: t("La demande n'a pas pu être envoyée. Réessaie.") });
    setRequest('requested');
    setMsg({ kind: 'ok', text: t('Merci ! Ton coach vérifie le paiement et débloque le dossier. Tu recevras un message.') });
  }

  const unlocked = content?.unlocked ?? false;

  return (
    <Screen>
      <BackLink label="Fiches" onPress={() => router.replace('/ressources')} />
      {r === undefined ? (
        <Skeleton lines={5} />
      ) : r === null ? (
        <Body muted>Cette fiche n'est plus disponible.</Body>
      ) : (
        <>
          <Title size={32}>{r.title}</Title>
          <Row style={{ gap: space.sm }}>
            <Badge label={r.category} />
          </Row>
          {r.summary ? <Body muted>{r.summary}</Body> : null}

          {!unlocked && isPaid(r) ? (
            <Card style={{ borderColor: colors.accent }}>
              <Label>{r.price_chf != null ? `${t('Dossier payant')} · CHF ${Number(r.price_chf).toLocaleString(dl())}` : t('Dossier payant')}</Label>
              {request === 'requested' ? (
                <Body>Paiement signalé. Ton coach vérifie et débloque le dossier très vite.</Body>
              ) : request === 'declined' ? (
                <Body>Le paiement n'a pas pu être confirmé. Écris à ton coach dans Messages.</Body>
              ) : (
                <Body>Accède au dossier complet (texte et PDF) après paiement sur la page sécurisée. Appuie ensuite sur « J’ai payé » pour prévenir ton coach.</Body>
              )}
              {r.pay_url && request !== 'requested' ? <Button title="Payer ce dossier" onPress={() => Linking.openURL(r.pay_url!)} /> : null}
              {request !== 'requested' ? <Button title="J’ai payé" variant="ghost" small loading={busy} onPress={paid} /> : null}
              <Notice text={msg?.text ?? null} kind={msg?.kind} />
            </Card>
          ) : (
            <>
              {content?.storage_path ? <Button title="Lire le dossier complet (PDF)" icon="document" onPress={() => openResourcePdf(content.storage_path!)} /> : null}
              {content?.body ? (
                <Card>
                  <RichText text={content.body} />
                </Card>
              ) : null}
              {r.url ? <Button title="Ouvrir le lien" variant="ghost" onPress={() => Linking.openURL(r.url!)} /> : null}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
