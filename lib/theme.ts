// Theme HMT — palette du brief « suivi sante premium », corail sur gris-bleu.
//
// Troisieme etat du theme en un jour, et le dernier en date : parti du noir/orange,
// passe au clair/bleu le matin (dessin de l'app SSC), repris le 23.12 au soir sur un
// brief ecrit qu'Eric a valide point par point. Quatre arbitrages, poses par lui :
// corail a la place du bleu, Nutrition dans la barre d'onglets, les blocs absents
// branches sur les donnees reelles plutot qu'inventes, et l'echelle 14/12 du brief.
//
// CE QUE LE BRIEF DEMANDAIT ET QUI NE TENAIT PAS TEL QUEL.
// Deux de ses couleurs echouent en contraste, et les deux ont ete corrigees au plus
// pres plutot qu'abandonnees :
//   — le corail #F04450 ne fait que 3,72:1 sur blanc. Inutilisable en texte, et le
//     blanc pose DESSUS ne fait pas mieux : 3,72:1 aussi. C'est une couleur d'aplat
//     decoratif, pas une couleur de marque lisible.
//   — le gris #85888F tombe a 3,05:1 sur le fond secondaire.
// Voir `accent` et `muted` pour ce qui a ete retenu a la place.
//
// Contrastes mesures, pire cas = le pave #E9EEF5 :
//   encre 13,81:1 · gris 4,64:1 · accent 4,60:1 · danger 8,06:1 · succes 5,49:1
//   warning 5,03:1 · info 5,54:1 · blanc sur accent 5,36:1

export const colors = {
  // --- Surfaces. Les trois valeurs sont celles du brief, au chiffre pres.
  /** Fond de page. La carte ne s'en detache qu'a 1,11:1 : c'est l'ombre qui la pose. */
  bg: '#F0F3F8',
  surface: '#FFFFFF',
  /**
   * « Fond secondaire » du brief : pave interne, champ de saisie, piste de barre de
   * progression, segment inactif. Un cran sous la carte, un cran sous le fond.
   */
  surface2: '#E9EEF5',
  surfaceRaised: '#E9EEF5',
  hover: '#E3E9F2',

  // --- Encre
  text: '#202124', // 16,10:1 sur carte, 13,81:1 sur pave
  /**
   * Le brief ecrit #85888F. Mesure : 3,55:1 sur carte, 3,05:1 sur le pave — il echoue
   * partout. Assombri a teinte constante jusqu'a passer au pire cas : #686A70, soit
   * 5,41 / 4,86 / 4,64:1. C'est la meme correction que celles deja faites sur le gris
   * du theme sombre puis sur celui de SSC. Un gris de maquette n'est jamais lisible
   * tel quel, c'est la regularite la plus fiable de ce projet.
   */
  muted: '#686A70',
  line: '#E7EAF0', // « bordures » du brief
  lineSoft: '#ECEEF2', // « separateurs » du brief, pour les filets entre lignes
  /** Cheveu de crete sur le bord HAUT des cartes. Avec l'ombre basse, il donne l'epaisseur. */
  lineHi: 'rgba(32,33,36,0.08)',
  focus: '#C23741',

  /**
   * --- LES DEUX CORAILS, et il faut savoir lequel on prend.
   *
   * Le brief donne #F04450. Mesure : 3,72:1 sur blanc, et le blanc pose dessus fait
   * 3,72:1 lui aussi. Il ne peut donc ni etre du texte, ni en porter. Le prendre tel
   * quel pour tout aurait rendu illisibles le bouton principal, les liens « Voir tout »
   * et « Plan du coach », et les chiffres d'accent.
   *
   * `accent` est donc le corail LISIBLE, #C23741 : 5,36:1 sur carte, 4,60:1 au pire
   * cas, et le blanc dessus 5,36:1. A l'oeil c'est le meme rouge ; a la mesure il
   * passe. C'est lui que portent le texte, les boutons pleins, les icones actives.
   *
   * `accentBright` est le corail du brief, #F04450, garde pour ce qui ne porte AUCUN
   * texte : anneau de calories, barres de progression, pastille de compte, points.
   * Ne jamais ecrire dessus, ni en blanc ni en noir.
   */
  accent: '#C23741',
  accentBright: '#F04450',
  accentHover: '#A62F39',
  /** Le texte pose sur un aplat d'accent est BLANC, 5,36:1. */
  onAccent: '#FFFFFF',
  accentTint: 'rgba(240,68,80,0.12)',
  accentTintSoft: 'rgba(240,68,80,0.07)',
  /**
   * Le HALO decoratif : les deux grands disques du haut de l'ecran d'accueil.
   *
   * Ils etaient ecrits en dur, `rgba(255,102,0,0.10)`, et sont restes a l'orange
   * pendant tout le passage au fond clair. Sur du noir un orange a 10 % etait un
   * halo chaud qu'on ne voyait pas ; sur du #F0F3F8 il devenait deux cercles peche
   * a bord net, qui se lisent comme un defaut d'affichage et non comme un decor.
   *
   * L'alpha est plus BAS que celui des `accentTint` : un disque de 320 px sans
   * degrade montre son bord des qu'on le voit, donc la discretion ne peut venir
   * que de l'opacite. Mesure sur le rendu : 0,12 se lit encore rose, 0,06 non.
   */
  accentHalo: 'rgba(194,55,65,0.06)',
  accentHaloSoft: 'rgba(194,55,65,0.04)',
  accentLine: 'rgba(194,55,65,0.38)',
  /**
   * Corail pose SUR une teinte de corail : pastille d'onglet actif, encart corail.
   * `accent` n'y tient pas (3,99:1 sur le pave teinte), celui-ci donne 5,06:1.
   */
  accentInk: '#A62F39',
  tintNeutral: 'rgba(32,33,36,0.05)',

  /**
   * --- Les trois teintes d'icone du brief, pour les carres de couleur poses devant
   * un titre : bleu sante pour le sommeil, bleu plus franc pour l'eau, orange pour
   * les bilans. Elles ne portent que des pictogrammes et de l'encre #202124, qui y
   * tient entre 8,94 et 13,58:1. Elles ne se suffisent jamais a elles-memes : contre
   * la carte blanche elles ne font que 1,19 a 1,80:1, donc le sens est toujours porte
   * par l'icone et le libelle, jamais par la couleur du carre.
   */
  tintSante: '#DCEEFF',
  tintBleu: '#8AC8F5',
  tintOrange: '#FFB64D',

  /**
   * --- Etats.
   *
   * `danger` a du S'ELOIGNER du rouge. Quand la marque elle-meme est rouge, « rouge =
   * attention » cesse de fonctionner : un #C01025 de suppression ne serait qu'a 16,7
   * deltaE de l'accent, sous le seuil de 20 que ce projet s'impose. Il est donc passe
   * au bordeaux profond #7A1230, a 27,4 deltaE. Il reste que la distinction est plus
   * faible qu'avant : ce qui protege vraiment une suppression, c'est sa confirmation,
   * pas sa couleur.
   */
  danger: '#7A1230', // 10,73:1 sur carte
  dangerHover: '#650F28',
  success: '#006B62',
  warning: '#845E00',
  info: '#1F6391',
  dangerTint: 'rgba(122,18,48,0.10)',
  successTint: 'rgba(0,107,98,0.10)',
  warningTint: 'rgba(132,94,0,0.10)',
  infoTint: 'rgba(31,99,145,0.10)',
  dangerLine: 'rgba(122,18,48,0.30)',
  successLine: 'rgba(0,107,98,0.30)',
  warningLine: 'rgba(132,94,0,0.30)',
  infoLine: 'rgba(31,99,145,0.30)',
};

/**
 * Aucune police chargée.
 *
 * SSC n'en embarque aucune : sa pile est `ui-sans-serif, system-ui, sans-serif`,
 * donc SF Pro sur iPhone, Segoe UI sur Windows, Roboto sur Android. Inter est
 * retirée, et avec elle la classe de panne qui a mis l'app en écran blanc le 29.11
 * puis en Times le 12.12 : un fichier de police qui n'arrive pas ne peut plus rien
 * casser s'il n'y a pas de fichier.
 *
 * Contrepartie assumée : l'app n'a plus de voix typographique propre, elle emprunte
 * celle du téléphone.
 *
 * Toutes les clés valent la même pile. La graisse ne passe plus par le nom de la
 * famille mais par `fontWeight`, puisqu'une pile système n'a pas de nom par graisse.
 */
const STACK = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const fonts = {
  body: STACK,
  bodyMedium: STACK,
  bodyBold: STACK,
  head: STACK,
  headStrong: STACK,
  headItalic: STACK,
  label: STACK,
};

/** Graisses. SSC n'en utilise que deux : 400 pour le texte, 600 pour les titres. */
export const weights = { normal: '400', medium: '500', bold: '600' } as const;

/**
 * Échelle typographique de SSC, relevée sur leur rendu.
 *
 * Corps 16 px, interlignage 1,45. C'est un cran SOUS les 18 px / 1,6 que portait
 * l'ancienne échelle pour la cible 55-70 ans, et c'est un choix d'Eric, acté le
 * 23.12 : il voulait l'échelle de SSC, pas une approximation. Le plancher de 16 px
 * disparaît avec elle — les libellés d'onglets descendent à 11 px, comme chez eux.
 */
export const typo = {
  display: { fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  /** Titre de page. 30 px bold, comme le brief. */
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  h2: { fontSize: 22, lineHeight: 28, letterSpacing: -0.4 },
  /** Titre de section, 17 px semibold. */
  h3: { fontSize: 17, lineHeight: 23, letterSpacing: -0.2 },
  bodyLarge: { fontSize: 16, lineHeight: 23 },
  /** Texte courant, 14 px. */
  body: { fontSize: 14, lineHeight: 20 },
  /** Informations secondaires, 12 px. */
  caption: { fontSize: 12, lineHeight: 16 },
  /** Titre de carte, 15 px semibold. */
  cardTitle: { fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  /** Surtitre en capitales. */
  label: { fontSize: 11, lineHeight: 15, letterSpacing: 1 },
  button: { fontSize: 15, lineHeight: 20, letterSpacing: 0 },
  /** Le grand chiffre : calories restantes, compteurs. */
  figure: { fontSize: 30, lineHeight: 34, letterSpacing: -0.8 },
  tabLabel: { fontSize: 11, lineHeight: 14 },
  columnHeader: { fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, section: 40 };

/**
 * Rayons de SSC : 10 px (`--radius: .625rem`) sur tout ce qui contient, et la
 * PILULE sur tout ce qui se clique. C'est leur signature de forme la plus nette.
 */
/**
 * Rayons. Partis des 10 px du site de SSC, passes a 18 pour ceux de leur app, puis
 * ouverts a 22 le 23.12 sur demande d'Eric : des cartes plus rondes.
 *
 * A 22 px on quitte SSC pour se rapprocher des listes groupees d'iOS, et c'est
 * coherent avec le reste du choix — fond teinte, cartes blanches sans bordure, ombre
 * basse. Le pave interne suit a 16 : garder 12 dans une carte a 22 donnerait deux
 * courbes qui se contredisent.
 *
 * La pilule reste sur tout ce qui se clique.
 */
export const radius = {
  /** Grandes cartes : le brief dit 22 a 26. */
  card: 24,
  /**
   * Boutons : 18 a 24 selon le brief, donc 20. Ce n'est PLUS la pilule.
   * Les pastilles, les puces d'etat et la capsule d'onglet gardent `pill`.
   */
  button: 20,
  input: 16,
  pill: 999,
  /** La barre de navigation du brief : 35 px, et c'est une valeur a elle seule. */
  nav: 35,
};

/**
 * Une carte de l'app SSC : blanche, rayon 18, AUCUNE bordure, aucune ombre.
 * Elle n'existe que par le contraste avec le fond teinte. Ajouter une bordure ici
 * rendrait l'app au dessin du site, qui n'est pas celui qu'Eric a choisi.
 *
 * `raised` est le pave interne : gris, rayon 12, sans bordure non plus.
 */
export const relief = {
  card: {
    backgroundColor: colors.surface,
    borderWidth: 0,
    // Le cheveu de crete, sur le bord HAUT seulement. C'est le detail qui separe une
    // carte posee d'un rectangle blanc : l'ombre la decolle par le bas, ce filet lui
    // donne une arete par le haut.
    borderTopWidth: 1,
    borderColor: 'transparent',
    borderTopColor: colors.lineHi,
    borderRadius: radius.card,
  },
  raised: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 0,
    borderColor: 'transparent',
    borderTopColor: 'transparent',
    borderRadius: radius.input,
  },
} as const;

/**
 * LES OMBRES SONT REVENUES, le 23.12, sur demande d'Eric : « les vignettes manquent
 * de profondeur, le design est trop plat ».
 *
 * Elles avaient ete videes deux fois, et pour deux raisons differentes. Sur le fond
 * NOIR, une ombre portee ne se voit pas : du noir sur du noir. Les cartes se tenaient
 * par leur bordure et par un filet de crete clair. Puis, en reprenant le dessin de
 * SSC, par la seule teinte du fond — eux n'en declarent aucune.
 *
 * Sur un fond CLAIR l'ombre redevient le bon outil, et c'est meme le seul qui reste :
 * les cartes n'ont plus de bordure, et elles ne ressortent du fond qu'a 1,11:1. C'est
 * l'ombre qui fait la difference entre une carte posee et un aplat decoupe.
 *
 * Elles sont basses et larges, jamais dures : decalage vertical seul, rayon trois a
 * quatre fois le decalage, opacite 0,18 pour une carte et 0,22 pour ce qui passe devant, appuyees deux fois le
 * 23.12. Une ombre qu'on remarque reste une ombre
 * ratee. Et elle ne porte jamais d'information : tout ce qui compte se lit encore si
 * le telephone ne les rend pas.
 */
export const shadow = {
  /** Toutes les cartes. Le lift minimum qui decolle du fond teinte. */
  card: {
    shadowColor: '#0B1726',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 30,
    elevation: 7,
  },
  /** Ce qui doit passer DEVANT une carte : feuille, encart releve, carte du jour. */
  raised: {
    shadowColor: '#0B1726',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 44,
    elevation: 12,
  },
  /**
   * Le bouton plein. L'ombre prend la COULEUR DE L'ACCENT et non du gris : un bouton
   * bleu dont l'ombre est grise a l'air colle sur la page, le meme avec une ombre
   * bleutee a l'air pose dessus. C'est ce qui remplace la lueur orange d'avant.
   */
  glow: {
    shadowColor: '#3B70A5',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.44,
    shadowRadius: 26,
    elevation: 10,
  },
  glowSmall: {
    shadowColor: '#3B70A5',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.36,
    shadowRadius: 14,
    elevation: 5,
  },
} as const;

/**
 * Reflet pose sur les aplats pleins.
 *
 * La version d'avant avait un bas SOMBRE autant que son haut etait clair, et c'est ce
 * bas qui donnait au bouton bleu son air verni de 2008. Le galbe vient du haut seul :
 * une lumiere faible qui s'eteint a mi-hauteur, et plus rien dessous.
 */
export const sheen = {
  haut: 'rgba(255,255,255,0.16)',
  bas: 'rgba(255,255,255,0)',
} as const;

/** Cible tactile. SSC tient 48 px sur ses boutons d'action, on garde 48. */
export const touch = { min: 48 };
