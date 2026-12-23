import { Pressable, View } from 'react-native';
import { Text, TextInput } from '../lib/i18n';
import type { Answers, Field } from '../lib/anamnese';
import { colors, fonts } from '../lib/theme';

const input = {
  minHeight: 48,
  borderRadius: 8,
  borderWidth: 1,
  borderColor: colors.line,
  backgroundColor: colors.surface2,
  color: colors.text,
  paddingHorizontal: 14,
  fontFamily: fonts.body,
  fontSize: 16,
} as const;

function Pill({ label, on, onPress, small }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{
        minHeight: 44,
        minWidth: small ? 40 : undefined,
        paddingHorizontal: small ? 0 : 14,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: on ? colors.accent : colors.surface2,
        borderWidth: on ? 0 : 1,
        borderColor: colors.line,
      }}
    >
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', fontSize: 16, color: on ? colors.onAccent : colors.text }}>{label}</Text>
    </Pressable>
  );
}

/** Un champ du questionnaire, affiché selon son type. */
export function FormField({ f, a, set, readOnly }: { f: Field; a: Answers; set: (k: string, v: Answers[string]) => void; readOnly?: boolean }) {
  const v = a[f.key];
  const label = (
    <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }} nativeID={`lbl-${f.key}`}>
      {f.label}
    </Text>
  );
  const wrap = (child: React.ReactNode) => (
    <View style={{ gap: 8, flexGrow: 1, flexBasis: f.half ? 240 : '100%' }} pointerEvents={readOnly ? 'none' : 'auto'}>
      {label}
      {child}
    </View>
  );

  switch (f.type) {
    case 'text':
    case 'number':
    case 'date':
    case 'long':
      return wrap(
        <TextInput
          accessibilityLabelledBy={`lbl-${f.key}`}
          accessibilityLabel={f.label}
          value={v == null ? '' : String(v)}
          onChangeText={(t) => set(f.key, t)}
          editable={!readOnly}
          multiline={f.type === 'long'}
          keyboardType={f.type === 'number' ? 'decimal-pad' : 'default'}
          placeholderTextColor={colors.muted}
          style={[input, f.type === 'long' && { minHeight: 88, paddingTop: 12, textAlignVertical: 'top' }]}
        />
      );
    case 'choice':
      return wrap(
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {f.options!.map((o) => (
            <Pill key={o} label={o} on={v === o} onPress={() => set(f.key, v === o ? null : o)} />
          ))}
        </View>
      );
    case 'multi': {
      const arr = Array.isArray(v) ? v : [];
      return wrap(
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {f.options!.map((o) => (
            <Pill key={o} label={o} on={arr.includes(o)} onPress={() => set(f.key, arr.includes(o) ? arr.filter((x) => x !== o) : [...arr, o])} />
          ))}
        </View>
      );
    }
    case 'scale':
      return wrap(
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
          {Array.from({ length: 11 }, (_, i) => i).map((n) => (
            <Pill key={n} small label={String(n)} on={v === n} onPress={() => set(f.key, v === n ? null : n)} />
          ))}
        </View>
      );
    case 'yesno':
      return wrap(
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {['Oui', 'Non'].map((o) => (
              <Pill key={o} label={o} on={v === o} onPress={() => set(f.key, v === o ? null : o)} />
            ))}
          </View>
          {v === 'Oui' ? (
            <TextInput
              accessibilityLabel={`${f.label} — précisez`}
              value={String(a[`${f.key}_detail`] ?? '')}
              onChangeText={(t) => set(`${f.key}_detail`, t)}
              editable={!readOnly}
              placeholder="Si oui, précisez"
              placeholderTextColor={colors.muted}
              style={input}
            />
          ) : null}
        </View>
      );
  }
}
