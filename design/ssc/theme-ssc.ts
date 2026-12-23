/**
 * Thème SSC — reconstitution, relevé le 2026-12-23.
 *
 * Même forme que `lib/theme.ts` pour que la comparaison soit directe. Ce fichier
 * n'est importé par rien et ne doit pas l'être : il décrit le design d'un
 * concurrent, il ne le reprend pas.
 *
 * Méthode : variables CSS lues sur https://smart-sports-coaching.com/fr dans les
 * deux thèmes, converties de lab() en sRGB par rendu canvas, contrastes calculés
 * en WCAG 2.1 relative luminance. Les valeurs sont donc mesurées, pas relevées
 * à l'œil sur une capture.
 *
 * Ce qui n'est PAS ici : l'intérieur de l'espace coach et de l'app client, qui
 * demandent un compte. Tout ce qui concerne l'app mobile vient de leurs maquettes
 * marketing et des captures de l'App Store, donc de leur communication.
 *
 * Nature du système : Tailwind v4 + shadcn/ui, preset « new-york », base
 * neutral. Les noms de jetons (--card, --muted, --ring, --sidebar, --chart-1…),
 * le rayon 0.625rem et les cinq couleurs de graphique sont les valeurs par
 * défaut de shadcn, non retouchées. La seule décision de marque est le rouge.
 */

export const colorsLight = {
  bg: '#ffffff',
  surface: '#ffffff',          // la carte a la couleur du fond : c'est la bordure qui la tient
  surfaceRaised: '#f5f5f5',
  hover: '#f5f5f5',

  text: '#0a0a0a',             // 19,80:1
  muted: '#737373',            // 4,74:1 sur blanc — mais 4,35:1 sur #f5f5f5 : sous le seuil
  line: '#e5e5e5',
  focus: '#d40924',            // l'anneau de focus est la couleur de marque

  accent: '#d40924',           // 5,43:1 sur blanc
  onAccent: '#fafafa',         // 5,21:1 sur le rouge : conforme
  danger: '#e7000b',           // ~7 deltaE du rouge de marque : indistinguable en usage

  chart: ['#f54a00', '#009689', '#104e64', '#ffb900', '#fe9a00'],

  /** Teintes de bloc pleine largeur, mesurées sur la page d'accueil. */
  tintTraining: '#fff0f1',
  tintTrainingInner: '#fdf1f1',
  tintStore: '#f8f7f5',
  tintProof: '#f0f5f2',        // ne suit PAS le thème : identique en sombre
};

export const colorsDark = {
  bg: '#0a0a0a',
  surface: '#171717',
  surfaceRaised: '#262626',
  hover: '#262626',

  text: '#fafafa',             // 18,97:1
  muted: '#a1a1a1',            // 7,66:1 sur le fond, 6,94:1 sur la carte
  line: 'rgba(255,255,255,0.10)',
  focus: '#ff2335',

  accent: '#ff2335',           // 5,23:1 sur le fond, 4,73:1 sur la carte
  /**
   * ⚠ 3,63:1 sur l'aplat rouge, en texte 16 px de graisse 500.
   * C'est la même faute de classe que blanc-sur-orange chez nous : le blanc sur
   * un rouge vif a l'air juste et ne l'est pas. Mesuré sur le bouton « Essayer
   * gratuitement 7 jours » de leur page d'accueil en thème sombre.
   */
  onAccent: '#fafafa',
  danger: '#ff6467',

  chart: ['#1447e6', '#00bc7d', '#fe9a00', '#ad46ff', '#ff2056'],

  tintTraining: '#291b20',
  tintTrainingInner: '#281d21',
  tintStore: '#18191b',
  tintProof: '#f0f5f2',        // bloc resté clair en thème sombre
};

/**
 * Typographie — aucune police de marque.
 *
 * La pile est `ui-sans-serif, system-ui, sans-serif` : SF Pro sur Apple, Segoe
 * UI sur Windows, Roboto sur Android. Zéro fichier de police chargé, donc zéro
 * risque du type de celui qui nous a mis en Times en production — et zéro
 * signature visuelle. Le texte de SSC ressemble à celui de son système
 * d'exploitation.
 */
export const fonts = {
  body: 'ui-sans-serif, system-ui, sans-serif',
  head: 'ui-sans-serif, system-ui, sans-serif',
};

/** Échelle relevée sur la page d'accueil en 1211 px de large. */
export const typo = {
  h1: { fontSize: 60, lineHeight: 60, fontWeight: 600, letterSpacing: 0 },
  h2: { fontSize: 36, lineHeight: 40, fontWeight: 600, letterSpacing: 0 },
  h3: { fontSize: 20, lineHeight: 28, fontWeight: 600, letterSpacing: -0.5 },
  lead: { fontSize: 20, lineHeight: 28, fontWeight: 400 },
  body: { fontSize: 16, lineHeight: 24, fontWeight: 400 },
  button: { fontSize: 14, lineHeight: 20, fontWeight: 500 },  // 16 px pour les CTA du héros
};

/** Forme. */
export const shape = {
  radius: 10,          // 0.625rem, défaut shadcn
  radiusPill: 9999,    // boutons, pilule de navigation, onglets
  ctaHeight: 48,       // les CTA du héros tiennent la cible tactile
  border: 1,
};

/** Pas d'ombre déclarée dans les jetons : la profondeur vient des surfaces et des bordures. */
export const shadow = {};
