import Svg, { Defs, Ellipse, LinearGradient, Path, Stop } from 'react-native-svg';
import { View } from 'react-native';
import { Text } from '../lib/i18n';
import { silhouette, type Shape } from '../lib/silhouette';
import { colors, fonts } from '../lib/theme';

export type { Shape };

/** Silhouette humaine avec un léger modelé (dégradé) : centre plus clair, bords plus sombres. */
function Figure({ shape, id, light, dark, stroke }: { shape: Shape; id: string; light: string; dark: string; stroke: string }) {
  const g = silhouette(shape);
  const fill = `url(#${id})`;
  return (
    <Svg width={120} height={240} viewBox="0 0 120 240">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={dark} />
          <Stop offset="0.5" stopColor={light} />
          <Stop offset="1" stopColor={dark} />
        </LinearGradient>
      </Defs>
      <Path d={g.armRight} fill={fill} stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
      <Path d={g.armLeft} fill={fill} stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
      <Path d={g.body} fill={fill} stroke={stroke} strokeWidth={1.2} strokeLinejoin="round" />
      <Ellipse cx={g.head.cx} cy={g.head.cy} rx={g.head.rx} ry={g.head.ry} fill={fill} stroke={stroke} strokeWidth={1.2} />
    </Svg>
  );
}

/** Deux silhouettes côte à côte : départ et aujourd'hui (les écarts sont accentués pour être visibles). */
export function BodyAvatar({ now, startLabel, nowLabel }: { now: Shape; startLabel: string; nowLabel: string }) {
  const base: Shape = { chest: 1, waist: 1, hips: 1, thigh: 1, arm: 1 };
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Figure shape={base} id="sil-start" light="#26304A" dark="#141B2B" stroke={colors.muted} />
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.muted, fontSize: 13 }}>{startLabel}</Text>
      </View>
      <View style={{ alignItems: 'center', gap: 6 }}>
        <Figure shape={now} id="sil-now" light="#5A2C10" dark="#2A160B" stroke={colors.orange} />
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.orange, fontSize: 13 }}>{nowLabel}</Text>
      </View>
    </View>
  );
}
