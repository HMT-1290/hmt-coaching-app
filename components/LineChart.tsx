import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Text, dl, t } from '../lib/i18n';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { colors, fonts, space } from '../lib/theme';

/** Petite courbe d'évolution (une valeur par bilan), avec ligne de référence facultative. */
export function LineChart({
  points,
  color = colors.accent,
  reference,
  unit,
  label,
}: {
  points: { date: string; value: number }[];
  color?: string;
  reference?: number | null;
  unit: string;
  label: string;
}) {
  const [w, setW] = useState(300);
  const h = 110;
  const pad = 12;
  if (points.length === 0) return null;
  const vals = points.map((p) => p.value).concat(reference != null ? [reference] : []);
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (max - min < 1) {
    min -= 0.5;
    max += 0.5;
  }
  const x = (i: number) => (points.length === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => pad + ((max - v) / (max - min)) * (h - 2 * pad);
  const last = points[points.length - 1].value;
  const first = points[0].value;
  const diff = last - first;
  const desc = `${label} : ${points.map((p) => `${new Date(p.date + 'T00:00:00').toLocaleDateString(dl())} ${p.value} ${unit}`).join(', ')}`;

  return (
    <View style={{ gap: 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{label}</Text>
        <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 22 }}>
          {last.toLocaleString(dl(), { maximumFractionDigits: 1 })} {unit}
          {points.length > 1 ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', fontSize: 16, color: colors.accent }}>
              {'  '}
              {diff >= 0 ? '+' : ''}
              {diff.toLocaleString(dl(), { maximumFractionDigits: 1 })}
            </Text>
          ) : null}
        </Text>
      </View>
      <Svg width={w} height={h} accessibilityLabel={desc} role="img">
        {reference != null ? (
          <Line x1={0} x2={w} y1={y(reference)} y2={y(reference)} stroke={colors.accent} strokeWidth={1} strokeDasharray="4 4" />
        ) : null}
        {points.length > 1 ? (
          <Polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        ) : null}
        {points.map((p, i) => (
          <Circle key={i} cx={x(i)} cy={y(p.value)} r={4} fill={colors.bg} stroke={color} strokeWidth={2} />
        ))}
      </Svg>
      {/* La légende était coincée entre les deux dates sur une seule ligne : à 375 px
          elle se repliait et on lisait « 17.08.2026- - référence saine 83,8 kg ». Les
          dates gardent leur ligne, la légende a la sienne, et le tiret ASCII est
          remplacé par un vrai trait pointillé de la même couleur que celui du graphe. */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{new Date(points[0].date + 'T00:00:00').toLocaleDateString(dl())}</Text>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
          {new Date(points[points.length - 1].date + 'T00:00:00').toLocaleDateString(dl())}
        </Text>
      </View>
      {reference != null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Svg width={22} height={2} accessibilityElementsHidden>
            <Line x1={0} x2={22} y1={1} y2={1} stroke={colors.accent} strokeWidth={2} strokeDasharray="4 4" />
          </Svg>
          <Text style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>
            {`${t('référence saine')} ${reference.toLocaleString(dl(), { maximumFractionDigits: 1 })} ${unit}`}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
