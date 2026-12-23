import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { Text, dl, t } from '../lib/i18n';
import { colors, fonts, typo } from '../lib/theme';

/**
 * Un aplat par mesure, repris du logiciel Body Manager d'Eric : la courbe remplie, la
 * valeur de depart et la valeur d'arrivee ecrites aux deux bouts, et l'ecart depuis le
 * dernier bilan en haut a droite. Choisi par Eric le 15.12 sur une maquette, en
 * remplacement des barres de variation posees le matin meme.
 *
 * CE QUE JE N'AI PAS REPRIS DE BODY MANAGER : ses quatre couleurs. Gris, bleu, jaune,
 * beige y sont des etiquettes de rangement, elles ne disent rien de ce qui se passe.
 * Ici la teinte porte le sens — vert si la periode va dans le bon sens pour CETTE
 * donnee, ambre sinon — et le poids reste orange, neutre, parce que perdre 3 kg est un
 * progres pour un client et une regression pour un autre, et que l'app ne sait pas
 * lequel elle regarde.
 *
 * L'AXE NE PART PAS DE ZERO, et c'est assume. Un poids de 76 a 80 kg trace depuis zero
 * donnerait un trait plat ou on ne verrait rien. La contrepartie est connue : la HAUTEUR
 * de l'aplat ne veut rien dire, seul son mouvement en dit quelque chose. C'est pour ca
 * que les deux valeurs sont ECRITES aux extremites et que l'ecart est chiffre en haut :
 * les chiffres portent la verite, le dessin porte la direction. Ne jamais faire ca avec
 * des barres, ou la hauteur est lue comme une quantite — c'est l'histogramme tronque.
 */
export function AreaChart({
  points,
  reference,
  unit,
  label,
  decimales = 1,
  /** Le sens qui est une bonne nouvelle : 'up' pour le muscle, 'down' pour la masse grasse.
   *  Sans lui la courbe reste orange, neutre. */
  bon,
}: {
  points: { date: string; value: number }[];
  reference?: number | null;
  unit: string;
  label: string;
  decimales?: number;
  bon?: 'up' | 'down';
}) {
  const [w, setW] = useState(300);
  const h = 72;
  const padX = 10;
  const padY = 18;
  if (points.length === 0) return null;

  const nb = (v: number) => v.toLocaleString(dl(), { maximumFractionDigits: decimales });
  const premier = points[0].value;
  const actuel = points[points.length - 1].value;

  /** La teinte d'un mouvement : vert s'il va dans le bon sens, ambre sinon, orange si
   *  cette donnee n'a pas de bon sens ou si le mouvement est negligeable. */
  const teinte = (d: number) => {
    if (!bon || Math.abs(d) < 0.05) return colors.accent;
    return (bon === 'up' ? d > 0 : d < 0) ? colors.success : colors.warning;
  };

  // Deux teintes independantes : la courbe juge TOUTE la periode, la pastille juge le
  // DERNIER bilan. Une masse grasse qui a beaucoup baisse puis est remontee d'un demi
  // point donne une courbe verte et une pastille ambre, et c'est l'information utile.
  const teinteCourbe = teinte(actuel - premier);
  const dernier = points.length > 1 ? actuel - points[points.length - 2].value : null;

  const ecart = reference != null ? actuel - reference : null;
  const ligneRef =
    reference != null
      ? `${t('référence saine')} ${nb(reference)}${unit ? ' ' + unit : ''} · ${
          Math.abs(ecart as number) < 0.05
            ? t('tu y es')
            : `${(ecart as number) > 0 ? '+' : '−'}${nb(Math.abs(ecart as number))}${unit ? ' ' + unit : ''}`
        }`
      : null;

  const entete = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{label}</Text>
      {dernier == null ? (
        <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>
          {nb(actuel)}
          {unit ? ' ' + unit : ''}
        </Text>
      ) : (
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: teinte(dernier), fontSize: 16 }}>
          {dernier >= 0 ? '+' : '−'}
          {nb(Math.abs(dernier))}
          {unit ? ' ' + unit : ''}
        </Text>
      )}
    </View>
  );

  if (points.length === 1) {
    return (
      <View style={{ gap: 6 }}>
        {entete}
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
          {t('Un seul bilan pour l’instant : la courbe apparaîtra au prochain.')}
        </Text>
        {ligneRef ? <Text style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>{ligneRef}</Text> : null}
      </View>
    );
  }

  const vals = points.map((p) => p.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  // Une serie parfaitement plate donnerait une division par zero : on lui invente une
  // amplitude minuscule pour que la courbe se dessine au milieu plutot que de disparaitre.
  const amp = max - min < 0.01 ? 1 : max - min;
  const x = (i: number) => padX + (i * (w - 2 * padX)) / (points.length - 1);
  const y = (v: number) => h - padY - ((v - min) / amp) * (h - 2 * padY);

  const trace = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const aplat = `${trace} L${x(points.length - 1).toFixed(1)} ${h} L${x(0).toFixed(1)} ${h} Z`;

  const jour = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(dl(), { day: '2-digit', month: '2-digit' });
  const desc = `${label} : ${points.map((p) => `${jour(p.date)} ${nb(p.value)} ${unit}`).join(', ')}`;

  return (
    <View style={{ gap: 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {entete}

      <Svg width={w} height={h} accessibilityLabel={desc} role="img">
        <Path d={aplat} fill={teinteCourbe} fillOpacity={0.16} />
        <Path d={trace} fill="none" stroke={teinteCourbe} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <Circle cx={x(0)} cy={y(premier)} r={3.5} fill={teinteCourbe} />
        <Circle cx={x(points.length - 1)} cy={y(actuel)} r={3.5} fill={teinteCourbe} />
        <Line x1={0} x2={w} y1={h - 0.5} y2={h - 0.5} stroke={colors.line} strokeWidth={1} />
      </Svg>

      {/* Les deux valeurs, posees sous le dessin plutot que dedans : en SVG react-native
          le texte ne se mesure pas avant le rendu, et une valeur placee a l'interieur
          sortait du cadre des que le nombre passait a cinq caracteres. */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>
          {jour(points[0].date)} · {nb(premier)}
        </Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption }}>
          {jour(points[points.length - 1].date)} · {nb(actuel)}
          {unit ? ' ' + unit : ''}
        </Text>
      </View>

      {ligneRef ? <Text style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>{ligneRef}</Text> : null}
    </View>
  );
}

/**
 * La bande « depuis le dernier bilan » : la colonne « Evolution » de Body Manager, posee
 * SOUS les courbes au lieu d'etre a droite, parce qu'a 375 px il n'y a pas de colonne de
 * droite.
 *
 * ELLE NE PREND QUE QUATRE MESURES, pas les huit. Huit barres a 375 px font 39 px
 * chacune : « metabolisme » n'y tient dans aucune police, et les chiffres se touchent.
 * Les quatre autres gardent leur pastille d'ecart en haut de leur propre carte, qui dit
 * exactement la meme chose.
 *
 * Les hauteurs sont comparees entre elles alors que les unites different (kg, %, L).
 * C'est ce que fait Body Manager et c'est ce qu'Eric a valide, mais ca ne veut rien dire
 * en soi : seul le CHIFFRE ecrit sur chaque barre est vrai. D'ou des barres volontairement
 * basses et des chiffres a taille pleine, pour que l'oeil lise les seconds.
 */
export function DeltaStrip({ items }: { items: { label: string; delta: number | null; unit: string; bon?: 'up' | 'down' }[] }) {
  const [w, setW] = useState(300);
  const vus = items.filter((i) => i.delta != null) as { label: string; delta: number; unit: string; bon?: 'up' | 'down' }[];
  if (vus.length === 0) return null;

  const h = 92;
  const zeroY = 46;
  const ampli = Math.max(...vus.map((i) => Math.abs(i.delta)), 0.1);
  const largeur = Math.max(10, Math.min(38, (w - 16) / vus.length - 14));
  const cx = (i: number) => 8 + ((i + 0.5) * (w - 16)) / vus.length;
  const nb = (v: number) => v.toLocaleString(dl(), { maximumFractionDigits: 1 });

  const teinte = (i: { delta: number; bon?: 'up' | 'down' }) => {
    if (!i.bon || Math.abs(i.delta) < 0.05) return colors.accent;
    return (i.bon === 'up' ? i.delta > 0 : i.delta < 0) ? colors.success : colors.warning;
  };

  const desc = vus.map((i) => `${t(i.label)} ${i.delta >= 0 ? '+' : '−'}${nb(Math.abs(i.delta))} ${i.unit}`).join(', ');

  return (
    <View style={{ gap: 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      <Svg width={w} height={h} accessibilityLabel={desc} role="img">
        <Line x1={0} x2={w} y1={zeroY} y2={zeroY} stroke={colors.line} strokeWidth={1} />
        {vus.map((i, k) => {
          const ht = Math.max(3, (Math.abs(i.delta) / ampli) * 26);
          return (
            <Rect
              key={k}
              x={cx(k) - largeur / 2}
              y={i.delta >= 0 ? zeroY - ht : zeroY}
              width={largeur}
              height={ht}
              rx={3}
              fill={teinte(i)}
            />
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', marginTop: -34 }}>
        {vus.map((i, k) => (
          <View key={k} style={{ flex: 1, gap: 1 }}>
            <Text style={{ textAlign: 'center', fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption }}>
              {i.delta >= 0 ? '+' : '−'}
              {nb(Math.abs(i.delta))}
            </Text>
            <Text numberOfLines={2} style={{ textAlign: 'center', fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{t(i.label)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
