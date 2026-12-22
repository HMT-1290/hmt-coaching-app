// Rapprocher un mouvement HMT d'une image libre du catalogue.
//
// Le problème en une phrase : la bibliothèque est en français, le catalogue en
// anglais, et personne n'a écrit les mêmes mots. « Gainage ventral » s'appelle
// « Plank », « Back squat » s'appelle « Barbell Squat », et « Mountain climber »
// s'appelle « Mountain Climbers » au pluriel.
//
// Le parti pris : on ne décide JAMAIS à la place d'Eric. Cette fonction propose
// trois candidats classés, l'écran les montre, il clique ou il passe. Un
// appariement automatique aurait collé une photo de squat sur une respiration 90/90
// sans que personne s'en aperçoive avant qu'un client l'ait sous les yeux.

import { CATALOGUE, urlCatalogue, type EntreeCatalogue } from './exercisecatalogue';

/** Mots qui ne distinguent rien et feraient grimper le score de n'importe quoi. */
const VIDES = new Set(['the', 'a', 'an', 'with', 'to', 'on', 'in', 'of', 'and', 'or', 'your', 'one', 'both']);

function jetons(texte: string): Set<string> {
  const plat = texte
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ');
  const out = new Set<string>();
  for (const mot of plat.split(' ')) {
    if (!mot || VIDES.has(mot)) continue;
    // Le pluriel anglais le plus courant, sans prétendre faire de la morphologie :
    // « climbers » et « climber » doivent se rencontrer, « press » ne doit pas perdre
    // son s.
    out.add(mot.length > 3 && mot.endsWith('s') && !mot.endsWith('ss') ? mot.slice(0, -1) : mot);
  }
  return out;
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let communs = 0;
  for (const x of a) if (b.has(x)) communs++;
  return communs / (a.size + b.size - communs);
}

// Les jetons du catalogue se calculent une fois, pas à chaque frappe : 873 entrées
// renormalisées à chaque ouverture de fiche se sentiraient sur un téléphone.
let indexe: { entree: EntreeCatalogue; jetons: Set<string> }[] | null = null;
function index() {
  if (!indexe) indexe = CATALOGUE.map((e) => ({ entree: e, jetons: jetons(e[0]) }));
  return indexe;
}

export type Proposition = { nom: string; dossier: string; images: number; url: string; score: number };

/**
 * Les `combien` meilleurs candidats pour un mouvement, du plus proche au moins
 * proche. Le nom anglais porte l'essentiel du rapprochement ; le nom français sert de
 * secours pour les mouvements qu'Eric a ajoutés à la main sans traduction, où il
 * arrive qu'un terme passe quand même (« burpee », « squat », « plank »).
 *
 * Seuil bas, à 0,2 : on préfère montrer trois candidats médiocres, qu'Eric écarte d'un
 * coup d'œil, que de n'en montrer aucun et lui faire croire que la base n'a rien.
 */
export function proposerImages(nomEn: string | null, nomFr: string, combien = 3): Proposition[] {
  const je = jetons(nomEn || nomFr);
  const secours = nomEn ? jetons(nomFr) : null;
  if (je.size === 0) return [];

  const notes = index().map(({ entree, jetons: jd }) => {
    const direct = jaccard(je, jd);
    // Le français ne compte qu'à moitié : quand il marque, c'est par hasard lexical.
    const appoint = secours ? jaccard(secours, jd) * 0.5 : 0;
    return { entree, score: Math.max(direct, appoint) };
  });

  return notes
    .filter((n) => n.score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, combien)
    .map(({ entree, score }) => ({
      nom: entree[0],
      dossier: entree[1],
      images: entree[2],
      url: urlCatalogue(entree[1], 0),
      score,
    }));
}
