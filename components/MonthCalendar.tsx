import { Sheen } from './Relief';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { activityOf, dayKey, type Slot } from '../lib/agenda';
import { dl, Text, t } from '../lib/i18n';
import { colors, fonts, radius, relief, shadow, space, typo } from '../lib/theme';

/** Premier jour du mois (heure locale). */
export const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
export const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);

/**
 * Vue mois sur une seule page : chaque jour montre ses créneaux sous forme de pastilles
 * de couleur (une par activité) et le nombre de créneaux. Toucher un jour le sélectionne.
 */
export default function MonthCalendar({
  month,
  slots,
  selected,
  onSelect,
  onMonth,
  minMonth,
  maxMonth,
}: {
  month: Date;
  slots: Slot[];
  selected: string | null;
  onSelect: (day: string) => void;
  onMonth: (m: Date) => void;
  minMonth?: Date;
  maxMonth?: Date;
}) {
  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) {
      const k = dayKey(s.starts_at);
      m.set(k, [...(m.get(k) ?? []), s]);
    }
    return m;
  }, [slots]);

  const today = dayKey(new Date().toISOString());
  const first = monthStart(month);
  const lead = (first.getDay() + 6) % 7; // lundi = 0
  const nDays = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: nDays }, (_, i) => dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1, 12).toISOString())),
  ];
  while (cells.length % 7) cells.push(null);

  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(dl(), { weekday: 'short' }).replace('.', '')
  );
  const title = first.toLocaleDateString(dl(), { month: 'long', year: 'numeric' });
  const canPrev = !minMonth || first > monthStart(minMonth);
  const canNext = !maxMonth || first < monthStart(maxMonth);

  const Arrow = ({ dir, on }: { dir: -1 | 1; on: boolean }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? t('Mois précédent') : t('Mois suivant')}
      disabled={!on}
      onPress={() => onMonth(addMonths(first, dir))}
      style={{ width: 40, height: 40, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2, opacity: on ? 1 : 0.35 }}
    >
      <Text style={{ color: colors.text, fontFamily: fonts.bodyBold, fontWeight: '600', fontSize: 18 }}>{dir < 0 ? '‹' : '›'}</Text>
    </Pressable>
  );

  return (
    <View style={{ ...relief.card, padding: space.md, gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Arrow dir={-1} on={canPrev} />
        <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 18, textTransform: 'capitalize' }}>{title}</Text>
        <Arrow dir={1} on={canNext} />
      </View>
      {/* Deux corrections ici. Cette ligne n'avait PAS le `gap: 4` des lignes de jours
          en dessous : ses colonnes étaient donc plus larges que celles de la grille, et
          les sept libellés se touchaient — on lisait « LUNMARMERJEUVENSAMDIM ».
          Et elle est passée à `typo.columnHeader`, les 13 px réservés aux en-têtes de
          colonnes d'un tableau de chiffres : à 375 px, sept colonnes laissent 47 px, et
          « VEN » en 16 px avec un interlettrage de 1 les remplit d'un bord à l'autre.
          C'est le cas que la règle du plancher typographique prévoit explicitement. */}
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {weekdays.map((w) => (
          <Text
            key={w}
            style={{ flex: 1, textAlign: 'center', fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.columnHeader, textTransform: 'uppercase' }}
          >
            {w}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, r) => (
        <View key={r} style={{ flexDirection: 'row', gap: 4 }}>
          {cells.slice(r * 7, r * 7 + 7).map((d, i) => {
            if (!d) return <View key={i} style={{ flex: 1, minHeight: 54 }} />;
            const list = byDay.get(d) ?? [];
            const past = d < today;
            const isSel = d === selected;
            const acts = [...new Set(list.map((s) => s.activity ?? 'pt'))];
            const enabled = list.length > 0;
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: isSel, disabled: !enabled }}
                disabled={!enabled}
                onPress={() => onSelect(d)}
                style={{
                  flex: 1,
                  minHeight: 54,
                  borderRadius: 8,
                  paddingVertical: 5,
                  alignItems: 'center',
                  gap: 3,
                  backgroundColor: isSel ? colors.accent : enabled ? colors.surface2 : 'transparent',
                  borderWidth: d === today && !isSel ? 1 : 0,
                  borderColor: colors.muted,
                  opacity: past && !isSel ? 0.4 : 1,
                  overflow: 'hidden',
                  // La lueur est la petite : une case de calendrier fait 54 px de haut, la
                  // grande version debordait sur les cases voisines et les teintait.
                  ...(isSel ? shadow.glowSmall : null),
                }}
              >
                {/* Le voile passe sous le chiffre et sous les points d'activite. */}
                {isSel ? <Sheen radius={8} /> : null}
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', fontSize: 16, color: isSel ? colors.onAccent : enabled ? colors.text : colors.muted }}>
                  {Number(d.slice(8))}
                </Text>
                {enabled ? (
                  <>
                    <View style={{ flexDirection: 'row', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
                      {acts.map((a) => (
                        <View
                          key={a}
                          style={{
                            width: 7,
                            height: 7,
                            borderRadius: 3.5,
                            backgroundColor: isSel ? colors.onAccent : activityOf(a).color,
                            borderWidth: isSel ? 0 : 1,
                            borderColor: activityOf(a).textColor,
                          }}
                        />
                      ))}
                    </View>
                    <Text style={{ fontFamily: fonts.body, fontSize: 16, color: isSel ? colors.onAccent : colors.muted }}>{list.length}</Text>
                  </>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingTop: 2 }}>
        {['yoga', 'pilates', 'functional', 'pt'].map((k) => (
          <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View
              style={{
                width: 9,
                height: 9,
                borderRadius: 4.5,
                backgroundColor: activityOf(k).color,
                borderWidth: 1,
                borderColor: activityOf(k).textColor,
              }}
            />
            <Text style={{ fontFamily: fonts.body, fontSize: 16, color: colors.muted }}>{t(activityOf(k).label)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
