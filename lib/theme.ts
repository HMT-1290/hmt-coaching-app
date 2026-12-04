// Thème HMT — fond bleu nuit, bleu du logo, accent orange.
// Retour à la direction visuelle de la v0, demandé par Eric le 2026-12-04 :
// « le fond bleu foncé et des notes d'orange », en gardant l'app d'aujourd'hui.
//
// Quatre règles qui gouvernent ce fichier :
//   1. Fond bleu nuit, encre blanche. Les cartes se détachent par leur bordure,
//      pas par une ombre : sur fond sombre une ombre ne se voit pas.
//   2. L'orange ne porte JAMAIS de texte blanc — 2,9:1, illisible. Le texte posé
//      sur un aplat orange est en bleu nuit (`onAccent`), 6,6:1. Même règle pour
//      le bleu moyen #498AC9 : blanc dessus 3,6:1, donc aplats et courbes seulement.
//   3. L'orange est un accent : bouton principal, état actif, le chiffre qui compte.
//      Le texte courant et les liens sont en bleu clair, pas en orange.
//   4. Cible 55-70 ans : 18 px pour le texte courant, 16 px plancher. L'échelle
//      typographique ci-dessous ne change pas, elle ne dépend pas de la couleur.
//
// Contrastes vérifiés sur le fond nuit #0A0E1A (seuil AA 4,5:1) :
//   blanc 19,3:1 · gris 9,2:1 · bleu clair 9,3:1 · orange 6,6:1 · bleu moyen 5,3:1
//   nuit sur orange 6,6:1 · danger 8,4:1 · succès 11,4:1

export const colors = {
  // --- Surfaces : bleu nuit, cartes légèrement relevées
  bg: '#0A0E1A', // fond de page, bleu nuit de la v0
  surface: '#161E31', // cartes, encarts, tableaux — 1,16:1 sur le fond, la bordure fait le reste
  surface2: '#1F2A42', // champs de saisie, zones en retrait

  // --- Texte
  text: '#FFFFFF', // 19,3:1 sur le fond
  muted: '#B3B3B3', // gris secondaire, 9,2:1
  line: '#33405F', // bordure des cartes, 1,6:1 sur une carte

  /**
   * --- Marque
   * `brand` est la couleur du TEXTE et des icônes de marque sur fond sombre : un bleu
   * clair, lisible partout (9,3:1). C'est le jeton le plus utilisé de l'app, ~100 appels.
   * Les aplats, eux, prennent `brandLight` ou `accent`, jamais `brand`.
   */
  brand: '#8DB8E6',
  brandSoft: '#6FA3D8', // second niveau de texte bleu, 6,9:1
  // Bleu du logo. Aplats, filets, courbes de graphique. Blanc dessus : 3,6:1,
  // donc jamais de texte courant posé dessus.
  brandLight: '#498AC9',
  /**
   * Bleu profond, le seul aplat de cette palette qui porte du texte BLANC (8,4:1) :
   * bulles de messages envoyés, bandeaux. Il se détache du fond nuit de 2,3:1.
   * Ne pas le confondre avec `brandLight`, qui ne porte que du texte bleu nuit.
   */
  brandDeep: '#2A4F7C',
  onBrand: '#0A0E1A', // texte posé sur un aplat clair (bleu ou orange) : le bleu nuit
  tintBrand: 'rgba(73,138,201,0.18)',
  tintBrandSoft: 'rgba(73,138,201,0.10)',

  /**
   * --- Accent orange
   * Bouton principal, état actif, puce sélectionnée, le chiffre qui compte.
   * Toujours avec `onAccent` dessus. Jamais de blanc.
   */
  accent: '#FF6600',
  onAccent: '#0A0E1A',
  accentTint: 'rgba(255,102,0,0.16)',
  /**
   * `bronze` était l'accent chaud du thème clair. Sur fond nuit il vire au brun sale
   * (2,1:1, illisible) : il pointe maintenant sur l'orange. Le jeton est conservé pour
   * ne pas casser les appels existants ; dans du code neuf, écrire `accent`.
   */
  bronze: '#FF6600',
  bronzeTint: 'rgba(255,102,0,0.16)',

  // --- États, éclaircis pour tenir sur fond sombre
  danger: '#FF8A7A', // 8,4:1
  success: '#7DDB9B', // 11,4:1
  warning: '#F2B705', // 10,9:1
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
   * assumée : à 375 px de large, cinq onglets laissent 75 px chacun, soit 65 utiles.
   * « Messages », le plus long, mesure 64 px à 13 px — et 79 px à 16 px. Même après le
   * raccourcissement de « Ressources » en « Fiches » le 04.12, le plancher de 16 px ne
   * repasse pas ici. Un libellé coupé est moins lisible qu'un libellé petit : l'icône porte
   * le sens, le texte le confirme. iOS lui-même descend à 10 pt.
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
 * Pas d'ombre portée. Sur un fond bleu nuit elle ne se verrait pas de toute façon :
 * les cartes se tiennent par leur bordure et par leur clarté. Les entrées restent
 * déclarées et vides pour ne pas casser les appels existants.
 */
export const shadow = { card: {}, raised: {} };

/** Cible tactile minimale. 48 px et non 44 : la cible a 55-70 ans. */
export const touch = { min: 48 };
