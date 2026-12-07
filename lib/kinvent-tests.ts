// Catalogue des tests Kinvent utilisés chez HMT.
//
// Sorti de components/KinventCard.tsx le 07.12 : la lecture automatique des exports
// (lib/kinvent-ocr.ts) a besoin de cette liste, et un fichier de données importé par un
// composant qui l'importe en retour ferait une boucle.
//
// `kinvent` est le libellé EXACT tel que Kinvent l'écrit dans ses exports, quand il
// diffère du nôtre. C'est lui que la reconnaissance cherche dans la page.

export type DefinitionTest = {
  key: string;
  label: string; // ce qu'Eric lit dans l'app
  kinvent?: string; // ce que Kinvent imprime, si ce n'est pas la même chose
  metric: string;
  unit: string;
  bilateral: boolean;
  lowerIsBetter?: boolean;
};

export const KINVENT_TESTS: DefinitionTest[] = [
  { key: 'grip', label: 'Force de préhension', kinvent: 'Force de Préhension', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'squat', label: 'Analyse de squats', kinvent: 'Analyse de Squats', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'cmj', label: 'CMJ (saut)', kinvent: 'CMJ', metric: 'Hauteur', unit: 'cm', bilateral: false },
  { key: 'skipping', label: 'Skipping', metric: 'Temps de contact moyen', unit: 'ms', bilateral: true, lowerIsBetter: true },
  { key: 'balance_bi', label: 'Équilibre bipodal', kinvent: 'Équilibre Bipodal', metric: 'Répartition du poids', unit: '%', bilateral: true },
  { key: 'balance_uni', label: 'Équilibre unipodal', kinvent: 'Équilibre Unipodal', metric: "Surface d'ellipse", unit: 'mm²', bilateral: true, lowerIsBetter: true },
  { key: 'genou', label: 'Extension du genou', kinvent: 'Extension du Genou', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'flexion_genou', label: 'Flexion du genou', kinvent: 'Flexion du Genou', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'hanche', label: 'Hanche', kinvent: 'Hanche', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'cheville', label: 'Cheville', kinvent: 'Cheville', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'epaule', label: 'Épaule', kinvent: 'Épaule', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'dyna', label: 'Dynamométrie', metric: 'Force max', unit: 'kg', bilateral: true },
  { key: 'poids', label: 'Poids de corps', kinvent: 'Calcul du poids de corps', metric: 'Poids de corps', unit: 'kg', bilateral: false },
  { key: 'other', label: 'Autre test', metric: '', unit: '', bilateral: true },
];
