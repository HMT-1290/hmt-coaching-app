import Svg, { Defs, LinearGradient, Polygon, Rect, Stop } from 'react-native-svg';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { Text, t } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/**
 * Le relief des surfaces oranges, repris de la seconde maquette d'Eric (11.12).
 *
 * Pourquoi en SVG et pas en calques empiles : la maquette demande un VOILE QUI S'ESTOMPE,
 * `linear-gradient(180deg, rgba(255,255,255,0.25), transparent)`. Empile en bandes d'une
 * View, il garde ses bords francs et se lit comme un bouton bicolore, pas comme une
 * lumiere. `react-native-svg` est deja une dependance du projet — c'est lui qui dessine
 * toutes les icones — donc le degrade ne coute aucune bibliotheque de plus.
 *
 * Ce que le voile NE FAIT PAS : changer la teinte. Ses deux arrets sont un blanc et un
 * noir transparents, jamais une couleur. Pose sur l'orange, il l'eclaircit en haut et
 * l'assombrit en bas sans le faire virer, et le texte noir garde son contraste des deux
 * cotes : 9,20:1 au point le plus clair du voile, 5,19:1 au plus sombre. Un voile teinte
 * aurait fait passer un des deux bouts sous le seuil sans que ca se voie.
 */

// Les identifiants de degrade sont globaux au document une fois rendus en HTML par
// react-native-web. Un compteur evite que deux boutons se disputent le meme `id` — ils
// dessineraient alors tous le degrade du premier.
let n = 0;

export function Sheen({ radius = 0 }: { radius?: number }) {
  const id = `sheen${n++}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.26" />
            <Stop offset="0.52" stopColor="#FFFFFF" stopOpacity="0.03" />
            <Stop offset="0.52" stopColor="#000000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000000" stopOpacity="0.16" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" rx={radius} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * Pastille hexagonale pour un prix, telle que la maquette la pose sur les fiches payantes.
 *
 * Trois ecarts avec la maquette, tous les trois assumes :
 *   1. Le texte est NOIR, pas blanc. Mesure sur le degrade de l'hexagone lui-meme :
 *      le noir tient 9,98:1 sur l'arret clair et 5,79:1 sur l'arret sombre, le blanc
 *      tombe a 2,10:1 et 3,62:1. Il echoue aux DEUX bouts. C'est la faute qui revient
 *      dans ce projet, et la seule regle de la charte qui ne se negocie pas.
 *   2. Le prix est a 16 px, pas a 13. C'est le plancher de l'app, pose pour une cible de
 *      55-70 ans. L'hexagone est donc plus grand que celui de la maquette : c'est le
 *      dessin qui s'adapte au texte, jamais l'inverse.
 *   3. Pas de point blanc au-dessus du prix. Dans la maquette il decore ; ici il aurait
 *      ressemble aux points d'etat des badges, qui eux veulent dire quelque chose.
 */
export function HexBadge({ label }: { label: string }) {
  const id = `hex${n++}`;
  const L = 92;
  const H = 82;
  return (
    <View style={{ width: L, height: H, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor="#FF9A4D" />
            <Stop offset="0.45" stopColor={colors.accent} />
            <Stop offset="1" stopColor="#E55A00" />
          </LinearGradient>
        </Defs>
        <Polygon points={`${L / 2},0 ${L},${H * 0.25} ${L},${H * 0.75} ${L / 2},${H} 0,${H * 0.75} 0,${H * 0.25}`} fill={`url(#${id})`} />
      </Svg>
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, color: colors.onAccent, fontSize: 16, lineHeight: 20 }}>
        {t(label)}
      </Text>
    </View>
  );
}

/**
 * Le bandeau colore d'une carte de pack. Un aplat SATURE ne peut porter AUCUN texte :
 * mesure faite, un degrade qui va de la couleur pleine a 62 % d'elle-meme echoue des deux
 * cotes a la fois, en noir comme en blanc — 2,65:1 au pire. C'est pour ca que la reference
 * ne met pas une bande vive mais une bande PROFONDE : sa carte d'evenement est un bleu
 * nuit, pas un bleu franc, et c'est ce qui la fait lire comme premium plutot que comme une
 * promo de supermarche.
 *
 * Donc la couleur du pack est melangee au fond de carte, de 42 % en haut a gauche vers
 * 18 % en bas a droite. Le blanc y tient a 7,89:1 au pire des quatre packs. La couleur reste
 * parfaitement identifiable, et elle ne se dispute plus la lisibilite avec le texte.
 */
/**
 * Le fond vers lequel on melange est LU DANS LE THEME, il n'est pas recopie ici.
 *
 * Il l'etait, et il est reste a `#1C1C1E` — la carte grise — pendant tout le passage au
 * bleu nuit du 15.12. Les bandeaux continuaient donc a se construire depuis une couleur
 * que l'app n'affiche plus nulle part. Mesure apres coup : le blanc y tenait quand meme,
 * il passe meme de 7,89:1 a 8,62:1 au pire des quatre packs sur le nouveau fond. Rien
 * n'etait illisible, mais rien ne le garantissait non plus — c'est exactement le genre
 * de derive que la charte signale, « le fond vit a quatre endroits et ils doivent rester
 * d'accord ». Lu depuis `colors.surface`, il en vit un de moins.
 */
const FOND_CARTE = [1, 3, 5].map((i) => parseInt(colors.surface.slice(i, i + 2), 16));
const melange = (couleur: string, f: number) => {
  const c = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
  return '#' + c.map((v, i) => Math.round(f * v + (1 - f) * FOND_CARTE[i]).toString(16).padStart(2, '0')).join('');
};

export function PackBand({ color, children, style }: { color: string; children?: React.ReactNode; style?: ViewStyle }) {
  const id = `pack${n++}`;
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={melange(color, 0.42)} />
              <Stop offset="1" stopColor={melange(color, 0.18)} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
        </Svg>
      </View>
      {/* Le filet de crete, comme sur les cartes : c'est lui qui pose le bandeau en relief
          au lieu de le laisser flotter. Il prend la couleur DU PACK, pas du blanc. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, backgroundColor: color, opacity: 0.9 }} />
      {children}
    </View>
  );
}
