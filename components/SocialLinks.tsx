import { Linking, Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Text, t } from '../lib/i18n';
import { colors, fonts, radius } from '../lib/theme';

/**
 * Réseaux sociaux HMT (liens repris du site healthandmobilitytraining.ch).
 *
 * Les aplats ne sont PAS les couleurs de marque exactes, et c'est voulu : le libellé posé
 * dessus est blanc, en 16 px gras, ce qui n'est pas du « grand texte » au sens WCAG
 * (le seuil est 18,66 px gras). Le seuil applicable est donc 4,5:1, et les couleurs
 * officielles échouaient — Instagram `#E1306C` à 4,34:1, Facebook `#1877F2` à 4,23:1.
 * C'est la faute blanc-sur-aplat que `lib/theme.ts` interdit, entrée par la porte des
 * couleurs de marque, qui échappent au thème.
 *
 * Assombries à teinte constante : 5,33:1 et 5,67:1. LinkedIn passait déjà (5,69:1) et
 * n'a pas bougé. Le noir n'était pas une sortie : sur LinkedIn il tombe à 3,69:1, et il
 * aurait fallu deux règles de texte au lieu d'une.
 */
export const SOCIALS = [
  { key: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/health_and_mobility_studios_/', color: '#C9285C' },
  { key: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=100084131037182', color: '#1263CE' },
  { key: 'linkedin', label: 'LinkedIn · Eric Domi', url: 'https://www.linkedin.com/in/eric-domi-75b653111', color: '#0A66C2' },
] as const;

function Icon({ k, size = 22 }: { k: (typeof SOCIALS)[number]['key']; size?: number }) {
  if (k === 'instagram')
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2}>
        <Rect x={3} y={3} width={18} height={18} rx={5} />
        <Circle cx={12} cy={12} r={4} />
        <Circle cx={17.5} cy={6.5} r={1} fill="#fff" stroke="none" />
      </Svg>
    );
  if (k === 'facebook')
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path fill="#fff" d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v9h4v-9h3l.5-4h-3.5V8.8c0-.5.3-.8.5-.8z" />
      </Svg>
    );
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x={3} y={9} width={4} height={12} fill="#fff" />
      <Circle cx={5} cy={4.8} r={2.2} fill="#fff" />
      <Path fill="#fff" d="M10 9h3.8v1.7c.6-1 1.9-2 3.9-2 3.3 0 4.3 2.1 4.3 5.3V21h-4v-6.2c0-1.5-.3-2.8-1.9-2.8-1.7 0-2.1 1.2-2.1 2.8V21h-4z" />
    </Svg>
  );
}

export default function SocialLinks() {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {SOCIALS.map((s) => (
        <Pressable
          key={s.key}
          accessibilityRole="link"
          accessibilityLabel={s.label}
          onPress={() => Linking.openURL(s.url)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: radius.button,
            backgroundColor: s.color,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Icon k={s.key} />
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: '#fff', fontSize: 16 }}>{t(s.label)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function SocialCard() {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 }}>
      <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, fontSize: 16, letterSpacing: 1.6 }}>{t('Suis HMT').toUpperCase()}</Text>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t('Conseils, coulisses des studios et nouveautés : retrouve-nous sur les réseaux.')}</Text>
      <SocialLinks />
    </View>
  );
}
