import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput, t } from '../lib/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '../lib/theme';

export function Screen({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + 16, maxWidth: wide ? 900 : 560 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

export function Title({ children, accent, size = 34 }: { children: string; accent?: string; size?: number }) {
  return (
    <Text accessibilityRole="header" style={[styles.title, { fontSize: size * 0.85, lineHeight: size * 1.05 }]}>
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
  variant?: 'orange' | 'blue' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const bg = variant === 'orange' ? colors.orange : variant === 'blue' ? colors.blue : 'transparent';
  const fg = variant === 'orange' ? colors.onOrange : variant === 'blue' ? colors.text : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        variant === 'ghost' && styles.buttonGhost,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.buttonText, small && { fontSize: 12 }, { color: fg }]}>{t(title).toUpperCase()}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 6, flexGrow: 1, flexBasis: 140 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        style={[styles.input, props.multiline && { height: 88, paddingTop: 12, textAlignVertical: 'top' }, props.style]}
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
      <Text style={[styles.chipText, { color: active ? colors.onOrange : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ pct, color = colors.orange }: { pct: number; color?: string }) {
  return (
    <View style={styles.barTrack}>
      <View style={[styles.barFill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Notice({ text, kind = 'info' }: { text: string | null; kind?: 'info' | 'error' | 'ok' }) {
  if (!text) return null;
  const color = kind === 'error' ? colors.danger : kind === 'ok' ? '#7DDB9B' : colors.blueText;
  return <Text style={[styles.body, { color }]}>{text}</Text>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function Loading() {
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <ActivityIndicator color={colors.orange} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 20, paddingBottom: 48, gap: 16, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.head, color: colors.text, letterSpacing: -0.5 },
  titleAccent: { fontFamily: fonts.headItalic, color: colors.orange },
  label: { fontFamily: fonts.label, fontSize: 12, letterSpacing: 2.4, color: colors.orange },
  body: { fontFamily: fonts.body, color: colors.text, fontSize: 15, lineHeight: 21 },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: 18,
    gap: 12,
  },
  button: {
    minHeight: 52,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonSmall: { minHeight: 44 },
  buttonGhost: { borderWidth: 1, borderColor: 'rgba(245,241,234,0.25)' },
  buttonText: { fontFamily: fonts.label, fontSize: 13, letterSpacing: 1.6 },
  fieldLabel: { fontFamily: fonts.bodyBold, color: colors.text, fontSize: 14 },
  input: {
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface2,
    color: colors.text,
    paddingHorizontal: 14,
    fontFamily: fonts.body,
    fontSize: 16,
  },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  chipOn: { backgroundColor: colors.orange },
  chipOff: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
  chipText: { fontFamily: fonts.bodyBold, fontSize: 14 },
  barTrack: { height: 4, borderRadius: 99, backgroundColor: colors.surface2, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 99 },
});
