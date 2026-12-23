import { t, useLang } from '../../lib/i18n';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../components/Icon';
import { useAuth } from '../../lib/auth';
import { colors, fonts, radius, shadow, space, typo } from '../../lib/theme';

/**
 * L'onglet actif porte une PASTILLE derriere son icone : un aplat teinte en pilule,
 * pose sous l'icone et sous elle seule.
 *
 * L'encre de l'onglet actif est `accentInk` et non `accent` : sur la pastille corail,
 * l'accent ordinaire tombe a 3,99:1. Avec `accentInk`, 5,06:1.
 */
function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  return (
    <View
      style={{
        width: 56,
        height: 32,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: focused ? colors.accentTint : 'transparent',
      }}
    >
      <Icon name={name} color={focused ? colors.accentInk : colors.muted} size={22} />
    </View>
  );
}

export default function TabsLayout() {
  const { profile } = useAuth();
  const insets = useSafeAreaInsets();
  useLang();
  const coach = profile?.role === 'coach';
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        // La barre FLOTTE, comme dans le brief : elle ne touche plus les bords, elle
        // est arrondie a 35 et posee sur le fond avec une ombre. `position: absolute`
        // la sort du flux — c'est pour ca que `styles.screen` reserve 120 px en bas,
        // sans quoi la derniere carte de chaque page passerait dessous.
        //
        // `bottom` tient compte de la zone sure : sur iPhone, l'indicateur d'accueil
        // occupe le bas de l'ecran et une barre collee a 0 passerait dessous.
        tabBarStyle: {
          position: 'absolute',
          left: space.lg,
          right: space.lg,
          bottom: Math.max(insets.bottom, space.md),
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          borderRadius: radius.nav,
          height: 76,
          paddingTop: 10,
          paddingBottom: 10,
          ...shadow.raised,
        },
        tabBarActiveTintColor: colors.accentInk,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.label, fontWeight: '600', ...typo.tabLabel, letterSpacing: 0, marginTop: 2 },
        tabBarIcon: ({ focused }) => <TabIcon name={route.name} focused={focused} />,
      })}
    >
      <Tabs.Screen name="index" options={{ title: t(coach ? 'Clients' : 'Accueil') }} />
      <Tabs.Screen name="seance" options={{ title: t('Séance'), href: coach ? null : undefined }} />
      <Tabs.Screen name="exercices" options={{ title: t('Exercices'), href: coach ? undefined : null }} />
      {/* Nutrition et Fiches sortent de la barre côté client : sept onglets sur 375 px
          laissent 53 px chacun et les libellés se tronquent. Décidé avec Eric le 28.11.
          Deux pièges vérifiés le 28.11 : `href: null` rend l'écran carrément inaccessible,
          et `tabBarButton: () => null` laisse une case vide qui comprime les autres libellés.
          `tabBarItemStyle: { display: 'none' }` retire la case et garde la route. */}
      {/* Nutrition ENTRE dans la barre cote client le 23.12, et Progres en sort.
          Decision d'Eric sur le brief : le brief voulait Nutrition visible, et sept
          onglets ne tiennent pas sur 375 px. Progres reste atteignable depuis
          l'accueil, par la ligne « Mes progres » — un ecran qui sort de la barre et
          que plus rien ne pointe est un ecran mort. */}
      <Tabs.Screen
        name="nutrition"
        options={{ title: t('Nutrition'), ...(coach ? { tabBarItemStyle: { display: 'none' as const } } : {}) }}
      />
      <Tabs.Screen name="progres" options={{ title: t('Progrès'), tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="reserver" options={{ title: t(coach ? 'Agenda' : 'Réserver') }} />
      <Tabs.Screen
        name="ressources"
        options={{ title: t('Fiches'), ...(coach ? {} : { tabBarItemStyle: { display: 'none' as const } }) }}
      />
      <Tabs.Screen name="paiement" options={{ title: t('Paiement'), tabBarItemStyle: { display: 'none' } }} />
      <Tabs.Screen name="messages" options={{ title: t('Messages') }} />
    </Tabs>
  );
}
