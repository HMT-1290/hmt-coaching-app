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
  /**
   * Carte mise en avant : le seul niveau au-dessus de `surface`. Il sert à distinguer
   * la carte qui porte l'action du jour des cartes de contexte autour d'elle. Deux
   * niveaux suffisent — un troisième et plus rien ne se détache.
   */
  surfaceRaised: '#1C2639',
  /** Survol d'une carte ou d'une ligne cliquable. Web seulement, le tactile n'a pas de survol. */
  hover: '#212C45',

  // --- Texte
  text: '#FFFFFF', // 19,3:1 sur le fond
  muted: '#B3B3B3', // gris secondaire, 9,2:1
  line: '#33405F', // séparateur franc : filets de tableau, pied de carte, divisions
  /**
   * Bordure de carte au repos, 1,51:1 sur une carte. Un peu plus sourde que `line`,
   * qui passe aux séparateurs. Ne pas descendre plus bas : testé à #28344F (1,34:1),
   * le bord devient invisible pour la cible 55-70 ans. La discrétion se prend sur le
   * filet de crête et la hiérarchie des surfaces, pas sur la visibilité du contour.
   */
  lineSoft: '#2E3C5A',
  /**
   * Filet de crête, posé sur le bord HAUT d'une carte uniquement. Un pixel plus clair
   * en haut et l'œil lit un volume éclairé par le dessus — c'est tout le relief, et il
   * ne coûte ni ombre ni calque. Jamais sur les quatre côtés : ce serait un contour.
   *
   * Réglé à 0,12 et non 0,09 : à 0,09 le filet est là pour un œil de 30 ans et absent
   * pour un œil de 65. Même raison que le plancher de 16 px — la discrétion s'arrête
   * là où la cible ne voit plus.
   */
  lineHi: 'rgba(255,255,255,0.12)',
  /** Anneau de focus clavier. Il doit se voir sur le fond ET sur une carte. */
  focus: '#8DB8E6',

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
  /**
   * Orange de survol, web seulement. Il éclaircit au lieu d'assombrir : un bouton qui
   * s'assombrit au passage du curseur se lit comme désactivé. Le texte nuit posé dessus
   * monte à 7,7:1, donc la règle « jamais de blanc sur l'orange » tient aussi ici.
   */
  accentHover: '#FF8124',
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
  /**
   * Aplats d'état pour les pastilles de statut : « payé », « en attente », « annulé ».
   * Le texte posé dessus reste la couleur pleine ci-dessus, qui garde son contraste
   * puisque la teinte ne change le fond que de quelques pour cent.
   */
  dangerHover: '#FFA294', // survol du bouton destructeur, 9,9:1 avec l'encre nuit
  dangerTint: 'rgba(255,138,122,0.14)',
  successTint: 'rgba(125,219,155,0.14)',
  warningTint: 'rgba(242,183,5,0.14)',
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
  // Le crénage négatif ne commence qu'à partir de 24 px : en dessous il ferme les
  // contre-formes d'Inter et coûte en lisibilité au lieu d'en gagner.
  display: { fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  h1: { fontSize: 30, lineHeight: 36, letterSpacing: -0.8 },
  h2: { fontSize: 24, lineHeight: 30, letterSpacing: -0.5 },
  h3: { fontSize: 20, lineHeight: 26 },
  bodyLarge: { fontSize: 20, lineHeight: 32 },
  body: { fontSize: 18, lineHeight: 29 }, // 1,6 — le défaut
  caption: { fontSize: 16, lineHeight: 24 }, // plancher : jamais moins
  /**
   * Libellé de section. L'interlettrage est passé de 1,2 à 0,5 : à 1,2 le mot se
   * disloque en lettres isolées et attire l'œil plus que le contenu qu'il annonce.
   * Un libellé nomme, il ne réclame pas.
   */
  label: { fontSize: 16, lineHeight: 20, letterSpacing: 0.5 },
  /**
   * Texte de bouton. Plus de capitales forcées : `BOUTON ENVOYER` était un reste de
   * la v0. En casse normale, le libellé se lit d'un coup au lieu d'être épelé, et les
   * accents français restent corrects — les capitales les perdent souvent.
   */
  button: { fontSize: 17, lineHeight: 22, letterSpacing: 0.2 },
  /**
   * Colonnes de chiffres de bilan : elles doivent s'aligner. `tabularNums` force des
   * chiffres de largeur fixe, sans quoi un 1 est plus étroit qu'un 8 et une colonne de
   * poids semaine après semaine ondule. Inter sait le faire.
   */
  figure: { fontSize: 28, lineHeight: 32, letterSpacing: -0.6 },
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

/**
 * Espacements. Groupes serrés, séparations généreuses.
 *
 * `section` est le seul ajout de la refonte : l'air entre deux blocs qui ne parlent pas
 * de la même chose. Avant, tout l'écran respirait à `xl` — en-tête, cartes, pied — donc
 * rien ne se regroupait et rien ne se séparait. Règle de lecture : à l'intérieur d'une
 * carte on reste sous `lg`, entre deux cartes `xl`, entre deux sections `section`.
 */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48, section: 40 };

/**
 * Rayons. Relevés d'un cran : à 12 px une carte de 560 px de large paraît carrée, à 16
 * elle paraît posée. `button` passe de 8 à 12 pour rester en accord avec elle — un bouton
 * plus anguleux que la carte qui le contient se lit comme un élément d'un autre jeu.
 * `pill` est réservé aux puces de choix et aux jauges.
 */
export const radius = { card: 16, button: 12, input: 12, pill: 999 };

/**
 * Relief, à composer dans un style de carte. Il n'y a pas d'ombre ici (voir `shadow`) :
 * le volume vient d'un filet de crête clair sur le bord HAUT uniquement, l'œil complétant
 * une lumière venue du dessus. `raised` ajoute une surface plus claire, pour la seule
 * carte qui porte l'action du moment.
 */
export const relief = {
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.lineSoft,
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

/**
 * Pas d'ombre portée. Sur un fond bleu nuit elle ne se verrait pas de toute façon :
 * les cartes se tiennent par leur bordure et par leur clarté. Les entrées restent
 * déclarées et vides pour ne pas casser les appels existants.
 */
export const shadow = { card: {}, raised: {} };

/** Cible tactile minimale. 48 px et non 44 : la cible a 55-70 ans. */
export const touch = { min: 48 };
