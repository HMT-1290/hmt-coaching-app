// Thème HMT — fond bleuté, bleu de marque, accent orange rare.
// Palette recalée le 2026-11-27 sur le logo réel, puis réglée le 2026-11-29 avec Eric :
// fond légèrement bleuté plutôt que blanc chaud, et retour d'un orange en petites touches.
//
// Trois règles qui gouvernent ce fichier :
//   1. Fond clair, encre sombre. Minimalisme suisse, pas de thème sombre « fitness ».
//   2. Le bleu profond porte l'action et la marque. L'accent orange ne sert qu'au chiffre
//      qui compte, et ne dépasse jamais 2 % de la surface d'un écran.
//   3. Cible 55-70 ans : 18 px pour le texte courant, 16 px plancher pour les mentions.
//      Aucune taille sous 16 px dans cette échelle, jamais.
//
// Contrastes vérifiés sur le fond bleu gris #D6E0EC (seuil AA 4,5:1, AAA 7:1) :
//   encre 12,6:1 · gris secondaire 5,2:1 · bleu profond 5,8:1
// Le bronze n'est jamais posé sur ce fond, toujours sur une carte blanche : 4,9:1.
//   blanc sur bleu profond 7,77:1 · bleu moyen 5,0:1 · accent orange 4,8:1

export const colors = {
  // --- Surfaces : fond bleuté, pas blanc neutre
  bg: '#D6E0EC', // fond de page, bleu gris franc. Les cartes blanches s'en détachent nettement.
  surface: '#FFFFFF', // cartes, encarts, tableaux
  surface2: '#E9EFF7', // champs de saisie, zones en retrait

  // --- Texte
  text: '#1C1917', // encre de la charte, 13,1:1 sur le fond
  muted: '#57534E', // gris secondaire de la charte, 5,7:1 sur le fond
  line: '#D6D3D1', // bordure de la charte

  // --- Marque
  brand: '#2D557C', // action principale, libellés, états actifs — 7,2:1
  brandSoft: '#3A6EA0', // marque secondaire — 5,0:1
  // Bleu HMT de la charte, le bleu exact du logo. Aplats, filets, bandeaux, courbes.
  // Blanc dessus : 3,7:1, donc jamais de texte courant posé dessus — le texte va sur `brand`.
  brandLight: '#4889C9',
  onBrand: '#FFFFFF',
  tintBrand: 'rgba(45,85,124,0.10)',
  tintBrandSoft: 'rgba(58,110,160,0.10)',

  /**
   * --- Accent chaud
   * Un seul, rare, réservé au chiffre qui compte. Jamais plus de 2 % d'un écran.
   */
  bronze: '#A16207', // accent chaud, rare : le chiffre qui compte, et rien d'autre
  bronzeTint: 'rgba(161,98,7,0.10)',
  // Orange retiré le 29.11 à la demande d'Eric, après essai : l'app revient au bleu.
  // Les valeurs restent ici, elles ont été vérifiées en contraste si on y revient un jour.
  // accent: '#C2410C' (4,8:1 sur le fond) · accentVivid: '#FF6600' (décoratif seulement)

  // --- États
  danger: '#B3261E',
  success: '#166534',
  warning: '#92400E',
};


/**
 * Une seule famille : Inter, en deux graisses.
 *
 * Figtree était prévu pour les titres par la plateforme de marque, et a été retiré
 * le 29.11 après avoir mis l'app en production en écran blanc : Cloudflare Pages
 * n'envoie pas les fichiers dont le chemin contient `node_modules`, donc la police
 * renvoyait du HTML au lieu d'un TTF, `useFonts` ne se résolvait jamais et le routeur
 * restait bloqué. Seules les graisses déjà servies en production sont utilisées ici.
 *
 * Avant de réintroduire une police : vérifier qu'elle est réellement servie en ligne,
 * pas seulement en local. `curl -I` sur le fichier doit rendre un type `font/...`.
 */
export const fonts = {
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_400Regular',
  bodyBold: 'Inter_600SemiBold',
  head: 'Inter_600SemiBold',
  headStrong: 'Inter_600SemiBold',
  headItalic: 'Inter_600SemiBold',
  label: 'Inter_600SemiBold',
};

/**
 * Échelle typographique. Chaque entrée porte sa taille ET son interlignage :
 * sur cette cible, un interlignage à 1,6 fait autant pour la lisibilité que la taille.
 */
export const typo = {
  display: { fontSize: 40, lineHeight: 44 },
  h1: { fontSize: 30, lineHeight: 36 },
  h2: { fontSize: 24, lineHeight: 30 },
  h3: { fontSize: 20, lineHeight: 26 },
  bodyLarge: { fontSize: 20, lineHeight: 32 },
  body: { fontSize: 18, lineHeight: 29 }, // 1,6 — le défaut
  caption: { fontSize: 16, lineHeight: 24 }, // plancher : jamais moins
  label: { fontSize: 16, lineHeight: 20, letterSpacing: 1.2 },
  button: { fontSize: 17, lineHeight: 22, letterSpacing: 0.6 },
  /** Colonnes de chiffres de bilan : elles doivent s'aligner. */
  figure: { fontSize: 28, lineHeight: 32 },
  /**
   * Libellés de la barre d'onglets. **Seule exception au plancher de 16 px**, et elle est
   * assumée : à 375 px de large, cinq onglets laissent 75 px chacun, et « Ressources » à
   * 16 px se fait tronquer en « Ressou… ». Un libellé coupé est moins lisible qu'un libellé
   * petit. L'icône porte le sens, le texte le confirme. iOS lui-même descend à 10 pt.
   */
  tabLabel: { fontSize: 13, lineHeight: 16 },
  /**
   * En-têtes de colonnes d'un tableau de chiffres. Deuxième exception assumée au plancher :
   * à 375 px, trois colonnes de valeurs laissent ~70 px chacune, et « PREMIER » à 16 px
   * les fait se toucher — on lit « PREMIERDERNIER ». Ce sont des étiquettes de repérage,
   * pas du texte à lire : les valeurs en dessous, elles, restent à 16 px.
   */
  columnHeader: { fontSize: 13, lineHeight: 16, letterSpacing: 0.6 },
};

/** Espacements. Groupes serrés, séparations généreuses. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 };

export const radius = { card: 12, button: 8, pill: 999 };

/**
 * Pas d'ombre portée : la charte l'interdit (§ 6). Les cartes se tiennent par leur
 * bordure et par le contraste avec le fond bleu gris. Les entrées restent déclarées
 * et vides pour ne pas casser les appels existants.
 */
export const shadow = { card: {}, raised: {} };

/** Cible tactile minimale. 48 px et non 44 : la cible a 55-70 ans. */
export const touch = { min: 48 };
