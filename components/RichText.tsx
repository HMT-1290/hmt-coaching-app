import { View } from 'react-native';
import { Text } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/**
 * Mise en forme simple du contenu des ressources :
 * « # Titre », « - puce », « > encadré important », **gras**, lignes vides = paragraphes.
 */
function inline(line: string, base: object) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**') ? (
      <Text key={i} style={[base, { fontFamily: fonts.bodyBold, fontWeight: '600' }]}>
        {p.slice(2, -2)}
      </Text>
    ) : (
      <Text key={i} style={base}>
        {p}
      </Text>
    )
  );
}

export function RichText({ text }: { text: string }) {
  const body = { fontFamily: fonts.body, color: colors.text, fontSize: 16, lineHeight: 24 };
  const blocks: React.ReactNode[] = [];
  const lines = text.replace(/\r/g, '').split('\n');
  lines.forEach((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) return;
    if (line.startsWith('# ')) {
      blocks.push(
        <Text key={i} style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20, marginTop: 12 }}>
          {line.slice(2)}
        </Text>
      );
    } else if (line.startsWith('- ')) {
      blocks.push(
        <View key={i} style={{ flexDirection: 'row', gap: 10, paddingLeft: 4 }}>
          <Text style={{ color: colors.accent, fontSize: 16, lineHeight: 24 }}>•</Text>
          <Text style={[body, { flex: 1 }]}>{inline(line.slice(2), body)}</Text>
        </View>
      );
    } else if (line.startsWith('> ')) {
      blocks.push(
        <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: colors.accent, backgroundColor: colors.accentTint, padding: 12, borderRadius: 8 }}>
          <Text style={[body, { fontSize: 16, lineHeight: 21 }]}>{inline(line.slice(2), { ...body, fontSize: 16, lineHeight: 21 })}</Text>
        </View>
      );
    } else {
      blocks.push(
        <Text key={i} style={body}>
          {inline(line, body)}
        </Text>
      );
    }
  });
  return <View style={{ gap: 10 }}>{blocks}</View>;
}
