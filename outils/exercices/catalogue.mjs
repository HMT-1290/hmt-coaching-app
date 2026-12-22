// Fabrique `lib/exercisecatalogue.ts` depuis la base libre Free Exercise DB.
//
//   node outils/exercices/catalogue.mjs <chemin-vers-exercises.json>
//
// La source : https://github.com/yuhonas/free-exercise-db, licence Unlicense,
// c'est-à-dire DOMAINE PUBLIC. Usage commercial permis, aucune attribution exigée,
// aucune condition. C'est la seule raison pour laquelle cette base est ici et pas
// une autre : il n'y a rien à respecter, donc rien à oublier de respecter.
//
// Le fichier produit ne s'édite jamais à la main. On modifie ce générateur et on
// régénère, comme pour les seeds SQL.
//
// Ce qu'on garde, et pourquoi si peu : le nom lisible, le nom du DOSSIER d'images, et
// le nombre d'images. Les chemins sont `<dossier>/0.jpg`, `<dossier>/1.jpg` — les
// écrire en entier pour 873 exercices doublerait le poids du fichier sans rien
// apprendre. Tout le reste de la base (muscles, consignes, matériel) ne sert pas ici :
// la bibliothèque HMT a déjà les siens, en français, et ce sont ceux d'Eric.

import { readFileSync, writeFileSync } from 'node:fs';

const source = process.argv[2];
if (!source) {
  console.error('usage : node outils/exercices/catalogue.mjs <chemin-vers-exercises.json>');
  process.exit(1);
}

const brut = JSON.parse(readFileSync(source, 'utf8'));
const lignes = [];
for (const e of brut) {
  const imgs = e.images ?? [];
  if (!e.name || imgs.length === 0) continue;
  // Toutes les images d'un exercice vivent dans le même dossier. Si ce n'était pas le
  // cas, on casse plutôt que de produire un catalogue qui pointe à côté.
  const dossiers = new Set(imgs.map((p) => p.split('/')[0]));
  if (dossiers.size !== 1) {
    console.error(`plusieurs dossiers pour « ${e.name} » : ${[...dossiers].join(', ')}`);
    process.exit(1);
  }
  lignes.push([e.name, [...dossiers][0], imgs.length]);
}
lignes.sort((a, b) => a[0].localeCompare(b[0]));

const echappe = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
const corps = lignes.map(([nom, dossier, n]) => `  ['${echappe(nom)}', '${echappe(dossier)}', ${n}],`).join('\n');

const sortie = `// Catalogue d'images libres de droit pour la bibliothèque de mouvements.
//
// GÉNÉRÉ par outils/exercices/catalogue.mjs. Ne pas éditer à la main : on modifie le
// générateur et on régénère.
//
// Source : Free Exercise DB (https://github.com/yuhonas/free-exercise-db), licence
// Unlicense, DOMAINE PUBLIC. Usage commercial permis, aucune attribution exigée.
// ${lignes.length} exercices, tous avec au moins une image.
//
// Couverture mesurée le 21.12 sur les 93 mouvements HMT : 43 correspondances strictes,
// une soixantaine en comptant celles qu'un œil valide. Ce qui manque est régulier et
// c'est le métier d'Eric : mobilité, rééducation, conditionnement. Ces mouvements-là
// resteront sans image jusqu'à ce qu'il les photographie, et c'est très bien ainsi.

/** Nom affiché, dossier d'images, nombre d'images. */
export type EntreeCatalogue = readonly [nom: string, dossier: string, images: number];

const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises';

export const CATALOGUE: readonly EntreeCatalogue[] = [
${corps}
] as const;

/** URL publique d'une image du catalogue. \`index\` va de 0 à \`images - 1\`. */
export function urlCatalogue(dossier: string, index = 0): string {
  return \`\${BASE}/\${encodeURIComponent(dossier)}/\${index}.jpg\`;
}

export const CREDIT_CATALOGUE = 'Free Exercise DB (domaine public)';
`;

writeFileSync(new URL('../../lib/exercisecatalogue.ts', import.meta.url), sortie);
console.log(`lib/exercisecatalogue.ts : ${lignes.length} exercices, ${(sortie.length / 1024).toFixed(0)} ko`);
