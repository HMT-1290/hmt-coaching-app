// Thème HMT — direction visuelle de la plateforme de marque (validée le 2026-11-26,
// palette recalée le 2026-11-27 sur les couleurs réelles du logo : bleu #4889C9 et blanc).
//
// Trois règles qui gouvernent ce fichier :
//   1. Fond clair, encre sombre. Minimalisme suisse, pas de thème sombre « fitness ».
//   2. Le bleu profond porte l'action et la marque. Le bronze ne sert qu'au chiffre qui compte,
//      et ne dépasse jamais 2 % de la surface d'un écran.
//   3. Cible 55-70 ans : 18 px pour le texte courant, 16 px plancher pour les mentions.
//      Aucune taille sous 16 px dans cette échelle, jamais.
//
// Contrastes vérifiés sur le fond #FAFAF9 (seuil AA 4,5:1, AAA 7:1) :
//   encre 16,7:1 · gris secondaire 7,3:1 · bleu profond 7,44:1 · bleu moyen 5,13:1
//   blanc sur bleu profond 7,77:1 · blanc sur bleu moyen 5,36:1 · bronze 4,9:1

export const colors = {
  // --- Surfaces
  bg: '#FAFAF9', // fond de page, blanc cassé chaud
  surface: '#FFFFFF', // cartes, encarts, tableaux
  surface2: '#F1F0EE', // champs de saisie, zones en retrait

  // --- Texte
  text: '#1C1917', // encre : tout le texte courant et les titres
  muted: '#57534E', // légendes, mentions, texte secondaire
  line: '#D9D6D2', // filets, séparateurs, contours

  // --- Marque
  // `orange` et `blue` gardent leurs noms historiques : 78 appels dans l'app les utilisent.
  // Seules leurs valeurs changent. Les noms justes sont `brand` et `brandSoft`, plus bas.
  orange: '#2D557C', // action principale, libellés, états actifs — bleu profond du logo
  onOrange: '#FFFFFF', // texte posé sur l'action principale
  blue: '#3A6EA0', // marque secondaire : bulles de message, bordures, pictogrammes
  blueText: '#2D557C', // marque en texte sur fond clair
  tintOrange: 'rgba(45,85,124,0.10)', // aplat discret de l'action principale
  tintBlue: 'rgba(58,110,160,0.10)', // aplat discret de la marque secondaire

  // --- Noms canoniques, à préférer dans tout nouveau code
  brand: '#2D557C',
  brandSoft: '#3A6EA0',
  brandLight: '#498AC9', // le bleu exact du logo : aplats larges, illustrations, jamais de texte
  onBrand: '#FFFFFF',
  bronze: '#A16207', // accent rare : le chiffre qui compte, et rien d'autre
  bronzeTint: 'rgba(161,98,7,0.10)',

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

/** Ombres portées : un décalage et un flou doux, jamais un halo centré. */
export const shadow = {
  card: {
    shadowColor: '#1C1917',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  raised: {
    shadowColor: '#1C1917',
    shadowOpacity: 0.09,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
};

/** Cible tactile minimale. 48 px et non 44 : la cible a 55-70 ans. */
export const touch = { min: 48 };
