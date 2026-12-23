import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { LangSwitch } from '../../components/LangSwitch';
import { Body, Button, Card, Notice, Screen, Title } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { Text, t } from '../../lib/i18n';
import { TERMS_VERSION } from '../../lib/legal';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

function Check({ on, onPress, children }: { on: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', paddingVertical: 6 }}>
      <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: on ? colors.accent : colors.muted, backgroundColor: on ? colors.accent : 'transparent', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
        {on ? <Text style={{ color: colors.onAccent, fontFamily: fonts.bodyBold, fontWeight: '600' }}>✓</Text> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

// Écran bloquant : le client accepte les CGV et la politique de confidentialité (et le traitement de ses données de santé).
export default function Accepter() {
  const router = useRouter();
  const { refreshProfile, signOut } = useAuth();
  const [cgv, setCgv] = useState(false);
  const [health, setHealth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setErr(null);
    const { error } = await supabase.rpc('accept_terms', { p_version: TERMS_VERSION });
    if (error) {
      setBusy(false);
      return setErr(t("L'enregistrement n'a pas fonctionné. Réessaie."));
    }
    await refreshProfile();
    setBusy(false);
    router.replace('/');
  }

  const link = (label: string, path: string) => (
    <Text style={{ color: colors.accent, fontFamily: fonts.bodyBold, fontWeight: '600', textDecorationLine: 'underline' }} onPress={() => router.push(path as never)}>
      {t(label)}
    </Text>
  );

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Image source={require('../../assets/favicon.png')} style={{ width: 44, height: 44 }} accessibilityLabel="Health & Mobility Training" />
        <LangSwitch />
      </View>
      <Title accent="Avant de commencer.">Conditions</Title>
      <Body muted>Pour utiliser l'app HMT Coaching, lis et accepte nos conditions générales et notre politique de confidentialité.</Body>
      <Card>
        <Check on={cgv} onPress={() => setCgv(!cgv)}>
          <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 17, lineHeight: 22 }}>
            {t('J’ai lu et j’accepte les')} {link('conditions générales', '/legal/cgv')} {t('et la')} {link('politique de confidentialité', '/legal/confidentialite')}.
          </Text>
        </Check>
        <Check on={health} onPress={() => setHealth(!health)}>
          <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 17, lineHeight: 22 }}>
            {t('J’accepte que mes données de santé (anamnèse, bilans, mesures, sommeil, hydratation) soient traitées par mon coach pour mon suivi. Je peux retirer ce consentement à tout moment.')}
          </Text>
        </Check>
        <Notice text={err} kind="error" />
        <Button title="J’accepte et je continue" onPress={accept} loading={busy} disabled={!cgv || !health} />
        <Button title="Me déconnecter" variant="ghost" small onPress={signOut} />
      </Card>
    </Screen>
  );
}
