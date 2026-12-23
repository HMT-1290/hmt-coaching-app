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

/**
 * NE DESSINE RIEN, et c'est le resultat de trois essais.
 *
 * Un voile en degre pose SUR un aplat ne sait pas faire du galbe sur une pilule.
 * Essai 1, blanc en haut et noir en bas : le bouton bleu prenait l'air verni des
 * boutons web de 2008. Essai 2, blanc qui s'eteint a mi-hauteur : une arete brillante
 * en travers du bouton. Essai 3, rampe unique du haut jusqu'en bas : un lisere clair
 * en forme de pilule, dessine a l'interieur du bouton — le rectangle SVG et le bord
 * arrondi du bouton ne tombent jamais exactement l'un sur l'autre.
 *
 * Le relief d'un bouton vient donc d'ailleurs, et il y vient mieux : l'ombre COLOREE
 * de `shadow.glow` par-dessous, et un cheveu clair sur le bord haut, pose comme une
 * bordure et non comme une image. Voir `Button` dans `components/ui.tsx`.
 *
 * Le composant reste appele aux memes endroits : le jour ou un voile revient, il n'y
 * a que ce fichier a toucher.
 */
export function Sheen(_props: { radius?: number }) {
  return null;
}

/**
 * Pastille hexagonale pour un prix, sur les fiches payantes.
 *
 * SES DEUX ARRETS ETAIENT RESTES ORANGE, et c'est la panne la plus instructive de la
 * journee. Le degre allait de #FF9A4D a #E55A00 en passant par `colors.accent`. Les
 * deux bouts etaient ecrits en DUR, seul le milieu suivait le theme : l'hexagone a
 * donc traverse le passage au bleu puis au corail en restant rouille, avec un milieu
 * qui changeait de couleur sous lui. Une valeur en dur au milieu de jetons ne se voit
 * jamais tant que le theme ne bouge pas, et se voit d'un coup le jour ou il bouge.
 *
 * Les deux arrets DERIVENT maintenant de l'accent : la couleur pleine en haut, la meme
 * a 74 % en bas. Si l'accent change encore, l'hexagone suit tout seul. Quiconque y
 * remet un litteral reproduira exactement ce bug.
 *
 * Le texte est BLANC ici, et c'est l'inverse d'avant. Tant que l'hexagone etait orange,
 * le blanc tombait a 2,10:1 et le noir tenait ; sur le corail c'est le noir qui echoue
 * — 3,69:1 en haut, 2,40:1 en bas — et le blanc qui passe, 5,36:1 sur l'arret clair,
 * 8,25:1 sur l'arret sombre. La regle n'a pas change, c'est la couleur en dessous.
 *
 * Deux ecarts avec la maquette d'origine, toujours valables :
 *   — le prix est a 15 px et non 13, d'ou un hexagone plus grand que celui de la
 *     maquette : le dessin s'adapte au texte, jamais l'inverse. Il etait a 16 tant que
 *     l'app avait un plancher a 16 ; l'echelle du brief du 23.12 l'a pose a 15, qui
 *     reste au-dessus du 13 de la maquette ;
 *   — pas de point blanc au-dessus du prix, il aurait ressemble aux points d'etat des
 *     badges, qui eux veulent dire quelque chose.
 */
/** Assombrit une couleur du theme d'un facteur donne, a teinte constante. */
const assombrir = (couleur: string, f: number) =>
  '#' +
  [1, 3, 5]
    .map((i) => Math.round(parseInt(couleur.slice(i, i + 2), 16) * f).toString(16).padStart(2, '0'))
    .join('');
export function HexBadge({ label }: { label: string }) {
  const id = `hex${n++}`;
  const L = 92;
  const H = 82;
  return (
    <View style={{ width: L, height: H, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={L} height={H} viewBox={`0 0 ${L} ${H}`} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.35" y2="1">
            <Stop offset="0" stopColor={colors.accent} />
            <Stop offset="1" stopColor={assombrir(colors.accent, 0.74)} />
          </LinearGradient>
        </Defs>
        <Polygon points={`${L / 2},0 ${L},${H * 0.25} ${L},${H * 0.75} ${L / 2},${H} 0,${H * 0.75} 0,${H * 0.25}`} fill={`url(#${id})`} />
      </Svg>
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.onAccent, fontSize: 15, lineHeight: 20 }}>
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

/**
 * ATTENTION, LE SENS DE CE BANDEAU S'EST INVERSE LE 23.12.
 *
 * Il melange sa couleur a 42 % puis 18 % SUR `colors.surface`. Tant que la carte etait
 * sombre, le melange ASSOMBRISSAIT et le texte pose dessus etait blanc. Depuis que la
 * carte est blanche, le melange ECLAIRCIT : les quatre bandeaux sortent entre #ADC3D9
 * et #F2DEE4, et le blanc n'y tient plus que 1,78 a 1,85:1. Autant dire rien.
 *
 * Le texte d'un bandeau est donc FONCE, et il l'est partout : `colors.text` y donne
 * 15,4:1 au pire des quatre. Le gris `colors.muted` ne suffit PAS non plus — 4,19:1
 * dans le coin le plus clair du degrade, sous le seuil de 4,5.
 */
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
