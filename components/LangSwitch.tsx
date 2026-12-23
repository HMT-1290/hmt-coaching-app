import { Pressable, View } from 'react-native';
import { Text, useLang, type Lang } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/** Sélecteur de langue FR | EN. */
export function LangSwitch() {
  const { lang, setLang } = useLang();
  const opt = (l: Lang, label: string) => (
    <Pressable
      key={l}
      accessibilityRole="button"
      accessibilityState={{ selected: lang === l }}
      accessibilityLabel={l === 'fr' ? 'Français' : 'English'}
      onPress={() => setLang(l)}
      style={{
        minHeight: 36,
        minWidth: 44,
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: lang === l ? colors.accent : 'transparent',
        borderRadius: 8,
      }}
    >
      <Text style={{ fontFamily: fonts.label, fontWeight: '600', fontSize: 16, letterSpacing: 1.6, color: lang === l ? colors.onAccent : colors.muted }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 2 }}>
      {opt('fr', 'FR')}
      {opt('en', 'EN')}
    </View>
  );
}
