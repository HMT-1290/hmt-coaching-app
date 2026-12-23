import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Jeu d'icônes de l'app. Un seul trait, une seule graisse, un seul style.
 * Dessinées sur une grille 24, trait 2, extrémités arrondies.
 *
 * Trait porté de 1,8 à 2 le 23.12 : c'est la graisse de SSC, et à 21 px dans une
 * barre d'onglets l'écart se voit. Les sept icônes de navigation ont été redessinées
 * à cette occasion dans leur grammaire — maison pleine d'angles droits, haltère à
 * deux disques, couverts plutôt que feuille pour la nutrition, bulle arrondie pour
 * les messages. Les autres étaient déjà de cette famille et n'ont pas bougé.
 *
 * Règle : pas d'emoji à la place d'une icône. Un emoji change de dessin selon
 * le téléphone, ne prend pas la couleur du texte, et ne s'aligne pas sur la grille.
 */
export const ICONS: Record<string, string> = {
  /** Maison : toit en deux pentes, corps carré, porte centrée. */
  index: 'M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6.5H9V21H4a1 1 0 0 1-1-1z',
  /** Haltère : deux disques, deux colliers, une barre. */
  seance: 'M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11',
  /** Couverts : fourchette à trois dents et couteau. SSC met des couverts, pas une feuille. */
  nutrition: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M5 3v4M11 3v4M17.5 3c-1.4 2-2 4.2-2 6.3 0 1.6.7 2.7 2 2.7v9',
  /** Colonnes : la plus haute à droite, une progression se lit de gauche à droite. */
  progres: 'M3 21h18M7 21v-5M12 21v-9M17 21v-13',
  /** Bulle arrondie, coin bas gauche en pointe. */
  messages: 'M21 11.5a8 8 0 0 1-8.5 8 9 9 0 0 1-3.6-.7L4 20.5l1.8-4.6a8 8 0 0 1-.8-3.5 8 8 0 0 1 8.5-8 8 8 0 0 1 7.5 7.6z',
  exercices: 'M5 4h11l3 3v13H5zM9 11l5 3-5 3z',
  /** Calendrier : deux anneaux, une barre d'en-tête, et les points des jours. */
  reserver: 'M4 6h16a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM3 11h18M8 3v5M16 3v5',
  paiement: 'M3 6h18v12H3zM3 10h18M7 15h4',
  ressources: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  /** Petit groupe : deux silhouettes côte à côte. */
  groupe: 'M8 13c-2.2 0-4 1.6-4 3.6V19h8v-2.4c0-2-1.8-3.6-4-3.6zM16 13c2.2 0 4 1.6 4 3.6V19h-5',
  /** Deux empreintes decalees, l'une devant l'autre : la marche. Pas de bonhomme qui
      marche — a 18 px ses bras et ses jambes se confondent en une tache. */
  pas: 'M8.6 3.4c1.9 0 3.1 1.9 3.1 4.3s-1.2 4.8-3.1 4.8-3.1-2.4-3.1-4.8 1.2-4.3 3.1-4.3zM15.4 8.2c1.9 0 3.1 1.9 3.1 4.3s-1.2 4.8-3.1 4.8-3.1-2.4-3.1-4.8 1.2-4.3 3.1-4.3z',
  /** Coaching à distance : un téléphone. */
  mobile: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',


  // --- Ajoutées pour remplacer les emoji restés dans les boutons et les libellés.
  // Mêmes contraintes que les précédentes : grille 24, trait 1,8, bouts arrondis,
  // rien de plein. Un emoji change de dessin d'un téléphone à l'autre, ne prend pas
  // la couleur du texte et ne s'aligne pas sur la ligne de base : ces treize-là
  // réglaient chacune un de ces trois défauts au mauvais endroit.

  /** Ampoule : les idées de repas. */
  idee: 'M9.5 17h5M10 20h4M12 3a6 6 0 0 1 3.5 10.9c-.4.3-.5.7-.5 1.1H9c0-.4-.1-.8-.5-1.1A6 6 0 0 1 12 3z',
  /** Feuille avec un coin plié : un PDF, un dossier à lire. */
  document: 'M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7zM14 3v4h4M9 13h6M9 17h4',
  /** Appareil photo : une pièce jointe image. */
  photo: 'M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
  /**
   * Caméra : une vidéo. Le clap de tournage a été essayé d'abord — à 24 px sa barre
   * oblique ne se lit plus et l'icône devient une fenêtre de navigateur.
   */
  video: 'M3 7h11a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM15 11l6-3.5v9L15 13z',
  /** Micro : un message vocal. */
  micro: 'M12 3a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-5 0v-6A2.5 2.5 0 0 1 12 3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6',
  /** Cadenas fermé : un contenu payant, pas encore débloqué. */
  verrou: 'M5 11h14a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1zM8 11V7a4 4 0 0 1 8 0v4M12 15v3',
  /** Horloge : en attente de validation. */
  attente: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM12 7v5l3.5 2',
  /** Coche dans un cercle : validé, débloqué. */
  valide: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM8 12.2l2.7 2.7L16 9.6',
  /**
   * Crayon posé en biais : corriger un créneau. La gomme a été essayée au bout —
   * à 20 px elle ressemble à un trait de plus et l'outil n'est plus reconnaissable.
   */
  editer: 'M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17zM14.5 7l2.5 2.5',
  /** Trombone : joindre un fichier. */
  trombone: 'M19 11.5l-7.2 7.2a4.2 4.2 0 0 1-6-6l7.6-7.6a2.8 2.8 0 0 1 4 4l-7.5 7.5a1.4 1.4 0 0 1-2-2l6.8-6.8',
  /** Flèche d'envoi, pointe à droite — sens de lecture, donc sens de l'envoi. */
  envoyer: 'M21 12L3 4l4 8-4 8z',
  /** Épingle de carte : un lieu, un studio. */
  lieu: 'M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z',
  /** Goutte : l'hydratation. */
  eau: 'M12 3.5c3.2 3.6 6 6.6 6 9.8a6 6 0 0 1-12 0c0-3.2 2.8-6.2 6-9.8z',
  /** Croissant de lune : le sommeil. */
  lune: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  /** Carré d'arrêt : l'enregistrement en cours, qu'un nouvel appui termine. */
  arret: 'M8.5 8h7a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-.5.5h-7a.5.5 0 0 1-.5-.5v-7a.5.5 0 0 1 .5-.5z',
  /** Combiné : un appel. */
  telephone:
    'M7 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6L17 12.5 21 14v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 5 5.2 2 2 0 0 1 7 3z',

  // --- Ajoutees le 11.12 avec l'en-tete de section et le champ de recherche.
  /** Loupe. Le tracé n'est que le manche : le cercle vient de CIRCLES. */
  recherche: 'M16.6 16.6L21 21',
  plus: 'M12 5v14M5 12h14',
};

/** Cercles complémentaires, pour les icônes que le seul tracé ne suffit pas à dessiner. */

const CIRCLES: Record<string, { cx: number; cy: number; r: number }[]> = {
  recherche: [{ cx: 11, cy: 11, r: 7 }],
  groupe: [
    { cx: 8, cy: 8, r: 2.4 },
    { cx: 16, cy: 8, r: 2.4 },
  ],
  /** L'objectif de l'appareil photo. */
  photo: [{ cx: 12, cy: 13, r: 3.4 }],
  /** Les jours cochés du calendrier : trois points, comme le `calendar-days` de SSC. */
  reserver: [
    { cx: 8, cy: 15, r: 0.6 },
    { cx: 12, cy: 15, r: 0.6 },
    { cx: 16, cy: 15, r: 0.6 },
  ],
};

export function Icon({ name, color, size = 24 }: { name: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name] ?? ICONS.index} />
      {(CIRCLES[name] ?? []).map((c, i) => (
        <Circle key={i} cx={c.cx} cy={c.cy} r={c.r} />
      ))}
    </Svg>
  );
}
