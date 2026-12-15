/**
 * LES BRIQUES DU DESIGN DES MAQUETTES DU 15.12.
 * =============================================
 *
 * Ce fichier n'est branche nulle part. Il contient les onze motifs qui REVIENNENT dans
 * les trois ecrans, sans aucun de leurs textes : ce sont des contenants, on leur passe
 * le contenu reel de l'app.
 *
 * Il lit `lib/theme-maquette.ts`, pas `lib/theme.ts`. Les deux peuvent donc coexister
 * le temps qu'on tranche, et un ecran peut etre refait a cote pour comparaison.
 *
 * Les onze motifs, dans l'ordre ou ils apparaissent :
 *   Fond · Carte · BandeauDegrade · IconeRonde · RangeeStats · BoutonPlein
 *   PastilleEtat · EtiquetteSection · LigneListe · CelluleJour · LigneActivite
 */
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '../lib/i18n';
import { colors, degrades, fonts, radius, relief, shadow, space, typo } from '../lib/theme-maquette';

let n = 0;

/** Un degre de degre en deux arrets, en SVG : React Native n'a pas de degrade CSS. */
function Degrade({ de, vers, vertical = false, rayon = 0 }: { de: string; vers: string; vertical?: boolean; rayon?: number }) {
  const id = `mq${n++}`;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2={vertical ? '0' : '1'} y2="1">
            <Stop offset="0" stopColor={de} />
            <Stop offset="1" stopColor={vers} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" rx={rayon} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/**
 * 1. LE FOND. Il n'est pas uni : la maquette porte un halo plus clair en haut, qui
 * s'eteint vers le bas. Sans lui, le bleu nuit parait plat et sale ; avec lui, il parait
 * profond. C'est le detail le moins visible et le plus structurant des trois images.
 */
export function Fond({ children, style }: { children?: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ flex: 1, backgroundColor: colors.bg }, style]}>
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 420 }}>
        <Degrade de={colors.bgHaut} vers={colors.bg} vertical />
      </View>
      {children}
    </View>
  );
}

/**
 * 2. LA CARTE. Dans cette maquette, la carte ne se detache du fond que de 1,14:1 : elle
 * tient uniquement par sa bordure. La bordure n'est donc PAS decorative ici, c'est elle
 * qui dessine la carte. La retirer efface l'element.
 */
export function Carte({ relevee, children, style }: { relevee?: boolean; children?: React.ReactNode; style?: ViewStyle }) {
  return <View style={[relevee ? relief.raised : relief.card, { padding: space.lg, gap: space.md }, style]}>{children}</View>;
}

/**
 * 3. LE BANDEAU EN DEGRADE. Icone dans un carre arrondi a gauche, deux lignes de texte,
 * action a droite. C'est le seul element de la maquette qui porte une couleur de fond
 * autre que les gris bleutes.
 */
export function BandeauDegrade({ icone, titre, texte, action, style }: { icone?: React.ReactNode; titre: string; texte?: string; action?: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[{ borderRadius: radius.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, borderTopColor: colors.lineHi }, style]}>
      <Degrade de={degrades.bandeau.de} vers={degrades.bandeau.vers} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg }}>
        {icone ? <IconeRonde carre>{icone}</IconeRonde> : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, ...typo.h3 }}>{titre}</Text>
          {texte ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.small }}>{texte}</Text> : null}
        </View>
        {action}
      </View>
    </View>
  );
}

/**
 * 4. L'ICONE RONDE. Le motif le plus repete des trois ecrans : un cercle (ou un carre
 * arrondi) a fond teinte et bordure dans la couleur de l'element. Il sert d'avatar de
 * client, de pastille de statistique, d'icone d'activite et d'icone de fiche.
 *
 * `teinte` donne la couleur ; par defaut c'est un gris neutre, et c'est ce qui distingue
 * un element sans etat d'un element qui en porte un.
 */
export function IconeRonde({ teinte, taille = 52, carre, children, style }: { teinte?: string; taille?: number; carre?: boolean; children?: React.ReactNode; style?: ViewStyle }) {
  const c = teinte ?? colors.muted;
  return (
    <View
      style={[
        {
          width: taille,
          height: taille,
          borderRadius: carre ? radius.icone : taille / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: teinte ? `${c}22` : colors.tintNeutral,
          borderWidth: 1.5,
          borderColor: teinte ? `${c}88` : colors.line,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/**
 * 5. LA RANGEE DE STATISTIQUES. Trois colonnes separees par un FILET VERTICAL, chacune
 * avec son icone ronde, son chiffre et son libelle. C'est la signature de la maquette :
 * le chiffre est gros, le libelle petit et gris, et le filet fait tout le travail de
 * separation — il n'y a pas trois cartes, il y a une carte et deux traits.
 */
export function RangeeStats({ items }: { items: { icone?: React.ReactNode; teinte?: string; valeur: string | number; libelle: string }[] }) {
  return (
    <Carte relevee>
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {items.map((it, i) => (
          <View key={it.libelle} style={{ flex: 1, alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.line }}>
            {it.icone ? <IconeRonde teinte={it.teinte} taille={44}>{it.icone}</IconeRonde> : null}
            <Text style={{ fontFamily: fonts.head, color: colors.text, ...typo.stat }}>{String(it.valeur)}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.statLabel, textAlign: 'center' }}>{it.libelle}</Text>
          </View>
        ))}
      </View>
    </Carte>
  );
}

/**
 * 6. LE BOUTON PLEIN. Pleine largeur, orange, avec un chevron a droite et souvent un
 * signe a gauche. Il est legerement bombe et rayonne sur le fond sombre.
 *
 * SON LIBELLE EST NOIR, PAS BLANC. La maquette le met en blanc ; mesure, ce blanc tombe
 * a 3,56:1 et 3,11:1 selon l'ecran, sous le seuil de 4,5:1. C'est le seul endroit ou ce
 * fichier ne copie pas la maquette, et c'est la regle que la charte appelle « la faute
 * qui revient ».
 */
export function BoutonPlein({ titre, avant, chevron = true, onPress, style }: { titre: string; avant?: React.ReactNode; chevron?: boolean; onPress?: () => void; style?: ViewStyle }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: 56,
          borderRadius: radius.button,
          overflow: 'hidden',
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.sm,
          paddingHorizontal: space.lg,
          opacity: pressed ? 0.9 : 1,
          ...shadow.glow,
        },
        style,
      ]}
    >
      <Degrade de={degrades.bouton.de} vers={degrades.bouton.vers} vertical rayon={radius.button} />
      {avant}
      <Text style={{ fontFamily: fonts.bodyBold, color: colors.onAccent, ...typo.body }}>{titre}</Text>
      {chevron ? <Text style={{ fontFamily: fonts.bodyBold, color: colors.onAccent, ...typo.body, position: 'absolute', right: space.lg }}>›</Text> : null}
    </Pressable>
  );
}

/**
 * 7. LA PASTILLE D'ETAT. Pilule cerclee : fond tres sombre teinte, bordure et texte dans
 * la couleur vive, petite icone a gauche. C'est le badge de la maquette, et il differe
 * de l'aplat plein qu'on a pose le 12.12.
 *
 * Attention en l'adoptant : c'est exactement la forme qui avait fait tomber le badge
 * orange a 3,84:1. Elle ne tient que si la couleur du texte est CLAIRE — les quatre
 * jetons d'etat de `theme-maquette.ts` le sont, l'orange ne l'est pas. D'ou l'absence
 * volontaire d'une variante orange ici.
 */
export function PastilleEtat({ texte, couleur, fond, bord, icone }: { texte: string; couleur: string; fond: string; bord: string; icone?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', flexShrink: 1, paddingHorizontal: space.sm, paddingVertical: 5, borderRadius: radius.badge, backgroundColor: fond, borderWidth: 1, borderColor: bord }}>
      {icone}
      <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, color: couleur, fontSize: 13, lineHeight: 17 }}>
        {texte}
      </Text>
    </View>
  );
}

/**
 * 8. L'ETIQUETTE DE SECTION. Petite icone, titre en CAPITALES ORANGE espacees, et une
 * ligne de sous-titre en gris dessous. Elle remplace le titre de section classique et
 * c'est elle qui donne a l'ecran Fiches son allure de bibliotheque.
 */
export function EtiquetteSection({ titre, sous, icone }: { titre: string; sous?: string; icone?: React.ReactNode }) {
  return (
    <View style={{ gap: 3, paddingTop: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        {icone}
        <Text style={{ fontFamily: fonts.label, color: colors.accent, ...typo.label }}>{titre}</Text>
      </View>
      {sous ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.small }}>{sous}</Text> : null}
    </View>
  );
}

/**
 * 9. LA LIGNE DE LISTE. Avatar rond colore, nom, ligne secondaire, pastilles d'etat en
 * dessous, chevron a droite. L'avatar porte une couleur PROPRE a la personne, ce qui
 * rend la liste lisible au premier coup d'oeil sans rien lire.
 */
export function LigneListe({ avatar, titre, sous, pastilles, onPress }: { avatar?: React.ReactNode; titre: string; sous?: string; pastilles?: React.ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, opacity: pressed ? 0.7 : 1 })}>
      {avatar}
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, ...typo.h3 }}>{titre}</Text>
        {sous ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.small }}>{sous}</Text> : null}
        {pastilles ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 }}>{pastilles}</View> : null}
      </View>
      <Text style={{ color: colors.faint, fontSize: 22 }}>›</Text>
    </Pressable>
  );
}

/**
 * 10. LA CELLULE DE JOUR. Le chiffre, et sous lui une PASTILLE DE COULEUR qui dit quelle
 * activite a lieu ce jour-la. Le jour selectionne prend un fond, une bordure et une lueur.
 *
 * La maquette met cette lueur en BLEU. Ici elle est orange : le bleu est reserve au logo
 * par la charte, et une lueur bleue sur un fond bleu nuit se voit a peine de toute facon.
 */
export function CelluleJour({ jour, point, choisi, dehors, onPress }: { jour: number; point?: string; choisi?: boolean; dehors?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        width: 44,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        borderRadius: 12,
        backgroundColor: choisi ? colors.accentTint : 'transparent',
        borderWidth: choisi ? 1.5 : 0,
        borderColor: colors.accentLine,
        ...(choisi ? shadow.glowSmall : null),
      }}
    >
      <Text style={{ fontFamily: choisi ? fonts.bodyBold : fonts.body, color: dehors ? colors.faint : colors.text, ...typo.body }}>{String(jour)}</Text>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: point ?? 'transparent' }} />
    </Pressable>
  );
}

/**
 * 11. LA LIGNE D'ACTIVITE. Barre verticale coloree a gauche, icone ronde dans la meme
 * couleur, NOM DE L'ACTIVITE DANS SA COULEUR, duree et lieu en gris, heure a droite, et
 * l'action au bout.
 *
 * Le nom ecrit dans la couleur de l'activite est ce qui rend la journee lisible d'un
 * coup d'oeil. Les quatre couleurs de la maquette passent le contraste sur la carte
 * (4,73 a 10,04:1), donc ce motif tient tel quel.
 */
export function LigneActivite({ couleur, nom, meta, heure, icone, action }: { couleur: string; nom: string; meta?: string; heure?: string; icone?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <View style={[relief.card, { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, overflow: 'hidden' }]}>
      <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: couleur }} />
      {icone ? <IconeRonde teinte={couleur} taille={44}>{icone}</IconeRonde> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: couleur, ...typo.h3 }}>{nom}</Text>
        {meta ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.small }}>{meta}</Text> : null}
      </View>
      {heure ? <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, ...typo.body }}>{heure}</Text> : null}
      {action}
    </View>
  );
}
