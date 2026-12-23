import { split, type MacroStrings } from '../lib/macros';
import { getLang, Text } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/** Répartition des macros en % et total des calories (contrôle du rééquilibrage). */
export function MacroSplit({ m }: { m: Partial<MacroStrings> }) {
  const s = split({ kcal: m.kcal ?? '', protein: m.protein ?? '', carbs: m.carbs ?? '', fat: m.fat ?? '' });
  if (!s.total) return null;
  const en = getLang() === 'en';
  const txt = en
    ? `Split: protein ${s.p}% · carbs ${s.c}% · fat ${s.f}% · total ${s.total} kcal`
    : `Répartition : protéines ${s.p} % · glucides ${s.c} % · lipides ${s.f} % · total ${s.total} kcal`;
  return <Text style={{ fontFamily: fonts.bodyMedium, fontWeight: '500', color: colors.muted, fontSize: 16 }}>{txt}</Text>;
}
