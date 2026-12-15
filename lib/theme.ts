// Thème HMT — fond noir, encre blanche, accent orange. Pas de bleu.
//
// Le bleu a été retiré le 2026-12-09 à la demande d'Eric, sur la base d'une maquette
// qu'il a choisie : noir, blanc, gris, orange. L'app perd le bleu clair qui portait
// ~86 textes et le bleu du logo qui portait les aplats et les courbes. Le logo lui-même
// reste bleu : c'est sa marque, elle ne se redessine pas depuis un fichier de thème.
//
// Quatre règles qui gouvernent ce fichier :
//   1. Fond noir, encre blanche. Les cartes se détachent par leur bordure et par leur
//      clarté, pas par une ombre : sur du noir une ombre ne se voit pas.
//   2. L'orange ne porte JAMAIS de texte blanc — 2,94:1, illisible. Le texte posé sur
//      un aplat orange est NOIR (`onAccent`), 7,15:1. C'est la règle la plus fragile
//      de la palette, parce que blanc-sur-orange a l'air juste et ne l'est pas.
//   3. L'orange est un accent, pas une couleur de texte. Il porte le chiffre qui compte,
//      le lien, l'état actif, le bouton principal. Le texte courant est blanc, le texte
//      secondaire gris. Un écran où tout est orange n'a plus rien en avant.
//   4. Cible 55-70 ans : 18 px pour le texte courant, 16 px plancher, cibles de 48 px.
//      Rien de tout ça ne dépend de la couleur du fond.
//
// Contrastes mesurés (seuil AA 4,5:1 pour le texte, 3:1 pour le graphique). Le pire cas
// n'est pas le fond noir mais la carte relevée #2C2C2E, et c'est lui qui est donné ici :
//   blanc 13,9:1 · gris 5,4:1 · orange 4,8:1 · danger 6,1:1 · succès 8,3:1 · warning 7,7:1
//   noir sur orange 7,15:1 · noir sur orange survolé 8,4:1
// Le gris est passé de #8E8E93 (celui de la maquette) à #A1A1A6 : sur une carte relevée
// le premier tombait à 4,27:1, sous le seuil. Une couleur relevée sur une image n'est
// pas une couleur vérifiée.

export const colors = {
  // --- Surfaces : noir, puis deux crans de gris très sombre
  bg: '#040B17', // fond de page — bleu nuit des maquettes du 15.12, releve par decodage des PNG
  surface: '#0A1420', // cartes, encarts, tableaux — 1,14:1 sur le fond : ici la BORDURE fait tout le travail
  /**
   * Un cran au-dessus de la carte. Deux rôles, une seule valeur, et c'est volontaire :
   * les champs de saisie et la carte qui porte l'action du jour sont tous deux « posés
   * sur » une carte. Inventer deux gris séparés par 2 % ne ferait pas deux niveaux,
   * juste deux valeurs à maintenir.
   *
   * Les champs sont RELEVÉS et non en creux : sur du noir, un champ plus sombre que sa
   * carte disparaît — il n'y a plus rien en dessous. Testé à #141416, 1,08:1 contre la
   * carte, le contour était le seul indice qu'un champ existait.
   */
  surface2: '#121B2A',
  surfaceRaised: '#121B2A',
  /** Survol d'une carte ou d'une ligne cliquable. Web seulement, le tactile n'a pas de survol. */
  hover: '#182236',

  // --- Texte
  text: '#FFFFFF', // 21:1 sur le fond, 13,9:1 au pire cas
  /**
   * Gris secondaire. 8,16:1 sur le fond, 5,42:1 sur une carte relevée. La maquette
   * utilisait #8E8E93, qui tombait à 4,27:1 dans ce dernier cas : sous le seuil, donc
   * écarté. L'écart avec le blanc reste franc, le rôle secondaire se lit toujours.
   */
  muted: '#8A94A6', // gris BLEUTE des maquettes — 5,65:1 sur la carte relevee, 6,45:1 sur le fond
  line: '#2A3545', // séparateur franc : filets de tableau, pied de carte, divisions
  /**
   * Bordure de carte au repos. Ne pas descendre plus bas : à ce niveau le bord est déjà
   * discret, et la cible 55-70 ans perd un contour avant un œil de 30 ans. La discrétion
   * se prend sur le filet de crête et la hiérarchie des surfaces, pas sur la visibilité
   * du contour.
   */
  lineSoft: '#1E2938',
  /**
   * Filet de crête, posé sur le bord HAUT d'une carte uniquement. Un pixel plus clair en
   * haut et l'œil lit un volume éclairé par le dessus — c'est tout le relief, et il ne
   * coûte ni ombre ni calque. Jamais sur les quatre côtés : ce serait un contour.
   */
  lineHi: 'rgba(255,255,255,0.10)',
  /**
   * Anneau de focus clavier. Il est orange et non blanc : sur du noir, un anneau blanc
   * se confond avec le texte qu'il entoure. 7,15:1 sur le fond, 4,75:1 sur un champ.
   */
  focus: '#FF6600',

  /**
   * --- Accent orange
   * La seule couleur de marque qui reste. Bouton principal, état actif, lien, puce
   * sélectionnée, le chiffre qui compte, les courbes de graphique.
   *
   * Toujours `onAccent` dessus, JAMAIS de blanc : 2,94:1.
   */
  accent: '#FF6600',
  /**
   * Orange de survol, web seulement. Il éclaircit au lieu d'assombrir : un bouton qui
   * s'assombrit au passage du curseur se lit comme désactivé. Le noir posé dessus monte
   * à 8,4:1, donc la règle « jamais de blanc sur l'orange » tient aussi ici.
   */
  accentHover: '#FF8124',
  /** Le NOIR, et non le bleu nuit d'avant : c'est le texte posé sur un aplat orange. */
  onAccent: '#000000',
  accentTint: 'rgba(255,102,0,0.16)',
  accentTintSoft: 'rgba(255,102,0,0.10)',
  /** Bordure de la pilule orange, pour la symetrie avec les autres etats. */
  accentLine: 'rgba(255,102,0,0.38)',
  /**
   * Teinte neutre : fond d'un avatar à initiales, d'un encart d'information, d'une
   * pastille sans état. Elle remplace les teintes bleues, qui n'avaient pas d'équivalent
   * orange sans que tout l'écran se mette à crier.
   */
  tintNeutral: 'rgba(255,255,255,0.06)',

  /**
   * Bordures des pastilles d'etat, posees le 15.12 avec le passage au bleu nuit.
   * La maquette dessine ses badges en PILULES CERCLEES : fond teinte a 12 %, bordure
   * a 38 %, texte dans la couleur vive. Mesure sur la nouvelle carte #121B2A :
   * success 7,32:1 · warning 6,70:1 · danger 6,24:1 · info 6,46:1.
   *
   * success et info ne sont PAS les verts et bleus releves sur les maquettes : mesures,
   * ils tombaient a 16,2 du vert Pilates et 14,7 du bleu Personal training en deltaE,
   * sous le seuil de 20 que lib/agenda.ts impose. Une pastille d'activite se serait lue
   * comme un etat. Ils ont ete ecartes a 32,2 et 23,9.
   */
  successLine: 'rgba(52,211,153,0.38)',
  warningLine: 'rgba(240,163,60,0.38)',
  dangerLine: 'rgba(255,138,122,0.38)',
  infoLine: 'rgba(138,182,232,0.38)',
  /** Le bleu d'information des maquettes : lieux, prix, reperes neutres. 6,40:1. */
  info: '#8AB6E8',
  infoTint: 'rgba(138,182,232,0.12)',

  // --- États
  danger: '#FF8A7A', // 8,61:1 sur le fond, 7,54:1 au pire cas
  success: '#34D399', // 8,98:1 au pire cas — ECARTE du vert Pilates des maquettes, voir lib/agenda.ts
  warning: '#F0A33C', // 9,39:1 / 8,23:1 — l ambre des maquettes
  dangerHover: '#FFA294', // survol du bouton destructeur
  /**
   * Aplats d'état pour les pastilles de statut : « payé », « en attente », « annulé ».
   * Le texte posé dessus reste la couleur pleine ci-dessus, qui garde son contraste
   * puisque la teinte ne change le fond que de quelques pour cent.
   */
  dangerTint: 'rgba(255,138,122,0.12)',
  successTint: 'rgba(52,211,153,0.12)',
  warningTint: 'rgba(240,163,60,0.12)',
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
 *
 * Relevés une seconde fois le 11.12 (16 → 18, 12 → 14), sur la maquette « Coach Pro »
 * qu'Eric a choisie comme référence : elle pose ses cartes à 18 px et ses champs à 14 px.
 * Les trois valeurs montent ENSEMBLE, c'est tout l'intérêt : un champ resté à 12 dans une
 * carte à 18 se lit comme un morceau rapporté d'une autre app.
 */
export const radius = { card: 22, button: 18, input: 16, pill: 999 };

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
 * Pas d'ombre portée NOIRE. Sur un fond noir elle ne se verrait pas de toute façon :
 * les cartes se tiennent par leur bordure et par leur clarté. Les entrées `card` et
 * `raised` restent déclarées et vides pour ne pas casser les appels existants.
 *
 * `glow` est l'exception, ajoutée le 11.12 sur la seconde maquette d'Eric. Ce n'est PAS
 * un retour de l'ombre portée, et la nuance décide de tout : une ombre noire sur du noir
 * est invisible, une lueur ORANGE sur du noir se voit parfaitement. Elle ne sert donc
 * jamais à poser une carte — elle n'a rien à poser — mais à faire rayonner les deux
 * seules surfaces oranges de l'app, le bouton principal et la pastille active. Posée
 * ailleurs, elle rendrait l'orange banal, qui est tout ce qu'il ne doit pas être.
 */
export const shadow = {
  card: {},
  raised: {},
  glow: {
    shadowColor: '#FF6600',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.38,
    shadowRadius: 18,
    elevation: 8,
  },
  glowSmall: {
    shadowColor: '#FF6600',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
} as const;

/**
 * Le dégradé, fabriqué SANS bibliothèque.
 *
 * La maquette pose `linear-gradient(180deg, #ff8c33, #ff6b00, #e65c00)` plus un voile
 * blanc sur la moitié haute. React Native ne connaît pas les dégradés CSS, et installer
 * `expo-linear-gradient` pour deux surfaces était une dépendance de plus à maintenir et
 * à charger. Deux calques suffisent et donnent exactement l'effet recherché : un voile
 * clair en haut, un voile sombre en bas, posés sur l'aplat d'accent.
 *
 * Les deux valeurs sont des BLANCS et des NOIRS transparents, jamais une couleur :
 * posées sur l'orange elles l'éclaircissent et l'assombrissent sans le faire virer.
 *
 * Mesuré, et pas estimé — ma première version de ce commentaire donnait deux chiffres
 * faux et inversés. Le voile produit #FF8E42 en haut et #D65600 en bas. Le texte NOIR y
 * tient 9,20:1 et 5,19:1, au-dessus du seuil de 4,5:1 aux deux extrémités. Le texte
 * blanc de la maquette, lui, tombe à 2,28:1 en haut et 4,05:1 en bas : il échoue aux
 * DEUX bouts de son propre dégradé, et c'est la raison pour laquelle il n'est pas repris.
 */
export const sheen = {
  haut: 'rgba(255,255,255,0.22)',
  bas: 'rgba(0,0,0,0.14)',
} as const;

/** Cible tactile minimale. 48 px et non 44 : la cible a 55-70 ans. */
export const touch = { min: 48 };
