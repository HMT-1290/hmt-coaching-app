import { CormorantGaramond_500Medium } from '@expo-google-fonts/cormorant-garamond/500Medium';
import { CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond/500Medium_Italic';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond/600SemiBold';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Inter_300Light } from '@expo-google-fonts/inter/300Light';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AuthProvider, useAuth } from '../lib/auth';
import { LanguageProvider } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { registerServiceWorker } from '../lib/push';
import { colors } from '../lib/theme';
import { isWelcomed } from '../lib/welcome';
import { TERMS_VERSION } from '../lib/legal';

function Lang({ children }: { children: React.ReactNode }) {
  const { profile, session } = useAuth();
  return (
    <LanguageProvider
      profileLang={profile?.lang ?? null}
      onChange={(l) => {
        if (session?.user.id) supabase.from('profiles').update({ lang: l }).eq('id', session.user.id).then(() => {});
      }}
    >
      {children}
    </LanguageProvider>
  );
}

function Gate() {
  const { session, loading, profile } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    const onWelcome = segments[0] === 'bienvenue';
    // Accueil à chaque lancement pour les clients et les visiteurs (pas pour le coach).
    if (!isWelcomed() && !onWelcome && !(session && !profile) && profile?.role !== 'coach') {
      router.replace('/bienvenue');
      return;
    }
    if (onWelcome) return;
    const onLegal = segments[0] === 'legal';
    const onLogin = segments[0] === 'login';
    // CGV et confidentialité : acceptation obligatoire pour les clients (nouvelle version = nouvelle acceptation)
    const mustAccept = !!session && profile?.role === 'client' && (profile as { terms_version?: string | null }).terms_version !== TERMS_VERSION;
    if (mustAccept && !onLegal) {
      router.replace('/legal/accepter');
      return;
    }
    if (!mustAccept && (segments as string[])[1] === 'accepter') {
      router.replace('/');
      return;
    }
    if (onLegal) return;
    if (!session && !onLogin) router.replace('/login');
    if (session && onLogin) router.replace('/');
  }, [session, loading, segments, profile?.role, (profile as { terms_version?: string | null } | null)?.terms_version]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.orange} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="bienvenue" options={{ animation: 'fade' }} />
      <Stack.Screen name="legal/accepter" options={{ gestureEnabled: false }} />
    </Stack>
  );
}

export default function RootLayout() {
  useEffect(() => {
    registerServiceWorker();
  }, []);
  const [fontsLoaded] = useFonts({
    CormorantGaramond_500Medium,
    CormorantGaramond_500Medium_Italic,
    CormorantGaramond_600SemiBold,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
  });

  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Lang>
        <Gate />
      </Lang>
    </AuthProvider>
  );
}
