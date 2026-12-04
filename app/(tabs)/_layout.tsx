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
        // Barre d'onglets sombre, onglet actif en orange : la direction de la v0.
        // Contrastes sur #161E31 : orange 6,0:1 pour l'onglet actif, gris 8,5:1 pour
        // les inactifs. Un aplat orange pleine largeur serait trop : l'orange marque
        // l'onglet où l'on se trouve, pas la barre entière.
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          height: 84,
          paddingTop: 8,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.label, ...typo.tabLabel, letterSpacing: 0 },
        tabBarIcon: ({ color }) => <Icon name={route.name} color={String(color)} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: t(coach ? 'Clients' : 'Accueil') }} />
      <Tabs.Screen name="seance" options={{ title: t('Séance'), href: coach ? null : undefined }} />
      <Tabs.Screen name="exercices" options={{ title: t('Exercices'), href: coach ? undefined : null }} />
      {/* Nutrition et Ressources sortent de la barre côté client : sept onglets sur 375 px
          laissent 53 px chacun et les libellés se tronquent. Décidé avec Eric le 28.11.
          Deux pièges vérifiés le 28.11 : `href: null` rend l'écran carrément inaccessible,
          et `tabBarButton: () => null` laisse une case vide qui comprime les autres libellés.
          `tabBarItemStyle: { display: 'none' }` retire la case et garde la route. */}
      <Tabs.Screen name="nutrition" options={{ title: t('Nutrition'), tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="progres" options={{ title: t('Progrès'), href: coach ? null : undefined }} />
      <Tabs.Screen name="reserver" options={{ title: t(coach ? 'Agenda' : 'Réserver') }} />
      <Tabs.Screen
        name="ressources"
        options={{ title: t('Ressources'), ...(coach ? {} : { tabBarItemStyle: { display: 'none' as const } }) }}
      />
      <Tabs.Screen name="paiement" options={{ title: t('Paiement'), tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="messages" options={{ title: t('Messages') }} />
    </Tabs>
  );
}
