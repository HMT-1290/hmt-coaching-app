import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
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
        <ActivityIndicator color={colors.accent} />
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
  // PLUS AUCUNE POLICE CHARGÉE, et donc plus de garde.
  //
  // Le 23.12, le thème est passé à la pile système de SSC (voir lib/theme.ts). Il n'y
  // a plus de fichier de police à attendre, donc plus rien à garder : l'écran blanc du
  // 29.11 et le passage en Times du 12.12 avaient tous deux la même cause, un fichier
  // de police qui n'arrivait pas. Cette classe de panne n'existe plus.
  //
  // Si une police devait revenir un jour : remettre la garde AVEC son délai de 1,5 s,
  // jamais bloquante, et vérifier que le fichier est réellement servi en ligne.

  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Lang>
        <Gate />
      </Lang>
    </AuthProvider>
  );
}
