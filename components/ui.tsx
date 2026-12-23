import { createElement, useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, View, type TextInputProps, type ViewStyle } from 'react-native';
import { Text, TextInput, t } from '../lib/i18n';
import { Icon } from './Icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Sheen } from './Relief';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors, fonts, radius, relief, shadow, space, touch, typo } from '../lib/theme';

/**
 * Survol. Le web a un curseur, le tactile n'en a pas : `hovered` reste simplement faux
 * sur téléphone, sans code conditionnel. Le callback de style de `Pressable` n'expose
 * que `pressed`, d'où cet état local plutôt qu'un cast sur son type.
 */
function useHover() {
  const [hovered, setHovered] = useState(false);
  return { hovered, hoverProps: { onHoverIn: () => setHovered(true), onHoverOut: () => setHovered(false) } };
}

/**
 * Le LAVIS du haut de page.
 *
 * Dans l'app de SSC le fond n'est pas d'un gris uniforme : le haut de l'ecran est
 * legerement plus teinte et se fond vers le fond de page sur ~260 px. C'est discret
 * au point qu'on ne le voit pas en le cherchant, et tres visible quand il manque —
 * sans lui, l'en-tete et le titre flottent sur du vide.
 *
 * Chez eux le lavis est rose, parce que leur marque est rouge. Ici il est bleu.
 * Opacite max 0,07 : assez pour exister, trop peu pour toucher un contraste.
 */
function Lavis() {
  const id = 'lavis-haut';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 260 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.accent} stopOpacity="0.07" />
            <Stop offset="1" stopColor={colors.accent} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

export function Screen({ children, wide }: { children: ReactNode; wide?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[
        styles.screen,
        { paddingTop: insets.top + space.xl, maxWidth: wide ? 900 : 560 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      <Lavis />
      {children}
    </ScrollView>
  );
}

/**
 * Bouton rond de l'en-tete, tel que l'app SSC le pose en haut a droite : un disque
 * BLANC de la meme matiere que les cartes, une icone au trait, et une pastille de
 * compte quand il y a quelque chose a voir.
 *
 * La pastille est rouge chez eux et le reste ici : c'est le seul endroit de l'app ou
 * une couleur d'alerte sert a compter, et la confondre avec le bleu de marque ferait
 * passer « 3 messages non lus » pour une decoration. Son texte est blanc sur
 * `danger`, 6,02:1.
 */
export function RoundButton({
  icon,
  onPress,
  label,
  badge,
}: {
  icon: string;
  onPress: () => void;
  /** Lu par les lecteurs d'ecran : un disque avec une icone ne dit rien sans lui. */
  label: string;
  badge?: number;
}) {
  const { hovered, hoverProps } = useHover();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(label)}
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => ({
        width: touch.min,
        height: touch.min,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: hovered && !pressed ? colors.hover : colors.surface,
        opacity: pressed ? 0.7 : 1,
        ...shadow.card,
      })}
    >
      <Icon name={icon} color={colors.text} size={22} />
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: 2,
            right: 0,
            minWidth: 20,
            height: 20,
            paddingHorizontal: 5,
            borderRadius: radius.pill,
            backgroundColor: colors.danger,
            alignItems: 'center',
            justifyContent: 'center',
            // Le liseré blanc détache la pastille du disque quand les deux se touchent.
            borderWidth: 2,
            borderColor: colors.surface,
          }}
        >
          <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: '#FFFFFF', fontSize: 11, lineHeight: 14 }}>
            {badge > 9 ? '9+' : String(badge)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Title({ children, accent, size = 34, sub }: { children: string; accent?: string; size?: number; sub?: string }) {
  // `size` reste accepté pour les appels existants, mais ne descend jamais sous h2.
  const fontSize = Math.max(typo.h2.fontSize, Math.round(size * 0.9));
  return (
    <View style={{ gap: space.sm }}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize, lineHeight: Math.round(fontSize * 1.18), letterSpacing: fontSize >= 24 ? -0.8 : 0 }]}
      >
        {children}
        {accent ? <Text style={styles.titleAccent}> {accent}</Text> : null}
      </Text>
      {sub ? <Text style={styles.titleSub}>{sub}</Text> : null}
    </View>
  );
}

/**
 * Bloc d'écran. Il porte le rythme : plus d'air AU-DESSUS de son titre qu'en dessous,
 * pour que le titre appartienne visuellement à ce qui le suit et non à ce qui le précède.
 * Sans ça, un écran long n'a pas de groupes, seulement une file de cartes.
 */
export function Section({ title, children, first }: { title?: string; children: ReactNode; first?: boolean }) {
  return (
    <View style={{ marginTop: first ? 0 : space.section - space.xl, gap: space.lg }}>
      {title ? (
        <Text accessibilityRole="header" style={styles.sectionTitle}>
          {t(title)}
        </Text>
      ) : null}
      <View style={{ gap: space.xl }}>{children}</View>
    </View>
  );
}

export function Label({ children }: { children: string }) {
  return <Text style={styles.label}>{t(children).toUpperCase()}</Text>;
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[styles.body, muted && { color: colors.muted }, style]}>{children}</Text>;
}

/** Le chiffre qui compte : bilan, écart gauche/droite, progression. Un des rares usages de l'orange. */
export function Figure({ value, unit, label }: { value: string; unit?: string; label?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <Text style={styles.figure}>
        {value}
        {unit ? <Text style={styles.figureUnit}>{` ${unit}`}</Text> : null}
      </Text>
      {label ? <Text style={styles.caption}>{t(label)}</Text> : null}
    </View>
  );
}

/**
 * Carte. `raised` est réservé à UNE carte par écran : celle qui porte l'action du moment.
 * Deux cartes relevées côte à côte et plus rien ne se détache.
 *
 * `onPress` la rend cliquable d'un bloc, avec survol au curseur et cible tactile entière,
 * au lieu d'un lien minuscule au fond de la carte.
 */
export function Card({
  children,
  style,
  raised,
  onPress,
}: {
  children: ReactNode;
  style?: ViewStyle;
  raised?: boolean;
  onPress?: () => void;
}) {
  const base = raised ? relief.raised : relief.card;
  // Le hook est appelé avant tout retour anticipé : son ordre ne doit pas dépendre
  // de la présence de `onPress`.
  const { hovered, hoverProps } = useHover();
  if (!onPress) return <View style={[styles.card, base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      {...hoverProps}
      style={({ pressed }) => [
        styles.card,
        base,
        (hovered || pressed) && { backgroundColor: colors.hover, borderColor: colors.line },
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}

/**
 * Pastille d'initiales. Elle vient de l'accueil coach, où elle était écrite à la main ;
 * la liste des conversations, qui montre les mêmes personnes, n'en avait pas. Une seule
 * forme pour une personne, partout.
 */
/**
 * Avatar. La photo si elle existe, les initiales sinon.
 *
 * `url` est une URL signée (le bucket est privé), obtenue par `signerAvatars`.
 * Les initiales restent le fond : elles s'affichent pendant le chargement de
 * l'image, et reprennent la main si elle échoue — une URL signée expire, et un
 * carré vide à la place d'un visage ne dit rien à personne.
 */
/**
 * Les couleurs d'avatar des maquettes du 15.12. Six teintes reparties sur le cercle,
 * attribuees par un hachage du nom : la meme personne garde SA couleur d'un ecran a
 * l'autre et d'une session a l'autre, ce qui rend une liste reconnaissable sans lire.
 *
 * Les trois criteres ont ete mesures, comme pour les activites :
 *   1. lisibilite des initiales sur leur propre teinte a 16 % : 5,35 a 7,59:1
 *   2. ecart entre elles : minimum 31,3 en deltaE
 *   3. ecart avec les ETATS : minimum 20,6. Un septieme bleu, #7FB3F5, a ete ECARTE
 *      parce qu'il tombait a 8,9 du bleu d'information — un avatar s'y serait lu comme
 *      un badge. Remplace par #60A5FA, a 20,9.
 */
/**
 * Les six teintes d'identite de l'app. Elles ne disent AUCUN etat : elles distinguent des
 * choses qui sont toutes au meme niveau — un client d'un autre client, une categorie de
 * fiches d'une autre. C'est pour ca qu'elles vivent a part des couleurs d'etat, et c'est
 * pour ca qu'elles ont ete mesurees CONTRE elles : ecart minimum de 20,6 en deltaE, pour
 * qu'une pastille d'identite ne se lise jamais comme un badge d'etat.
 *
 * Mesures (le detail est dans `couleurAvatar` juste en dessous) :
 *   sur le fond de pastille #0A1420       6,81:1 au pire
 *   sur la carte relevee #121B2A           6,35:1 au pire — le pire cas de la charte
 *   sur leur propre teinte a 14 %          5,52:1 au pire
 */
/**
 * L'ORDRE compte autant que les couleurs, parce que les teintes sont distribuees par
 * position : deux elements qui se suivent prennent deux entrees qui se suivent. L'ordre
 * est donc celui qui MAXIMISE l'ecart entre voisines, en tournant en rond (avec six
 * teintes et sept elements, le septieme revient sur la premiere). Les 720 ordres
 * possibles ont ete compares : celui-ci donne 59,6 d'ecart minimum entre voisines,
 * contre 43,0 pour l'ordre par hasard d'ou il est parti. Ne pas reordonner a la main.
 */
// Fond clair depuis le 23.12. Les six pastels portaient du texte sur du noir ; sur du
// blanc ils tombaient entre 1,77 et 2,72:1. Chacun est ici la variante la plus claire
// de sa teinte qui passe 4,6:1 sur la surface relevee #F5F5F5.
// Reassombries le 23.12 : le pave est passe de #F5F5F5 a #E9EEF5 avec la palette du
// brief, et les six valeurs sont tombees entre 4,30 et 4,42:1 — toutes sous le seuil.
// Chacune est la plus claire de sa teinte qui repasse 4,6:1 sur ce nouveau pave.
export const PALETTE = ['#715EAA', '#35737B', '#885E71', '#577243', '#3E6CA3', '#83653C'] as const;

/** La teinte d'un element d'apres sa POSITION dans sa liste. Voir `couleurAvatar`. */
export const couleurIndex = (i: number) => PALETTE[((i % PALETTE.length) + PALETTE.length) % PALETTE.length];

const AVATARS = PALETTE;
/**
 * La couleur vient de la POSITION dans la liste, pas d'un hachage du nom, et c'est un
 * choix mesure plutot qu'une facilite.
 *
 * Le hachage a ete essaye d'abord, dans trois variantes — multiplication par 31, FNV-1a,
 * puis FNV avec finaliseur murmur. Sur dix-huit noms, la meilleure des trois posait encore
 * HUIT noms sur la meme couleur et laissait cinq paires de VOISINS identiques. C'est
 * exactement ce qu'il fallait eviter : deux lignes qui se suivent et se ressemblent
 * n'aident personne a lire une liste.
 *
 * Le but n'est pas qu'une personne ait « sa » couleur pour toujours : c'est que l'oeil
 * distingue une ligne de la suivante. L'index le garantit, un hachage ne le garantira
 * jamais. Sans index, on retombe sur le nom — mieux que rien pour un avatar isole.
 */
const couleurAvatar = (nom: string, index?: number) => {
  if (index != null) return AVATARS[index % AVATARS.length];
  let x = 0;
  for (let i = 0; i < nom.length; i++) x = (Math.imul(x, 31) + nom.charCodeAt(i)) >>> 0;
  return AVATARS[x % AVATARS.length];
};

/**
 * La rangee de statistiques des maquettes du 15.12 : des colonnes separees par un FILET
 * VERTICAL, chacune avec sa pastille ronde, son chiffre et son libelle.
 *
 * Ce n'est pas trois cartes posees cote a cote, c'est UNE carte et des traits — et c'est
 * ce qui fait la difference d'allure. Trois cartes se lisent comme trois sujets ; une
 * carte a filets se lit comme un seul tableau de bord.
 *
 * L'orange ne porte un chiffre que s'il vaut quelque chose : a zero, il passe en gris.
 * Regle posee le 12.12 sur l'ecran des progres, reprise ici.
 */
export function StatRow({ items }: { items: { valeur: number | string; libelle: string; teinte?: string; icone?: React.ReactNode }[] }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {items.map((it, i) => {
          const vide = it.valeur === 0 || it.valeur === '0';
          const c = vide ? colors.muted : (it.teinte ?? colors.accent);
          return (
            <View key={it.libelle} style={{ flex: 1, alignItems: 'center', gap: space.sm, paddingHorizontal: 4, borderLeftWidth: i ? 1 : 0, borderLeftColor: colors.line }}>
              {it.icone ? (
                <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: `${c}22`, borderWidth: 1.5, borderColor: `${c}88` }}>
                  {it.icone}
                </View>
              ) : null}
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: c, fontSize: 28, lineHeight: 34 }}>{String(it.valeur)}</Text>
              <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption, textAlign: 'center' }}>{t(it.libelle)}</Text>
            </View>
          );
        })}
      </View>
    </Card>
  );
}

export function Avatar({ name, size = 44, url, index }: { name: string | null | undefined; size?: number; url?: string | null; index?: number }) {
  const [rate, setRate] = useState(false);
  const initiales = (name ?? '?')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const teinte = couleurAvatar(name ?? '?', index);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.pill,
        backgroundColor: `${teinte}29`,
        borderWidth: 1.5,
        borderColor: `${teinte}8C`,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: teinte, fontSize: Math.round(size * 0.38) }}>{initiales}</Text>
      {url && !rate ? (
        <Image
          source={{ uri: url }}
          onError={() => setRate(true)}
          accessibilityLabel={name ? `${t('Photo de')} ${name}` : t('Photo de profil')}
          style={{ position: 'absolute', top: 0, left: 0, width: size, height: size }}
          resizeMode="cover"
        />
      ) : null}
    </View>
  );
}

/** Filet de séparation à l'intérieur d'une carte. Il remplace une carte imbriquée, toujours fautive. */
export function Divider() {
  return <View style={styles.divider} />;
}

/**
 * Retour en arrière. C'était un bouton pleine largeur, aussi lourd que les actions de la
 * page : le geste le plus banal de l'écran avait le poids le plus fort. C'est un lien,
 * aligné à gauche, avec la cible tactile de 48 px gardée par `minHeight`.
 */
export function BackLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      // Dans l'app SSC, le retour n'est pas un lien pose sur le fond : c'est une
      // PASTILLE BLANCHE en haut a gauche, de la meme matiere que les cartes. Sur un
      // fond teinte un lien nu n'a rien pour se detacher ; la pastille lui donne un
      // corps, et la cible tactile de 48 px avec.
      style={({ pressed }) => ({
        minHeight: touch.min,
        justifyContent: 'center',
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        paddingHorizontal: space.lg,
        backgroundColor: colors.surface,
        borderRadius: radius.pill,
        opacity: pressed ? 0.7 : 1,
        ...shadow.card,
      })}
    >
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 19, lineHeight: 22 }}>{'\u2039'}</Text>
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption }}>{t(label)}</Text>
    </Pressable>
  );
}

/**
 * Pastille d'état : « payé », « en attente », « annulé ». Le texte garde sa couleur pleine
 * sur une teinte à 14 % — assez pour que l'état se repère sans lecture, assez peu pour que
 * le contraste du texte tienne (5,7:1 au plus serré).
 */
export function Badge({ label, kind = 'neutral' }: { label: string; kind?: 'neutral' | 'ok' | 'warn' | 'error' | 'accent' | 'info' }) {
  const map = {
    neutral: [colors.muted, colors.tintNeutral, colors.lineSoft],
    ok: [colors.success, colors.successTint, colors.successLine],
    warn: [colors.warning, colors.warningTint, colors.warningLine],
    error: [colors.danger, colors.dangerTint, colors.dangerLine],
    accent: [colors.accentInk, colors.accentTint, colors.accentLine],
    info: [colors.info, colors.infoTint, colors.infoLine],
  } as const;
  const [fg, bg, bord] = map[kind];
  // Un badge d'etat devient un APLAT PLEIN de sa couleur, a texte noir. Trois raisons,
  // dans l'ordre ou elles comptent :
  //
  //   1. L'ancien badge orange etait ILLISIBLE : texte `#FF6600` sur fond orange teinte,
  //      3,84:1 sur une carte relevee, sous le seuil de 4,5:1. C'est la faute que la
  //      charte nomme — l'orange n'est pas une couleur de texte — et elle etait dans la
  //      primitive, donc partout. En aplat plein a texte noir : 9,20:1 en haut du degrade
  //      et 5,19:1 en bas. Les trois autres etats passent de 4,74-6,00:1 a 6,55-14,24:1.
  //   2. Les quatre teintes ne se distinguaient que de 1,08 a 1,74:1 les unes des autres.
  //      Posees a 14 % sur la meme carte, elles donnaient quatre gris a peine colores :
  //      c'est ce qui faisait « monotone » sur l'ecran des progres. En aplat plein, la
  //      couleur occupe toute la pastille et la difference saute aux yeux.
  //   3. Le volume demande : le voile de `Sheen` et un filet de crete clair sur le bord
  //      HAUT, les deux clippes par `overflow` sur le rayon de la pastille.
  //
  // Le NEUTRE ne suit pas : il ne dit aucun etat, et un aplat plein gris crierait aussi
  // fort qu'une alerte. Il garde son fond sourd et son texte blanc, et c'est ce contraste
  // de TRAITEMENT, pas seulement de couleur, qui separe « information » de « etat ».
  // Les maquettes du 15.12 dessinent leurs badges en PILULES CERCLEES : fond teinte a
  // 12 %, bordure a 38 %, texte dans la couleur vive. Sur le bleu nuit, les quatre etats
  // y tiennent largement — success 7,32:1, warning 6,70:1, danger 6,24:1, info 6,46:1.
  //
  // L'ORANGE GARDE SON APLAT PLEIN. C'est la seule exception, et elle est decidee, pas
  // subie : sur l'ANCIENNE carte grise #2C2C2E la pilule orange tombait a 3,84:1, ce qui
  // a motive l'aplat du 12.12. Sur la nouvelle carte #121B2A, plus sombre, la meme pilule
  // remonte a 5,13:1 et passerait. L'exception ne tient donc plus a la lisibilite mais au
  // choix d'Eric du 15.12 : l'orange reste le seul badge qui pese.
  const plein = kind === 'accent';
  const cercle = kind !== 'neutral' && kind !== 'accent';
  // Le point marque un ETAT, pas une couleur. « info » sert a porter un LIEU ou un mode
  // de coaching : rien n'y est en attente, personne n'a rien a y faire, donc pas de point.
  // Ce n'est pas qu'une question de sens : les quinze pixels du point et de son ecart
  // sont exactement ce qui manquait pour que deux pastilles de lieu tiennent sur la
  // meme ligne d'une fiche client a 375 px. La rangee y fait 193 px ; avec le point,
  // deux pastilles en demandaient 211 et la seconde tombait a la ligne.
  const pointEtat = plein || (cercle && kind !== 'info');
  return (
    <View
      style={[
        styles.badge,
        { overflow: 'hidden' },
        plein
          ? {
              backgroundColor: fg,
              borderColor: 'transparent',
              // La lueur prend la couleur DU BADGE, pas l'orange : une pastille verte
              // qui rayonne orange se lit comme deux etats a la fois.
              shadowColor: fg,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.34,
              shadowRadius: 7,
              elevation: 3,
            }
          : { backgroundColor: bg, borderColor: cercle ? bord : colors.lineSoft },
      ]}
    >
      <Sheen radius={radius.pill} />
      {/* Le filet de crete : un cheveu clair sur le bord haut, c'est lui qui fait que la
          pastille parait bombee plutot que posee a plat. */}
      {plein ? <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: 'rgba(255,255,255,0.22)' }} /> : null}
      {/* Le point n'est pas un ornement : il donne au badge une SECONDE lecture, en
          forme et pas seulement en couleur. Un daltonien distingue « plein » de « vide »
          là où il ne distingue pas le rouge du vert. Le neutre n'en a pas : il ne dit
          aucun état, et un point gris ferait croire le contraire. */}
      {pointEtat ? <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: plein ? 'rgba(255,255,255,0.65)' : fg }} /> : null}
      <Text style={[styles.badgeText, { color: plein ? colors.onAccent : cercle ? fg : colors.text }]} numberOfLines={1}>
        {t(label)}
      </Text>
    </View>
  );
}

/**
 * En-tête de bloc : ce que c'est, combien il y en a, et l'action qui va avec, posée à
 * droite sur la même ligne.
 *
 * Reprise de la maquette « Coach Pro » du 11.12, et c'est sa meilleure idée. Le compte
 * (« 12 clients actifs ») répond à une question qu'on se pose AVANT de lire la liste, et
 * l'action cesse d'occuper un bouton pleine largeur sous le bloc — ce qui est, mis bout
 * à bout sur 21 écrans, une bonne partie du défilement dont Eric veut se débarrasser.
 *
 * L'action reste un vrai bouton de 48 px de haut même si elle n'a l'air que d'un mot :
 * la cible tactile ne se négocie pas contre la légèreté visuelle.
 */
export function SectionHead({
  title,
  count,
  actionLabel,
  actionIcon,
  onAction,
}: {
  title: string;
  count?: string;
  actionLabel?: string;
  actionIcon?: string;
  onAction?: () => void;
}) {
  const { hovered, hoverProps } = useHover();
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3 }}>
          {t(title)}
        </Text>
        {count ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{t(count)}</Text> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          {...hoverProps}
          style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingHorizontal: space.sm }}
        >
          {actionIcon ? <Icon name={actionIcon} color={hovered ? colors.accentHover : colors.accent} size={18} /> : null}
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: hovered ? colors.accentHover : colors.accent, ...typo.caption }}>{t(actionLabel)}</Text>
        </Pressable>
      ) : null}
    </Row>
  );
}

/**
 * Champ de recherche : la loupe dedans, pas de libellé au-dessus.
 *
 * C'est le seul champ de l'app sans libellé, et c'est assumé : le mot « Rechercher » est
 * déjà dans le champ, un libellé au-dessus le répéterait et coûterait une ligne. Tous les
 * autres champs gardent le leur, parce qu'un espace réservé disparaît dès qu'on tape.
 */
export function SearchBox({ value, onChangeText, placeholder = 'Rechercher' }: { value: string; onChangeText: (v: string) => void; placeholder?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={{
        minHeight: touch.min,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingHorizontal: space.lg,
        borderRadius: radius.input,
        borderWidth: 1,
        borderColor: focused ? colors.focus : colors.lineSoft,
        backgroundColor: colors.surface2,
      }}
    >
      <Icon name="recherche" color={colors.muted} size={20} />
      <TextInput
        accessibilityLabel={t(placeholder)}
        placeholder={t(placeholder)}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{ flex: 1, color: colors.text, fontFamily: fonts.body, ...typo.body, paddingVertical: space.md }}
      />
    </View>
  );
}

/**
 * Point d'état : allumé ou éteint. Vert quand c'est récent, gris sinon.
 *
 * 7 px, comme dans la maquette. C'est un élément graphique et non du texte, donc le seuil
 * est 3:1 : le vert tient 8,28:1 et le gris 5,42:1 au pire cas. Il ne voyage JAMAIS seul,
 * le texte à côté dit la même chose en mots — sans quoi l'information ne serait portée
 * que par une couleur.
 */
export function StatusDot({ on }: { on: boolean }) {
  return <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? colors.success : colors.muted }} />;
}

export function Button({
  title,
  onPress,
  variant = 'orange',
  loading,
  disabled,
  small,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: 'orange' | 'secondary' | 'ghost' | 'onAccent' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  small?: boolean;
  /**
   * Nom d'une icône de `components/Icon.tsx`. C'est ce qui remplace les emoji glissés
   * dans les libellés (« 📅 Agenda du téléphone ») : une icône dessinée prend la couleur
   * du bouton, garde le même dessin d'un téléphone à l'autre, et sort le pictogramme de
   * la chaîne à traduire — l'emoji, lui, était recopié dans la version anglaise.
   */
  icon?: string;
}) {
  // `orange` = action principale, orange plein avec du texte NOIR dessus.
  // `secondary` = action secondaire, carte sombre à libellé blanc. `ghost` = tertiaire.
  // `onAccent` = action posée sur un aplat orange, où l'orange sur orange disparaîtrait.
  // Ces deux variantes s'appelaient `blue` et `onBrand` tant qu'il y avait du bleu.
  // `danger` = la confirmation d'un geste qu'on ne rattrape pas. L'orange est la couleur
  // du « vas-y » dans toute l'app : s'en servir pour supprimer définitivement un compte
  // fait ressembler le dernier bouton à tous les autres. Le rouge le distingue.
  const { hovered, hoverProps } = useHover();
  const plein = variant === 'orange' || variant === 'danger';
  const bg =
    variant === 'orange'
      ? colors.accent
      : variant === 'danger'
        ? colors.danger
        : variant === 'onAccent'
          ? colors.onAccent
          : variant === 'secondary'
            ? colors.surface
            : 'transparent';
  const inactive = disabled || loading;
  // Le libellé d'un bouton NON plein est blanc, pas orange. L'orange est la couleur
  // du « vas-y » dans cette app : en mettre sur « Se déconnecter » ou « Annuler » fait
  // crier des gestes qui ne demandent rien. Seuls le bouton plein et celui posé sur un
  // aplat orange portent la couleur d'accent.
  const fg =
    inactive && plein
      ? colors.muted
      : plein
        ? colors.onAccent
        : variant === 'onAccent'
          ? colors.accent
          : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      onPress={onPress}
      disabled={inactive}
      {...hoverProps}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'secondary' && styles.buttonSecondary,
        // Un bouton désactivé ne se fabrique pas en baissant l'opacité du bouton actif :
        // l'orange vire au brun sale et son libellé tombe à 2,14:1, ce qui se lit comme
        // « cassé » plutôt que « pas encore ». Il prend une surface neutre et du texte
        // gris, qui disent la même chose en restant lisibles.
        { backgroundColor: inactive && plein ? colors.surface2 : bg },
        // Le survol éclaircit, l'appui assombrit : deux retours distincts, pas le même.
        !inactive && hovered && !pressed && (variant === 'ghost' || variant === 'secondary') && { backgroundColor: colors.hover },
        !inactive && hovered && !pressed && variant === 'orange' && { backgroundColor: colors.accentHover },
        !inactive && hovered && !pressed && variant === 'danger' && { backgroundColor: colors.dangerHover },
        inactive && plein && { borderWidth: 1, borderColor: colors.lineSoft },
        // La lueur orange ne va QUE sur le bouton plein et actif. Sur un bouton gris
        // elle n'aurait rien a eclairer, et sur un bouton desactive elle promettrait
        // une action qui n'est pas la.
        !inactive && plein && (small ? shadow.glowSmall : shadow.glow),
        // Le cheveu clair sur le bord HAUT : c'est lui qui bombe le bouton. Pose en
        // bordure et non en degre, il epouse exactement la pilule — un voile en image
        // ne le fait jamais, et laisse un liseré de travers. Voir `Sheen`.
        !inactive && plein && { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.34)' },
        { opacity: inactive && !plein ? 0.45 : pressed ? 0.86 : 1 },
      ]}
    >
      {/* Le voile passe SOUS le libelle : pose au-dessus, il assombrirait le texte noir
          d'un bouton deja limite en contraste. */}
      {!inactive && plein ? <Sheen radius={small ? radius.button - 4 : radius.button} /> : null}
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {icon ? <Icon name={icon} color={fg} size={small ? 18 : 20} /> : null}
          <Text style={[styles.buttonText, small && { fontSize: 16 }, { color: fg }]}>{t(title)}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    // `flexBasis: 160` disait « au moins 160 px de LARGE », ce qui est vrai quand le
    // champ est dans une `Row`. Posé seul dans un écran, qui est une colonne, flex-basis
    // s'applique à la hauteur : le conteneur mesurait 160 px pour 88 px de contenu, et
    // chaque champ isolé traînait 72 px de vide sous lui. `minWidth` dit la même chose
    // sans dépendre du sens de la ligne, et le retour à la ligne dans une `Row` tient.
    <View style={{ gap: space.sm, flexGrow: 1, flexBasis: 'auto', minWidth: 160 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={[
          styles.input,
          // Le champ actif se signale par sa bordure, pas par un halo : sur fond nuit un
          // halo coloré bave, une bordure franche se voit du premier coup d'œil.
          focused && { borderColor: colors.focus, backgroundColor: colors.surfaceRaised },
          props.multiline && { height: 104, paddingTop: 14, textAlignVertical: 'top' },
          props.style,
        ]}
      />
    </View>
  );
}

/**
 * Champ de date ou d'heure.
 *
 * Sur le web, un vrai `<input type="date">` : le téléphone ouvre alors son propre
 * sélecteur, celui que le doigt connaît déjà, et le format est garanti par le
 * navigateur. Taper « 2026-12-14 » au clavier numérique d'un iPhone pour poser un
 * cours était la façon la plus lente d'enregistrer une date.
 *
 * Sur natif, retour au champ texte : l'app n'est exportée qu'en web aujourd'hui,
 * mais le jour où elle part sur les stores, un champ qui se dégrade vaut mieux
 * qu'un écran qui casse.
 *
 * `colorScheme: 'dark'` n'est pas décoratif : sans lui, le navigateur dessine
 * l'icône de calendrier et le sélecteur en noir sur le bleu nuit, invisibles.
 */
export function DateField({ label, value, onChange, mode = 'date', min, max }: { label: string; value: string; onChange: (v: string) => void; mode?: 'date' | 'time'; min?: string; max?: string }) {
  const [focused, setFocused] = useState(false);
  if (Platform.OS !== 'web')
    return <Field label={label} value={value} onChangeText={onChange} placeholder={mode === 'date' ? 'AAAA-MM-JJ' : 'HH:MM'} />;
  return (
    <View style={{ gap: space.sm, flexGrow: 1, flexBasis: 'auto', minWidth: 160 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {createElement('input', {
        type: mode,
        value,
        min,
        max,
        'aria-label': t(label),
        onChange: (e: { target: { value: string } }) => onChange(e.target.value),
        onFocus: () => setFocused(true),
        onBlur: () => setFocused(false),
        style: {
          minHeight: touch.min,
          boxSizing: 'border-box',
          borderRadius: radius.input,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: focused ? colors.focus : colors.lineSoft,
          backgroundColor: focused ? colors.surfaceRaised : colors.surface2,
          color: colors.text,
          padding: `0 ${space.lg}px`,
          fontFamily: fonts.body,
          fontSize: typo.body.fontSize,
          colorScheme: 'dark',
          outline: 'none',
          width: '100%',
        },
      })}
    </View>
  );
}

export function Chip({ label, active, onPress, teinte }: { label: string; active?: boolean; onPress: () => void; teinte?: string }) {
  const { hovered, hoverProps } = useHover();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      {...hoverProps}
      // `flexShrink` + `maxWidth` : un nom d'offre long (« Personal training
      // subscription… ») sortait de l'écran à 375 px, coupé net par le bord de la carte.
      // La pastille se rétrécit, le texte s'abrège, la pastille reste entière.
      style={[
        styles.chip,
        { flexShrink: 1, maxWidth: '100%', overflow: 'hidden' },
        active ? styles.chipOn : styles.chipOff,
        // Une pastille INACTIVE peut porter sa propre teinte : c'est ce qui distingue
        // les categories de fiches les unes des autres, la ou elles etaient six gris
        // identiques. L'ACTIVE reste orange quoi qu'il arrive — dans toute l'app
        // l'orange veut dire « c'est celui-ci qui est choisi », et une pastille active
        // violette casserait cette lecture partout ailleurs.
        !active && teinte ? { backgroundColor: `${teinte}1F` } : null,
        !active && hovered && { backgroundColor: colors.hover },
      ]}
    >
      <Text numberOfLines={1} style={[styles.chipText, { color: active ? colors.accentInk : teinte ?? colors.muted }]}>{label}</Text>
    </Pressable>
  );
}

export function ProgressBar({ pct, color = colors.accent }: { pct: number; color?: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <View
      style={styles.barTrack}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped) }}
    >
      {/* Le remplissage porte le meme voile que les boutons : c'est une surface pleine
          d'accent, elle appartient a la meme famille. Le voile n'est pose que si la barre
          garde la couleur d'accent — une jauge coloree autrement (rouge de depassement
          de calories, par exemple) n'a rien a voir avec la famille orange. */}
      <View style={[styles.barFill, { width: `${clamped}%`, backgroundColor: color, overflow: 'hidden' }]}>
        {color === colors.accent ? <Sheen radius={radius.pill} /> : null}
      </View>
    </View>
  );
}

/**
 * `warn` existait sur `Badge` et manquait ici. Une confirmation de suppression qui
 * annonce « 3 clients sont inscrits » n'est ni une information neutre ni une erreur :
 * c'est une conséquence à peser avant de cliquer, et elle doit se distinguer des deux.
 */
export function Notice({ text, kind = 'info' }: { text: string | null; kind?: 'info' | 'error' | 'ok' | 'warn' }) {
  if (!text) return null;
  const color = kind === 'error' ? colors.danger : kind === 'ok' ? colors.success : kind === 'warn' ? colors.warning : colors.text;
  const bg = kind === 'error' ? colors.dangerTint : kind === 'ok' ? colors.successTint : kind === 'warn' ? colors.warningTint : colors.tintNeutral;
  return (
    <View style={[styles.notice, { backgroundColor: bg, borderColor: color }]} accessibilityLiveRegion="polite">
      <Text style={[styles.body, { color }]}>{text}</Text>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md, flexWrap: 'wrap' }, style]}>{children}</View>;
}

/**
 * Écran vide. Il explique ce qui viendra ici et comment l'y mettre : « Aucune séance »
 * tout seul laisse l'utilisateur deviner s'il a un bug ou rien à faire.
 */
export function EmptyState({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{t(title)}</Text>
      {text ? <Text style={[styles.caption, { textAlign: 'center' }]}>{t(text)}</Text> : null}
      {children}
    </View>
  );
}

/**
 * Attente. Des blocs à la place du contenu à venir, pas un rond qui tourne au milieu
 * de la page : la forme de l'écran reste stable et rien ne saute quand les données
 * arrivent. `Loading` reste exporté pour les appels existants.
 */
export function Skeleton({ lines = 3 }: { lines?: number }) {
  return (
    <View style={{ gap: space.md }} accessibilityLabel={t('Chargement…')}>
      {Array.from({ length: lines }).map((_, i) => (
        <View key={i} style={[styles.skelLine, { width: i === lines - 1 ? '60%' : '100%' }]} />
      ))}
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: space.xxl, alignItems: 'center' }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  // 120 px en bas, et non 48 : depuis que la barre d'onglets FLOTTE au-dessus du
  // contenu (position absolue, voir app/(tabs)/_layout.tsx), la derniere carte de
  // chaque page passait dessous. 76 de barre + 16 de marge + la zone sure.
  screen: { padding: space.lg, paddingBottom: 120, gap: space.lg, width: '100%', alignSelf: 'center' },
  title: { fontFamily: fonts.head, fontWeight: '600', color: colors.text },
  titleAccent: { fontFamily: fonts.head, fontWeight: '600', color: colors.accent },
  titleSub: { fontFamily: fonts.body, color: colors.muted, ...typo.body },
  sectionTitle: { fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3 },
  // Libellé de section : gris, pas orange. L'orange redevient ce qu'il annonce être,
  // un accent — bouton principal, état actif, le chiffre qui compte. Soixante-dix-huit
  // libellés orange faisaient de l'accent la couleur la plus courante de l'app.
  label: { fontFamily: fonts.label, fontWeight: '600', ...typo.label, color: colors.muted },
  body: { fontFamily: fonts.body, color: colors.text, ...typo.body },
  caption: { fontFamily: fonts.body, color: colors.muted, ...typo.caption },
  figure: { fontFamily: fonts.headStrong, fontWeight: '600', color: colors.accent, ...typo.figure, fontVariant: ['tabular-nums'] },
  figureUnit: { fontFamily: fonts.bodyMedium, fontWeight: '500', color: colors.muted, ...typo.h3 },
  card: {
    padding: space.xl,
    gap: space.lg,
    ...shadow.card,
  },
  // Filet le plus leger du theme : dans l'app SSC les lignes d'une liste sont separees
  // par du vide et par leurs paves gris, pas par des traits. Il reste la ou deux blocs
  // doivent se distinguer dans une meme carte.
  divider: { height: 1, backgroundColor: colors.lineSoft, marginVertical: space.sm },
  badge: {
    alignSelf: 'flex-start',
    // `flexShrink` est ce qui l'empêche de pousser le chevron hors de la ligne quand
    // son libellé est long : à 375 px, « En attente de son anamnèse » débordait.
    flexShrink: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    // La bordure est posée dans la couleur du texte du badge, pas dans un gris : c'est
    // elle qui donne l'allure instrumentée de la maquette. Toutes ces couleurs passent
    // 6:1 au pire cas, donc très au-dessus du seuil de 3:1 d'un élément graphique.
    borderWidth: 1,
  },
  badgeText: { fontFamily: fonts.bodyBold, fontWeight: '600', ...typo.caption },
  button: {
    // `overflow: hidden` existe pour le voile de `Sheen` : sans lui, le degre deborde
    // les coins arrondis et le bouton retrouve des angles droits.
    overflow: 'hidden',
    minHeight: 56,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
  },
  // `small` ne changeait que la HAUTEUR : un petit bouton gardait les 24 px de
  // rembourrage lateral du grand. Sur la carte de creneau de l'agenda, les trois
  // actions demandaient 320 px pour une rangee qui en fait 311, et « Supprimer »
  // tombait a la ligne — ce qui donnait a chaque creneau 230 px de haut dont les
  // trois quarts etaient des boutons. A 12 px elles en demandent 296 et tiennent
  // ensemble. La hauteur, elle, ne bouge pas : la cible tactile reste a 48 px.
  buttonSmall: { minHeight: touch.min, paddingHorizontal: space.md },
  // `ghost` n'a plus de cadre : sur un fond clair, un bouton cercle de gris ressemble
  // a un champ de saisie vide. Il se tient par son pave. `secondary` est la pastille
  // blanche de leur en-tete, posee sur le fond teinte.
  // Pave gris ET filet : le pave seul suffit DANS une carte blanche, mais pose sur le
  // fond teinte il n'en est qu'a 1,04:1 et le bouton disparaissait. Le filet le tient
  // dans les deux cas.
  buttonGhost: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.line },
  buttonSecondary: {},
  buttonText: { fontFamily: fonts.label, fontWeight: '600', ...typo.button },
  fieldLabel: { fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption },
  input: {
    minHeight: 56,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.lineSoft,
    backgroundColor: colors.surface2,
    color: colors.text,
    paddingHorizontal: space.lg,
    fontFamily: fonts.body,
    ...typo.body,
  },
  notice: {
    borderWidth: 1,
    borderLeftWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  chip: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Le segment actif de SSC n'est pas un aplat plein : c'est une pastille TEINTEE,
  // la meme matiere que la pastille de l'onglet actif. Son encre est `accentInk`,
  // parce que l'accent ordinaire tombe a 4,49:1 sur cette teinte.
  // L'inactif n'a plus de bordure : sur un fond clair elle redessinait une grille.
  chipOn: { backgroundColor: colors.accentTint },
  chipOff: { backgroundColor: colors.surface2 },
  chipText: { fontFamily: fonts.bodyBold, fontWeight: '600', ...typo.caption },
  barTrack: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill },
  empty: { paddingVertical: space.xxl, paddingHorizontal: space.lg, alignItems: 'center', gap: space.md },
  emptyTitle: { fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3, textAlign: 'center' },
  skelLine: { height: 18, borderRadius: radius.input, backgroundColor: colors.surface2 },
});
