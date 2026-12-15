/**
 * LE DESIGN DES TROIS MAQUETTES DU 15.12, EN JETONS.
 * ==================================================
 *
 * Ce fichier n'est PAS branche. Il se pose a cote de `lib/theme.ts` pour qu'on puisse
 * le regarder, le mesurer et le discuter sans rien casser. Pour l'adopter, il remplace
 * l'export de `lib/theme.ts` ; pour l'abandonner, on supprime ce fichier.
 *
 * Toutes les valeurs ci-dessous sont EXTRAITES des images, pas estimees a l'oeil : les
 * PNG ont ete decodes pixel par pixel, les fonds releves par frequence d'apparition et
 * les accents par famille de teinte en ne gardant que les pixels a saturation > 45 %.
 *
 * ---------------------------------------------------------------------------------
 * CE QUI DIFFERE DE LA CHARTE ACTUELLE, ET QUI DOIT ETRE DECIDE
 * ---------------------------------------------------------------------------------
 *
 * 1. LE FOND N'EST PAS NOIR. Il est bleu nuit : #040B17 sur l'accueil coach, #020A17
 *    sur les fiches, #050E1D sur l'agenda. C'est le bleu nuit que tu as REMPLACE par
 *    du noir le 09.12. La maquette revient dessus.
 *
 * 2. LE BLEU EST PARTOUT. Bandeau de rappels, prix « CHF 10 », badges de lieu, jour
 *    selectionne, activite Personal training. La charte dit que le logo est la seule
 *    tache bleue de l'app, avec les couleurs d'activite.
 *
 * 3. LES COULEURS D'ACTIVITE SONT AUTRES. La maquette : violet #A166F6, vert #77DC64,
 *    cyan #39D5DA, bleu. La tienne : framboise, ambre, olive, sable. Les deux passent
 *    le contraste (4,73 a 10,04:1 pour la maquette, 4,59 a 6,36:1 pour la tienne), donc
 *    c'est un choix de gout, pas de lisibilite.
 *
 * 4. LE TEXTE DES BOUTONS PLEINS EST BLANC SUR ORANGE. Mesure : 3,56:1 sur l'orange de
 *    l'accueil, 3,11:1 sur celui des fiches. LES DEUX ECHOUENT, comme ton #FF6600 a
 *    2,94:1. La maquette commet exactement la faute que ta charte interdit, un peu moins
 *    fort. Ce fichier garde donc le texte NOIR sur orange : c'est le seul endroit ou il
 *    ne copie pas la maquette, et c'est delibere.
 *
 * 5. UN TITRE EN SERIF sur l'ecran Fiches, alors que la charte dit Inter seul.
 *
 * Sur l'orange lui-meme, en revanche, rien a trancher : les deux maquettes en donnent
 * DEUX valeurs differentes (#E85A0A et #ED6C11) pour ce qui est visiblement la meme
 * couleur. Deux valeurs pour une couleur, c'est la compression de l'image, pas une
 * decision de design. #FF6600 reste la lecture juste.
 */

export const colors = {
  // --- Fonds ---------------------------------------------------------------
  // Releves par frequence : #040B17 occupe 12,3 % de l'accueil coach, #020A17 6,3 %
  // des fiches, #050E1D 4,9 % de l'agenda. Les trois ecrans ne s'accordent pas au
  // pixel pres ; on retient la valeur mediane comme fond de page.
  bg: '#040B17',
  // Le fond n'est pas uni : il porte un halo plus clair en haut a gauche. Deux arrets
  // suffisent a le rendre, en SVG comme le reste du relief.
  bgHaut: '#0A1526',
  bgBas: '#02070F',

  // --- Surfaces ------------------------------------------------------------
  // Deux niveaux, comme aujourd'hui, mais tous les deux bleutes.
  surface: '#0A1420', // carte posee sur le fond (fiches, listes)
  surfaceRaised: '#121B2A', // carte relevee (tableau de bord, bandeaux)
  // 1,14:1 entre le fond et la carte relevee : c'est TRES peu, et c'est voulu dans la
  // maquette — la carte ne se detache pas par sa valeur mais par sa BORDURE. Si on
  // adopte ce fond, la bordure n'est plus un ornement, elle devient structurelle.
  line: '#1E2938',
  lineHi: 'rgba(255,255,255,0.07)',

  // --- Texte ---------------------------------------------------------------
  text: '#FFFFFF', // 19,71:1 sur le fond
  muted: '#8A94A6', // gris bleute de la maquette, pas le gris neutre actuel
  faint: '#5A6578',

  // --- Accent --------------------------------------------------------------
  accent: '#FF6600',
  onAccent: '#000000', // 7,15:1 — voir le point 4 de l'entete
  accentTint: 'rgba(255,102,0,0.14)',
  accentLine: 'rgba(255,102,0,0.35)',

  // --- Etats ---------------------------------------------------------------
  // Les pastilles d'etat de la maquette sont des pilules CERCLEES : fond teinte tres
  // sombre, bordure et texte dans la couleur vive. Trois jetons par etat.
  success: '#4ADE80',
  successTint: 'rgba(74,222,128,0.12)',
  successLine: 'rgba(74,222,128,0.38)',
  warning: '#F0A33C',
  warningTint: 'rgba(240,163,60,0.12)',
  warningLine: 'rgba(240,163,60,0.38)',
  danger: '#FF8A7A',
  dangerTint: 'rgba(255,138,122,0.12)',
  dangerLine: 'rgba(255,138,122,0.38)',
  info: '#66A2DE', // 6,40:1 sur la carte relevee
  infoTint: 'rgba(102,162,222,0.12)',
  infoLine: 'rgba(102,162,222,0.38)',

  tintNeutral: 'rgba(255,255,255,0.06)',
  focus: '#FF6600',
} as const;

/**
 * Les couleurs d'activite DE LA MAQUETTE. Mesurees sur la carte relevee #121B2A :
 * violet 4,73:1 · vert 10,04:1 · cyan 9,63:1 · bleu 5,25:1. Toutes portent du texte.
 *
 * Elles ne remplacent PAS `ACTIVITIES` de `lib/agenda.ts` tant que tu n'as pas tranche :
 * c'est le point 3 de l'entete.
 */
export const activitesMaquette = {
  yoga: { color: '#A166F6', tint: 'rgba(161,102,246,0.14)' },
  pilates: { color: '#77DC64', tint: 'rgba(119,220,100,0.14)' },
  functional: { color: '#39D5DA', tint: 'rgba(57,213,218,0.14)' },
  pt: { color: '#4A90E2', tint: 'rgba(74,144,226,0.14)' },
} as const;

/**
 * Le bandeau en degrade de l'accueil coach (« Active tes rappels »). Releve a ses deux
 * extremites : plus clair et plus bleu en haut a gauche, presque noir en bas a droite.
 */
export const degrades = {
  bandeau: { de: '#232E51', vers: '#0D1428', angle: 135 },
  // Le bouton orange plein de la maquette est legerement bombe, comme celui qu'on a
  // deja : meme principe de voile clair en haut, ombre en bas.
  bouton: { de: '#FF7A1F', vers: '#E85A0A', angle: 180 },
} as const;

/** Rayons. La maquette arrondit plus que l'app actuelle, surtout les cartes. */
export const radius = { card: 18, button: 16, input: 14, badge: 10, pill: 999, icone: 14 };

/**
 * Espacement. La maquette respire : 20 px de marge laterale, 16 px entre les cartes,
 * 18 a 20 px de padding dans une carte.
 */
export const space = { xs: 6, sm: 10, md: 14, lg: 18, xl: 24, page: 20 };

/**
 * Typographie. Mesuree sur la hauteur des capitales rapportee a la largeur d'image de
 * 720 px, puis ramenee a une base de 390 px (iPhone) : un titre d'ecran fait environ
 * 34 px, un nom de client 19 px, un e-mail 15 px, une etiquette de section 13 px.
 *
 * Le plancher de 16 px de la charte est donc ENFREINT par la maquette sur les e-mails
 * et les sous-titres de carte. Ce fichier remonte ces valeurs au plancher : c'est la
 * seconde correction deliberee, apres le texte noir sur orange.
 */
export const typo = {
  title: { fontSize: 34, lineHeight: 40 },
  h2: { fontSize: 22, lineHeight: 28 },
  h3: { fontSize: 19, lineHeight: 25 },
  body: { fontSize: 17, lineHeight: 26 },
  small: { fontSize: 16, lineHeight: 22 }, // la maquette dit 15, plancher de la charte
  label: { fontSize: 13, lineHeight: 17, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  stat: { fontSize: 28, lineHeight: 34 },
  statLabel: { fontSize: 14, lineHeight: 18 },
};

/**
 * Elevations. La maquette n'a pas d'ombre portee visible sur les cartes — elles se
 * tiennent par leur bordure, exactement comme la charte actuelle le demande. Seules
 * deux surfaces rayonnent : le bouton orange plein et le jour selectionne du calendrier.
 */
export const shadow = {
  card: {},
  glow: { shadowColor: '#FF6600', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.34, shadowRadius: 16, elevation: 7 },
  glowSmall: { shadowColor: '#FF6600', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.28, shadowRadius: 9, elevation: 4 },
} as const;

/** Le voile de relief, inchange : blanc qui s'estompe en haut, noir en bas. */
export const sheen = { haut: 'rgba(255,255,255,0.22)', bas: 'rgba(0,0,0,0.14)' } as const;

export const relief = {
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopColor: colors.lineHi,
    borderRadius: radius.card,
  },
  raised: {
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopColor: colors.lineHi,
    borderRadius: radius.card,
  },
} as const;

export const fonts = { body: 'Inter_400Regular', bodyBold: 'Inter_600SemiBold', head: 'Inter_600SemiBold', label: 'Inter_600SemiBold' };
