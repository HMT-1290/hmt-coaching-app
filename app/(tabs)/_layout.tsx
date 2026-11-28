import { t, useLang } from '../../lib/i18n';
import { Tabs } from 'expo-router';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../lib/auth';
import { colors, fonts, typo } from '../../lib/theme';

export default function TabsLayout() {
  const { profile } = useAuth();
  useLang();
  const coach = profile?.role === 'coach';
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line, height: 84, paddingTop: 8 },
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.label, ...typo.tabLabel, letterSpacing: 0 },
        tabBarIcon: ({ color }) => <Icon name={route.name} color={String(color)} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: t(coach ? 'Clients' : 'Accueil') }} />
      <Tabs.Screen name="seance" options={{ title: t('Séance'), href: coach ? null : undefined }} />
      <Tabs.Screen name="exercices" options={{ title: t('Exercices'), href: coach ? undefined : null }} />
      {/* Nutrition et Ressources sortent de la barre côté client : sept onglets sur 375 px
          laissent 53 px chacun et les libellés se tronquent. Les deux écrans restent
          accessibles depuis l'accueil. Décidé avec Eric le 28.11. */}
      <Tabs.Screen name="nutrition" options={{ title: t('Nutrition'), href: null }} />
      <Tabs.Screen name="progres" options={{ title: t('Progrès'), href: coach ? null : undefined }} />
      <Tabs.Screen name="reserver" options={{ title: t(coach ? 'Agenda' : 'Réserver') }} />
      <Tabs.Screen name="ressources" options={{ title: t('Ressources'), href: coach ? undefined : null }} />
      <Tabs.Screen name="paiement" options={{ title: t('Paiement'), href: null }} />
      <Tabs.Screen name="messages" options={{ title: t('Messages') }} />
    </Tabs>
  );
}
