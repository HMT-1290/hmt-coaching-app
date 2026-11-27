import { useRouter } from 'expo-router';
import { Text, t } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/** Liens discrets vers les CGV et la politique de confidentialité. */
export function LegalLinks({ prefix }: { prefix?: string }) {
  const router = useRouter();
  const link = (label: string, path: string) => (
    <Text accessibilityRole="link" style={{ color: colors.blueText, textDecorationLine: 'underline' }} onPress={() => router.push(path as never)}>
      {t(label)}
    </Text>
  );
  return (
    <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 }}>
      {prefix ? `${t(prefix)} ` : ''}
      {link('Conditions générales', '/legal/cgv')}
      {'  ·  '}
      {link('Politique de confidentialité', '/legal/confidentialite')}
    </Text>
  );
}
