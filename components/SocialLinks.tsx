import { Linking, Pressable, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Text, t } from '../lib/i18n';
import { colors, fonts, radius } from '../lib/theme';

/** Réseaux sociaux HMT (liens repris du site healthandmobilitytraining.ch). */
export const SOCIALS = [
  { key: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/health_and_mobility_studios_/', color: '#E1306C' },
  { key: 'facebook', label: 'Facebook', url: 'https://www.facebook.com/profile.php?id=100084131037182', color: '#1877F2' },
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
          <Text style={{ fontFamily: fonts.bodyBold, color: '#fff', fontSize: 14 }}>{t(s.label)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function SocialCard() {
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 10 }}>
      <Text style={{ fontFamily: fonts.label, color: colors.muted, fontSize: 12, letterSpacing: 1.6 }}>{t('Suis HMT').toUpperCase()}</Text>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 14 }}>{t('Conseils, coulisses des studios et nouveautés : retrouve-nous sur les réseaux.')}</Text>
      <SocialLinks />
    </View>
  );
}
