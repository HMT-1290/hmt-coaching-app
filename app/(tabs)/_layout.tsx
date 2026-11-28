import { t, useLang } from '../../lib/i18n';
import { Tabs } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { useAuth } from '../../lib/auth';
import { colors, fonts, typo } from '../../lib/theme';

const ICONS: Record<string, string> = {
  index: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  seance: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  nutrition:
    'M12 8c-1-3-4-3.5-5.5-2.2-2.8 2.4-1.6 9 1.3 11.8 1.5 1.4 2.7 1 4.2 0 1.5 1 2.7 1.4 4.2 0 2.9-2.8 4.1-9.4 1.3-11.8C16 4.5 13 5 12 8zM12 8c0-2 1-3.5 3-4.5',
  progres: 'M3 20h18M6 16v-4M11 16V7M16 16v-6M21 16V5',
  messages: 'M4 5h16v11H9l-5 4z',
  exercices: 'M5 4h11l3 3v13H5zM9 11l5 3-5 3z',
  reserver: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  paiement: 'M3 6h18v12H3zM3 10h18M7 15h4',
  ressources: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
};

function Icon({ name, color }: { name: string; color: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name] ?? ICONS.index} />
    </Svg>
  );
}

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
      <Tabs.Screen name="nutrition" options={{ title: t('Nutrition'), href: coach ? null : undefined }} />
      <Tabs.Screen name="progres" options={{ title: t('Progrès'), href: coach ? null : undefined }} />
      <Tabs.Screen name="reserver" options={{ title: t(coach ? 'Agenda' : 'Réserver') }} />
      <Tabs.Screen name="ressources" options={{ title: t('Ressources') }} />
      <Tabs.Screen name="paiement" options={{ title: t('Paiement'), href: null }} />
      <Tabs.Screen name="messages" options={{ title: t('Messages') }} />
    </Tabs>
  );
}
