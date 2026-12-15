import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { Text, dl, t } from '../lib/i18n';
import { colors, fonts, space } from '../lib/theme';

/**
 * Histogramme de VARIATION : une barre par bilan, montrant ce qui a change depuis le
 * precedent, de part et d'autre d'une ligne zero.
 *
 * POURQUOI LA VARIATION ET PAS LA VALEUR. Eric a demande des histogrammes a la place des
 * courbes le 15.12. Des barres de VALEUR posaient un choix impossible : partant de zero,
 * six mois de travail sur un poids de 78 a 76 kg donnent six barres identiques et on ne
 * voit plus rien ; resserrees sur la plage, une barre deux fois plus haute ne veut plus
 * dire deux fois plus lourd, et c'est le mensonge classique de l'histogramme tronque.
 * La variation echappe aux deux : elle part d'un vrai zero, elle est proportionnelle, et
 * c'est la question qu'on se pose devant un client — qu'est-ce qui a bouge depuis la
 * derniere fois. Choisi par Eric parmi les trois.
 *
 * LA REFERENCE SAINE N'EST PLUS UN TRAIT. Elle ne peut pas l'etre : c'est une valeur
 * absolue (25 % de masse grasse) et ce graphique va de -2 a +2. Un trait a 25 dessus ne
 * voudrait rien dire. Elle passe donc en texte sous les barres, avec l'ecart restant.
 * Eric voulait garder la reference ET les barres de variation : c'est la seule facon
 * d'avoir les deux sans tracer quelque chose de faux.
 */
export function DeltaChart({
  points,
  reference,
  unit,
  label,
  /** Le sens qui est une bonne nouvelle : 'up' pour le muscle, 'down' pour la masse grasse.
   *  Sans lui les barres restent neutres — c'est le cas du poids, dont le bon sens depend
   *  de l'objectif du client et que l'app ne connait pas ici. */
  bon,
}: {
  points: { date: string; value: number }[];
  reference?: number | null;
  unit: string;
  label: string;
  bon?: 'up' | 'down';
}) {
  const [w, setW] = useState(300);
  const h = 120;
  const pad = 14;
  if (points.length === 0) return null;

  const nb = (v: number) => v.toLocaleString(dl(), { maximumFractionDigits: 1 });
  const jour = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(dl(), { day: '2-digit', month: '2-digit' });
  const actuel = points[points.length - 1].value;

  // Une variation a besoin de deux bilans. Avec un seul, la valeur est dite en clair
  // plutot que de dessiner un graphique vide qui aurait l'air casse.
  const barres = points.slice(1).map((p, i) => ({ date: p.date, delta: p.value - points[i].value }));

  const ecart = reference != null ? actuel - reference : null;
  const ligneRef =
    reference != null
      ? // « 8,7 % au-dessus » cassait en « au- / dessus » a 375 px, vu a l'ecran le 15.12.
        // Le signe dit la meme chose en trois caracteres, et le graphique juste au-dessus
        // utilise deja + et - : la lecture est la meme.
        `${t('référence saine')} ${nb(reference)} ${unit} · ${
          Math.abs(ecart as number) < 0.05
            ? t('tu y es')
            : `${(ecart as number) > 0 ? '+' : '−'}${nb(Math.abs(ecart as number))} ${unit}`
        }`
      : null;

  const entete = (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
      <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{label}</Text>
      <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 22 }}>
        {nb(actuel)} {unit}
      </Text>
    </View>
  );

  if (barres.length === 0) {
    return (
      <View style={{ gap: 6 }}>
        {entete}
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
          {t('Un seul bilan pour l’instant : la variation apparaîtra au prochain.')}
        </Text>
        {ligneRef ? <Text style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>{ligneRef}</Text> : null}
      </View>
    );
  }

  // L'echelle est symetrique autour de zero : une hausse de 1 kg et une baisse de 1 kg
  // donnent la meme hauteur. Sans ca, une seule grosse variation dans un sens ecraserait
  // visuellement toutes celles de l'autre.
  const ampli = Math.max(...barres.map((b) => Math.abs(b.delta)), 0.1);
  const zeroY = h / 2;
  const hauteur = (d: number) => (Math.abs(d) / ampli) * (h / 2 - pad);
  const largeur = Math.max(8, Math.min(34, (w - 2 * pad) / barres.length - 8));
  const cx = (i: number) => pad + ((i + 0.5) * (w - 2 * pad)) / barres.length;

  const teinte = (d: number) => {
    if (!bon || Math.abs(d) < 0.05) return colors.accent;
    const bonne = bon === 'up' ? d > 0 : d < 0;
    return bonne ? colors.success : colors.warning;
  };

  const desc = `${label} : ${barres.map((b) => `${jour(b.date)} ${b.delta >= 0 ? '+' : ''}${nb(b.delta)} ${unit}`).join(', ')}`;

  return (
    <View style={{ gap: 6 }} onLayout={(e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width)}>
      {entete}

      <Svg width={w} height={h} accessibilityLabel={desc} role="img">
        {/* La ligne zero est le repere de lecture : au-dessus ça monte, en dessous ça baisse. */}
        <Line x1={0} x2={w} y1={zeroY} y2={zeroY} stroke={colors.line} strokeWidth={1} />
        {barres.map((b, i) => {
          const ht = hauteur(b.delta);
          return (
            <Rect
              key={i}
              x={cx(i) - largeur / 2}
              y={b.delta >= 0 ? zeroY - ht : zeroY}
              width={largeur}
              height={Math.max(2, ht)}
              rx={3}
              fill={teinte(b.delta)}
            />
          );
        })}
      </Svg>

      {/* Les dates sous chaque barre, en 13 px : l'exception « en-tetes de colonnes » de
          la charte. Au-dela de six bilans on n'affiche que la premiere et la derniere,
          sinon elles se chevauchent et deviennent illisibles. */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {barres.length <= 6 ? (
          barres.map((b, i) => (
            // L'ecart ET sa date : sans la date on lisait « +0,4 » sans savoir de quand.
            // La date ne tient plus des 5 barres, elle s'efface alors au profit du chiffre.
            <View key={i} style={{ flex: 1, gap: 1 }}>
              <Text style={{ textAlign: 'center', fontFamily: fonts.bodyBold, color: colors.muted, fontSize: 13 }}>
                {b.delta >= 0 ? '+' : ''}
                {nb(b.delta)}
              </Text>
              {barres.length <= 4 ? (
                <Text style={{ textAlign: 'center', fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>{jour(b.date)}</Text>
              ) : null}
            </View>
          ))
        ) : (
          <>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>{jour(barres[0].date)}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 13 }}>{jour(barres[barres.length - 1].date)}</Text>
          </>
        )}
      </View>

      {ligneRef ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Text style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>{ligneRef}</Text>
        </View>
      ) : null}
    </View>
  );
}
