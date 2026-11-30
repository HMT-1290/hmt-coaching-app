import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput, t } from '../lib/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow, space, touch, typo } from '../lib/theme';

export function Screen({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + space.xl, maxWidth: wide ? 900 : 560 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Title({ children, accent, size = 34 }: { children: string; accent?: string; size?: number }) {
  // `size` reste accepté pour les appels existants, mais ne descend jamais sous h2.
  const fontSize = Math.max(typo.h2.fontSize, Math.round(size * 0.9));
  return (
    <Text accessibilityRole="header" style={[styles.title, { fontSize, lineHeight: Math.round(fontSize * 1.18) }]}>
      {children}
      {accent ? <Text style={styles.titleAccent}> {accent}</Text> : null}
    </Text>
  );
}

export function Label({ children }: { children: string }) {
  return <Text style={styles.label}>{t(children).toUpperCase()}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[styles.body, muted && { color: colors.muted }, style]}>{children}</Text>;
}

/** Le chiffre qui compte : bilan, écart gauche/droite, progression. Le seul usage du bronze. */
export function Figure({ value, unit, label }: { value: string; unit?: string; label?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.figure}>
        {value}
        {unit ? <Text style={styles.figureUnit}>{` ${unit}`}</Text> : null}
      </Text>
      {label ? <Text style={styles.caption}>{t(label)}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = 'orange',
  loading,
  disabled,
  small,
}: {
  title: string;
  onPress: () => void;
  variant?: 'orange' | 'blue' | 'ghost' | 'onBrand';
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  // `orange` = action principale (bleu profond), `blue` = action secondaire, `ghost` = tertiaire,
  // `onBrand` = action posée sur un aplat de marque, où le bleu sur bleu disparaîtrait.
  // `orange` = action principale (nom historique, la couleur est le bleu de marque),
  // `blue` = action secondaire, `ghost` = tertiaire, `onBrand` = posée sur un aplat de marque.
  const bg =
    variant === 'orange'
      ? colors.brand
      : variant === 'onBrand'
        ? colors.onBrand
        : variant === 'blue'
          ? colors.surface
          : 'transparent';
  const fg = variant === 'orange' ? colors.onBrand : colors.brand;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'blue' && styles.buttonSecondary,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.88 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonText, small && { fontSize: 16 }, { color: fg }]}>{t(title).toUpperCase()}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: space.sm, flexGrow: 1, flexBasis: 160 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && { height: 104, paddingTop: 14, textAlignVertical: 'top' }, props.style]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={[styles.chip, active ? styles.chipOn : styles.chipOff]}
    >
      <Text style={[styles.chipText, { color: active ? colors.onBrand : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ pct, color = colors.brand }: { pct: number; color?: string }) {
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Notice({ text, kind = 'info' }: { text: string | null; kind?: 'info' | 'error' | 'ok' }) {
  if (!text) return null;
  const color = kind === 'error' ? colors.danger : kind === 'ok' ? colors.success : colors.brand;
  return <Text style={[styles.body, { color }]}>{text}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Loading() {
  return (
    <View style={{ padding: space.xxl, alignItems: 'center' }}>
      <ActivityIndicator color={colors.brand} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: space.xl, paddingBottom: space.xxxl, gap: space.xl, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.head, color: colors.text, letterSpacing: -0.4 },
  titleAccent: { fontFamily: fonts.head, color: colors.brand },
  label: { fontFamily: fonts.label, ...typo.label, color: colors.brand },
  body: { fontFamily: fonts.body, color: colors.text, ...typo.body },
  caption: { fontFamily: fonts.body, color: colors.muted, ...typo.caption },
  figure: { fontFamily: fonts.headStrong, color: colors.bronze, ...typo.figure },
  figureUnit: { fontFamily: fonts.bodyMedium, color: colors.muted, ...typo.h3 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.xl,
    gap: space.lg,
    ...shadow.card,
  },
  button: {
    minHeight: 56,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  buttonSmall: { minHeight: touch.min },
  buttonGhost: { borderWidth: 1, borderColor: colors.line },
  buttonSecondary: { borderWidth: 1, borderColor: colors.brandSoft },
  buttonText: { fontFamily: fonts.label, ...typo.button },
  fieldLabel: { fontFamily: fonts.bodyBold, color: colors.text, ...typo.caption },
  input: {
    minHeight: 56,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
    color: colors.text,
    paddingHorizontal: space.lg,
    fontFamily: fonts.body,
    ...typo.body,
  },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.button,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipOn: { backgroundColor: colors.brand },
  chipOff: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line },
  chipText: { fontFamily: fonts.bodyBold, ...typo.caption },
  barTrack: { height: 6, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
});
