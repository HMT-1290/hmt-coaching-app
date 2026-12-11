// Catalogue des tests Kinvent utilisés chez HMT.
//
// Sorti de components/KinventCard.tsx le 07.12 : la lecture automatique des exports
// (lib/kinvent-ocr.ts) a besoin de cette liste, et un fichier de données importé par un
// composant qui l'importe en retour ferait une boucle.
//
// `kinvent` est le libellé EXACT tel que Kinvent l'écrit dans ses exports, quand il
// diffère du nôtre. C'est lui que la reconnaissance cherche dans la page.
//
// L'ORDRE DE CETTE LISTE COMPTE. La reconnaissance d'un titre prend la PREMIÈRE entrée
// dont le libellé est contenu dans la ligne : « Sauts multiples sur une jambe » contient
// « Sauts multiples », donc le test à une jambe doit être déclaré avant l'autre, sinon
// un tableau bilatéral complet se fait lire comme une carte à valeur unique.

export type Mesure = {
  metric: string;
  unit: string;
  lowerIsBetter?: boolean;
};

export type DefinitionTest = {
  key: string;
  label: string; // ce qu'Eric lit dans l'app
  kinvent?: string; // ce que Kinvent imprime, si ce n'est pas la même chose
  metric: string;
  unit: string;
  bilateral: boolean;
  lowerIsBetter?: boolean;
  /**
   * Les tests qui livrent plusieurs chiffres d'un coup.
   *
   * Une carte Skipping ou Sauts multiples n'affiche pas UNE mesure mais cinq ou six, et
   * la table `kinvent_tests` stocke une ligne par mesure. Sans cette liste, la lecture
   * automatique n'en retenait qu'une et jetait le reste. `metric` / `unit` au-dessus
   * restent la mesure proposée par défaut dans la saisie manuelle : c'est la première
   * d'ici, répétée, pour que le formulaire n'ait pas à connaître ce champ.
   */
  metrics?: Mesure[];
};

export const KINVENT_TESTS: DefinitionTest[] = [
  { key: 'grip', label: 'Force de préhension', kinvent: 'Force de Préhension', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'squat', label: 'Analyse de squats', kinvent: 'Analyse de Squats', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'cmj', label: 'CMJ (saut)', kinvent: 'CMJ', metric: 'Hauteur', unit: 'cm', bilateral: false },

  // Avant « Sauts multiples » : son titre contient celui de l'autre.
  {
    key: 'sauts_une_jambe',
    label: 'Sauts multiples sur une jambe',
    kinvent: 'Sauts multiples sur une jambe',
    metric: 'RSI',
    unit: '',
    bilateral: true,
    metrics: [
      { metric: 'RSI', unit: '' },
      { metric: 'Hauteur maximale', unit: 'cm' },
      { metric: 'Taille moyenne', unit: 'cm' },
      { metric: 'Force maximale', unit: 'kg' },
      { metric: 'Force moyenne', unit: 'kg' },
      { metric: 'Puissance moyenne', unit: 'W/kg' },
      { metric: 'Temps de contact moyen', unit: 'ms', lowerIsBetter: true },
      { metric: 'Temps de contact le plus court', unit: 'ms', lowerIsBetter: true },
      { metric: 'Cadence', unit: '/min' },
      { metric: 'Nombre de sauts', unit: '' },
      { metric: 'Indice de fatigue', unit: '', lowerIsBetter: true },
      { metric: 'Pic RSI', unit: '' },
      { metric: 'MRSI', unit: '' },
      { metric: 'Pic mRSI', unit: '' },
    ],
  },
  {
    key: 'sauts_multiples',
    label: 'Sauts multiples',
    kinvent: 'Sauts multiples',
    metric: 'Hauteur moyenne',
    unit: 'cm',
    bilateral: false,
    metrics: [
      { metric: 'Hauteur moyenne', unit: 'cm' },
      { metric: 'Puissance moyenne', unit: 'W/kg' },
      { metric: 'Cadence', unit: '/min' },
      { metric: 'Indice de fatigue', unit: '', lowerIsBetter: true },
      { metric: 'Nombre de sauts', unit: '' },
    ],
  },

  // Le Skipping n'est PAS bilatéral et ne donne aucun temps de contact : sa carte
  // affiche Nombre de Skips, Durée, Cadence, Temps en l'air, Puissance et Indice de
  // fatigue. Il a été catalogué jusqu'au 11.12 sur « Temps de contact moyen » en ms,
  // une mesure qui n'y figure pas — le test ne pouvait donc jamais remonter.
  {
    key: 'skipping',
    label: 'Skipping',
    metric: 'Puissance',
    unit: 'W/kg',
    bilateral: false,
    metrics: [
      { metric: 'Puissance', unit: 'W/kg' },
      { metric: 'Cadence', unit: '/min' },
      { metric: "Temps en l'air", unit: 's' },
      { metric: 'Indice de fatigue', unit: '', lowerIsBetter: true },
      { metric: 'Nombre de skips', unit: '' },
    ],
  },

  { key: 'balance_bi', label: 'Équilibre bipodal', kinvent: 'Équilibre Bipodal', metric: 'Répartition du poids', unit: '%', bilateral: true },
  { key: 'balance_uni', label: 'Équilibre unipodal', kinvent: 'Équilibre Unipodal', metric: "Surface d'ellipse", unit: 'mm²', bilateral: true, lowerIsBetter: true },
  { key: 'genou', label: 'Extension du genou', kinvent: 'Extension du Genou', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'flexion_genou', label: 'Flexion du genou', kinvent: 'Flexion du Genou', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'bridge_hamstrings', label: 'Bridge Hamstrings', kinvent: 'Bridge Hamstrings Test', metric: 'Répartition du poids', unit: '%', bilateral: true },
  { key: 'hanche', label: 'Hanche', kinvent: 'Hanche', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'cheville', label: 'Cheville', kinvent: 'Cheville', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'epaule', label: 'Épaule', kinvent: 'Épaule', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'dyna', label: 'Dynamométrie', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'poids', label: 'Poids de corps', kinvent: 'Calcul du poids de corps', metric: 'Poids de corps', unit: 'kg', bilateral: false },
  { key: 'other', label: 'Autre test', metric: '', unit: '', bilateral: true },
];
