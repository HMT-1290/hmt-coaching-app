import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../lib/auth';
import { Text } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Icon } from './Icon';
import { Body, Button, Card, Label, Screen, Title } from './ui';

/** Le client a accès à toutes les fonctions une fois son anamnèse validée par le coach. */
export function useUnlocked() {
  const { profile } = useAuth();
  return profile?.role === 'coach' || profile?.approved !== false;
}

/** État de l'anamnèse du client connecté : null = pas commencée, 'draft' ou 'submitted'. */
export function useAnamneseStatus() {
  const { session } = useAuth();
  const [status, setStatus] = useState<'draft' | 'submitted' | null | undefined>(undefined);
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      supabase
        .from('anamneses')
        .select('status')
        .eq('client_id', session.user.id)
        .maybeSingle()
        .then(({ data }) => setStatus((data?.status as 'draft' | 'submitted') ?? null));
    }, [session])
  );
  return status;
}

/** Carte d'explication : anamnèse à compléter ou en attente de validation. */
export function LockedCard() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const status = useAnamneseStatus();
  const [checking, setChecking] = useState(false);
  const sent = status === 'submitted';

  return (
    <Card style={{ borderColor: colors.accent }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Icon name={sent ? 'attente' : 'verrou'} color={colors.accent} size={22} />
        <Label>{sent ? 'Anamnèse en cours de validation' : 'Étape 1 · ton anamnèse'}</Label>
      </View>
      <Body>
        {sent
          ? 'Merci ! Ton coach relit ton anamnèse. Dès qu’il l’a validée, toutes les fonctions de l’app se débloquent : séances, nutrition, progrès, réservations et fiches. Tu recevras une notification.'
          : 'Complète ton anamnèse (santé, objectifs, habitudes, 10 à 15 minutes). Ton coach la valide, puis toutes les fonctions de l’app se débloquent.'}
      </Body>
      {sent ? (
        <Button
          title="Vérifier"
          variant="ghost"
          small
          loading={checking}
          onPress={async () => {
            setChecking(true);
            await refreshProfile();
            setChecking(false);
          }}
        />
      ) : (
        <Button title="Compléter mon anamnèse" onPress={() => router.push('/anamnese')} />
      )}
      <Body muted>En attendant, tu peux écrire à ton coach dans l’onglet Messages.</Body>
    </Card>
  );
}

/** Écran affiché à la place d'une fonction verrouillée. */
export function LockedScreen({ title }: { title: string }) {
  return (
    <Screen>
      <Title>{title}</Title>
      <LockedCard />
    </Screen>
  );
}

/** Enveloppe une page : contenu complet si débloqué, sinon écran d'attente. */
export function withUnlock<P extends object>(Inner: (p: P) => React.ReactElement | null, title: string) {
  return function Gated(props: P) {
    const ok = useUnlocked();
    return ok ? <Inner {...props} /> : <LockedScreen title={title} />;
  };
}
