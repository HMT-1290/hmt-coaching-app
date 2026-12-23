import { Sheen } from '../components/Relief';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LangSwitch } from '../components/LangSwitch';
import { markWelcomed } from '../lib/welcome';
import { useAuth } from '../lib/auth';
import { Text, t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { colors, fonts, radius, shadow } from '../lib/theme';

// Page d'accueil affichée à chaque lancement : logo, offre HMT, et un grand bouton pour réserver.
const OFFERS = [
  { icon: 'seance', color: colors.accent, title: 'Personal training', text: 'Une séance 100 % pour toi avec Eric, au Studio Nations, au Studio Versoix ou en visio.', price: '150 CHF la séance' },
  { icon: 'groupe', color: colors.muted, title: 'Yoga · Pilates · Functional training', text: 'Small groups de 6 personnes maximum, 45 minutes, au Studio Versoix.', price: 'dès 35 CHF le cours' },
  { icon: 'mobile', color: colors.accent, title: 'Coaching en ligne', text: 'Programme sur mesure dans l’app, plan alimentaire, suivi et messagerie avec ton coach.', price: '300 CHF / mois' },
  { icon: 'progres', color: colors.accent, title: 'Bilans & suivi', text: 'Bilans Biody, mensurations et progrès suivis dans l’app, semaine après semaine.', price: 'inclus dans ton suivi' },
];
const POINTS = ['Réservation en 2 clics', 'Cartes 5 ou 10 cours', 'Annulation gratuite jusqu’à 24 h avant'];

function useEntrance(delay: number) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] };
}

function Appear({ delay, children }: { delay: number; children: React.ReactNode }) {
  return <Animated.View style={useEntrance(delay)}>{children}</Animated.View>;
}

export default function Bienvenue() {
  const router = useRouter();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const logo = Math.min(width * 0.62, 300);

  const scale = useRef(new Animated.Value(0.6)).current;
  const fade = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(spin, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ])
    ).start();
  }, []);

  function go() {
    markWelcomed();
    router.replace(session ? '/reserver' : '/login');
  }
  function skip() {
    markWelcomed();
    router.replace(session ? '/' : '/login');
  }

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] });
  const [barH, setBarH] = useState(0);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* Halos de couleur en fond */}
      <View pointerEvents="none" style={{ position: 'absolute', top: -120, left: -100, width: 320, height: 320, borderRadius: 160, backgroundColor: 'rgba(255,102,0,0.10)' }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 260, right: -140, width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(255,102,0,0.07)' }} />

      {/* La marge basse était un nombre écrit à la main (130). La barre fixe mesure plus
          que ça dès que sa phrase passe sur deux lignes, et la dernière carte disparaissait
          dessous. Elle se mesure maintenant elle-même. */}
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: (barH || 130) + 24, paddingHorizontal: 20, alignItems: 'center', gap: 22 }}>
        <View style={{ alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', maxWidth: 560, width: '100%' }}>
          <LangSwitch />
          <Pressable accessibilityRole="button" onPress={skip} hitSlop={12}>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t('Passer')} ›</Text>
          </Pressable>
        </View>

        <Animated.View style={{ opacity: fade, transform: [{ scale }, { rotate }] }}>
          <Image source={require('../assets/logo-large.png')} style={{ width: logo, height: logo }} resizeMode="contain" accessibilityLabel="Health & Mobility Training" />
        </Animated.View>

        <Appear delay={350}>
          <View style={{ alignItems: 'center', gap: 8, maxWidth: 520 }}>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 30, textAlign: 'center', lineHeight: 36 }}>
              {t('Bouge mieux.')} <Text style={{ color: colors.accent }}>{t('Vis plus fort.')}</Text>
            </Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, textAlign: 'center', lineHeight: 23 }}>
              {t('Personal training, small groups et coaching en ligne à Genève et Versoix. Ton prochain entraînement t’attend.')}
            </Text>
          </View>
        </Appear>

        <View style={{ width: '100%', maxWidth: 560, gap: 12 }}>
          {OFFERS.map((o, i) => (
            <Appear key={o.title} delay={550 + i * 140}>
              <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 14 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: o.color + '1A', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={o.icon} color={o.color} size={24} />
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{t(o.title)}</Text>
                  <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, lineHeight: 19 }}>{t(o.text)}</Text>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: o.color, fontSize: 16 }}>{t(o.price)}</Text>
                </View>
              </View>
            </Appear>
          ))}
        </View>

        <Appear delay={550 + OFFERS.length * 140}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, maxWidth: 560 }}>
            {POINTS.map((p) => (
              <View key={p} style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.tintNeutral }}>
                <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>
                  <Text style={{ color: colors.accent, fontFamily: fonts.bodyBold, fontWeight: '600' }}>✓ </Text>
                  {t(p)}
                </Text>
              </View>
            ))}
          </View>
        </Appear>

        <Appear delay={700 + OFFERS.length * 140}>
          {/* Une épingle PAR studio, chaque paire icône + nom restant solidaire. Une seule
              épingle devant les deux noms se retrouvait seule sur sa ligne dès 375 px de
              large, le texte passant en dessous. */}
          <View style={{ flexDirection: 'row', gap: 20, justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap' }}>
            {['Studio Nations · Genève', 'Studio Versoix'].map((lieu) => (
              <View key={lieu} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                <Icon name="lieu" color={colors.muted} size={17} />
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t(lieu)}</Text>
              </View>
            ))}
          </View>
        </Appear>
      </ScrollView>

      {/* Bouton d'action fixe en bas de l'écran */}
      <View onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 14, paddingBottom: insets.bottom + 18, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line, alignItems: 'center' }}>
        <Animated.View style={{ width: '100%', maxWidth: 560, transform: [{ scale: pulse }] }}>
          <Pressable
            accessibilityRole="button"
            onPress={go}
            style={({ pressed }) => ({
              backgroundColor: colors.accent,
              borderRadius: radius.button,
              paddingVertical: 18,
              alignItems: 'center',
              overflow: 'hidden',
              opacity: pressed ? 0.85 : 1,
              ...shadow.glow,
            })}
          >
            <Sheen radius={radius.button} />
            {/* Plus de fusée : un emoji dans le bouton principal d'une app de coaching sportif
                sonne « application gratuite ». Ce bouton est déjà le seul aplat orange de
                l'écran, il n'a besoin de rien de plus pour être vu. */}
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.onAccent, fontSize: 18, letterSpacing: 0.2 }}>
              {t('Allons-y, c’est parti !')}
            </Text>
          </Pressable>
        </Animated.View>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, marginTop: 8 }}>
          {session ? t('Réserve ta prochaine séance maintenant') : t('Crée ton compte ou connecte-toi pour réserver')}
        </Text>
      </View>
    </View>
  );
}
