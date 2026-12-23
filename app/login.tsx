import { LangSwitch } from '../components/LangSwitch';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../lib/i18n';
import { Button, Title } from '../components/ui';
import { LegalLinks } from '../components/LegalLinks';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';

// Connexion sans mot de passe : le client reçoit un code à 6 chiffres par email.
// shouldCreateUser: false → seuls les clients invités par le coach peuvent se connecter.
export default function Login() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim().toLowerCase(),
      options: {
        shouldCreateUser: false,
        // Sur la version web, le lien reçu par email connecte aussi directement.
        emailRedirectTo: Platform.OS === 'web' ? window.location.origin : undefined,
      },
    });
    setBusy(false);
    if (error) {
      setError(
        error.message.toLowerCase().includes('signups not allowed') || error.status === 422
          ? "Cet email n'a pas encore été invité. Contacte ton coach HMT."
          : 'Envoi impossible pour le moment. Réessaie dans un instant.'
      );
      return;
    }
    setStep('code');
  }

  async function verify() {
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    setBusy(false);
    if (error) setError('Code incorrect ou expiré. Vérifie ton email ou demande un nouveau code.');
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.inner}>
        <View style={{ alignItems: 'flex-end' }}>
          <LangSwitch />
        </View>
        <Image source={require('../assets/favicon.png')} style={styles.logo} accessibilityLabel="Health & Mobility Training" />
        <Title accent="Ton espace." size={40}>
          HMT Coaching.
        </Title>

        {step === 'email' ? (
          <View style={styles.form}>
            <Text style={styles.label} nativeID="emailLabel">
              Ton adresse email
            </Text>
            <TextInput
              accessibilityLabelledBy="emailLabel"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="prenom@exemple.ch"
              placeholderTextColor={colors.muted}
              style={styles.input}
              onSubmitEditing={sendCode}
            />
            <Button title="Recevoir mon code" onPress={sendCode} loading={busy} disabled={!email.includes('@')} />
            <LegalLinks prefix="En continuant, tu acceptes nos" />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.help}>Un code à 6 chiffres a été envoyé à {email}.</Text>
            <Text style={styles.label} nativeID="codeLabel">
              Code reçu par email
            </Text>
            <TextInput
              accessibilityLabelledBy="codeLabel"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              placeholder="123456"
              placeholderTextColor={colors.muted}
              style={[styles.input, styles.code]}
              onSubmitEditing={verify}
            />
            <Button title="Se connecter" onPress={verify} loading={busy} disabled={code.length < 6} />
            <Text style={styles.link} onPress={() => setStep('email')} accessibilityRole="button">
              Changer d’adresse email
            </Text>
          </View>
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  inner: { flex: 1, justifyContent: 'center', padding: 24, gap: 24, maxWidth: 480, width: '100%', alignSelf: 'center' },
  logo: { width: 88, height: 88 },
  form: { gap: 12 },
  label: { fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 },
  help: { fontFamily: fonts.body, color: colors.muted, fontSize: 17 },
  input: {
    height: 52,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: 17,
  },
  code: { fontFamily: fonts.head, fontWeight: '600', fontSize: 28, letterSpacing: 8, textAlign: 'center' },
  link: { fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent, fontSize: 17, textAlign: 'center', paddingVertical: 12 },
  error: { fontFamily: fonts.bodyMedium, fontWeight: '500', color: colors.danger, fontSize: 17 },
});
