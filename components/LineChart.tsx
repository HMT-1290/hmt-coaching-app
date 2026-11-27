import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Text, dl } from '../lib/i18n';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { colors, fonts } from '../lib/theme';

/** Petite courbe d'évolution (une valeur par bilan), avec ligne de référence facultative. */
export function LineChart({
  points,
  color = colors.orange,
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
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 15 }}>{label}</Text>
        <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 22 }}>
          {last.toLocaleString(dl(), { maximumFractionDigits: 1 })} {unit}
          {points.length > 1 ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.blueText }}>
              {'  '}
              {diff >= 0 ? '+' : ''}
              {diff.toLocaleString(dl(), { maximumFractionDigits: 1 })}
            </Text>
          ) : null}
        </Text>
      </View>
      <Svg width={w} height={h} accessibilityLabel={desc} role="img">
        {reference != null ? (
          <Line x1={0} x2={w} y1={y(reference)} y2={y(reference)} stroke={colors.blueText} strokeWidth={1} strokeDasharray="4 4" />
        ) : null}
        {points.length > 1 ? (
          <Polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke={color} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
        ) : null}
        {points.map((p, i) => (
          <Circle key={i} cx={x(i)} cy={y(p.value)} r={4} fill={colors.bg} stroke={color} strokeWidth={2} />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12 }}>{new Date(points[0].date + 'T00:00:00').toLocaleDateString(dl())}</Text>
        {reference != null ? (
          <Text style={{ fontFamily: fonts.body, color: colors.blueText, fontSize: 12 }}>
            - - référence saine {reference.toLocaleString(dl(), { maximumFractionDigits: 1 })} {unit}
          </Text>
        ) : null}
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 12 }}>
          {new Date(points[points.length - 1].date + 'T00:00:00').toLocaleDateString(dl())}
        </Text>
      </View>
    </View>
  );
}
