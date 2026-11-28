import Svg, { Circle, Path } from 'react-native-svg';

/**
 * Jeu d'icônes de l'app. Un seul trait, une seule graisse, un seul style.
 * Dessinées sur une grille 24, trait 1,8, extrémités arrondies.
 *
 * Règle : pas d'emoji à la place d'une icône. Un emoji change de dessin selon
 * le téléphone, ne prend pas la couleur du texte, et ne s'aligne pas sur la grille.
 */
export const ICONS: Record<string, string> = {
  index: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  seance: 'M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12',
  nutrition:
    'M12 8c-1-3-4-3.5-5.5-2.2-2.8 2.4-1.6 9 1.3 11.8 1.5 1.4 2.7 1 4.2 0 1.5 1 2.7 1.4 4.2 0 2.9-2.8 4.1-9.4 1.3-11.8C16 4.5 13 5 12 8zM12 8c0-2 1-3.5 3-4.5',
  progres: 'M3 20h18M6 16v-4M11 16V7M16 16v-6M21 16V5',
  messages: 'M4 5h16v11H9l-5 4z',
  exercices: 'M5 4h11l3 3v13H5zM9 11l5 3-5 3z',
  reserver: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
  paiement: 'M3 6h18v12H3zM3 10h18M7 15h4',
  ressources: 'M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z',
  /** Petit groupe : deux silhouettes côte à côte. */
  groupe: 'M8 13c-2.2 0-4 1.6-4 3.6V19h8v-2.4c0-2-1.8-3.6-4-3.6zM16 13c2.2 0 4 1.6 4 3.6V19h-5',
  /** Coaching à distance : un téléphone. */
  mobile: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
};

/** Cercles complémentaires, pour les icônes que le seul tracé ne suffit pas à dessiner. */
const CIRCLES: Record<string, { cx: number; cy: number; r: number }[]> = {
  groupe: [
    { cx: 8, cy: 8, r: 2.4 },
    { cx: 16, cy: 8, r: 2.4 },
  ],
};

export function Icon({ name, color, size = 24 }: { name: string; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      <Path d={ICONS[name] ?? ICONS.index} />
      {(CIRCLES[name] ?? []).map((c, i) => (
        <Circle key={i} cx={c.cx} cy={c.cy} r={c.r} />
      ))}
    </Svg>
  );
}
