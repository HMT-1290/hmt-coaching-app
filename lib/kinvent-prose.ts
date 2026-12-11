// Lecture des mesures écrites en toutes lettres dans un export Kinvent.
//
// Pourquoi ce fichier existe. Vérifié le 07.12 sur deux exports réels : la page des
// squats n'affiche AUCUNE force. On y voit « Nombre de squats 9 » et un camembert de
// répartition, rien d'autre. Les 71.2 kg à gauche et 80.3 kg à droite n'existent que
// dans le paragraphe « Clinical Overview » en bas de page. Lire les encadrés ne suffit
// donc pas : la moitié des mesures d'un export vit dans la prose.
//
// Deuxième raison, aussi importante : la prose est écrite en gros caractères noirs sur
// blanc, en phrases complètes, avec ses unités. La reconnaissance s'y trompe beaucoup
// moins que sur les chiffres posés en travers d'un camembert, où « 54.4 » ressort
// « B4.4w ». Quand les deux sources donnent la même mesure, c'est la prose qui gagne.
//
// Ce qu'on ne lit PAS, délibérément :
//   - les sections « Interprétation » et « Implications pratiques ». Elles contiennent
//     des chiffres (« supérieure de 9.1 kg », « 46.4 kg/s contre 17.0 kg/s ») qui sont
//     des commentaires, pas des mesures. Seul le paragraphe de synthèse est lu.
//   - les tournures en « respectivement » quand rien n'indique de quel côté il s'agit.
//     « les amplitudes longitudinale et latérale sont respectivement de 26.8 mm et
//     20.4 mm » désigne deux mesures différentes, pas deux côtés. Se tromper là-dessus
//     inverserait une donnée de santé en silence : on préfère ne rien lire.

import { pliage, lireNombre, type ValeurLue } from './kinvent-parse-base';

export type MesureProse = {
  nom: string;
  unit: string | null;
  gauche: ValeurLue;
  droite: ValeurLue;
  seule: ValeurLue;
  bilateral: boolean;
  asym: number | null;
  /** Vrai quand le nom vient de la phrase et non du catalogue : à relire de plus près. */
  nomDeduit: boolean;
};

/**
 * Les mesures que Kinvent nomme, et l'unité qui va avec.
 *
 * L'unité vient d'ici plutôt que du texte parce qu'elle y est écrite de dix façons :
 * « mm² » ressort « mm? », « mm” », « ma ». Les clés sont comparées sans accents ni
 * casse, et les plus longues passent en premier pour que « répartition du poids sur le
 * talon » l'emporte sur « répartition du poids ».
 */
const MESURES: { cle: string; nom: string; unit: string }[] = [
  { cle: 'temps necessaire pour atteindre la force maximale', nom: 'Temps pour la force max', unit: 'ms' },
  { cle: 'taux de developpement de la force', nom: 'RFD max', unit: 'kg/s' },
  { cle: 'position moyenne du centre de pression', nom: 'Position moyenne du CdP', unit: 'mm' },
  { cle: 'repartition du poids sur le talon', nom: 'Répartition du poids (talon)', unit: '%' },
  { cle: 'surface du centre de pression', nom: 'Surface du centre de pression', unit: 'mm²' },
  { cle: 'repartition individuelle', nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: "surface totale de l'ellipse", nom: "Surface d'ellipse (totale)", unit: 'mm²' },
  { cle: 'repartition excentrique', nom: 'Répartition excentrique', unit: '%' },
  { cle: 'repartition concentrique', nom: 'Répartition concentrique', unit: '%' },
  { cle: 'amplitude longitudinale', nom: 'Amplitude longitudinale', unit: 'mm' },
  { cle: 'amplitude laterale', nom: 'Amplitude latérale', unit: 'mm' },
  { cle: 'force maximale totale', nom: 'Force max totale', unit: 'kg' },
  { cle: 'temps de contact moyen', nom: 'Temps de contact moyen', unit: 'ms' },
  { cle: 'temps de vol moyen', nom: 'Temps de vol moyen', unit: 'ms' },
  { cle: "surface de l'ellipse", nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: 'ellipse de confiance', nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: 'repartition du poids total', nom: 'Répartition du poids', unit: '%' },
  // Le Bridge Hamstrings écrit « la répartition GLOBALE du poids » : l'adjectif coupe
  // la clé en deux et la mesure sortait sous un nom déduit de la phrase entière.
  { cle: 'repartition globale du poids', nom: 'Répartition du poids', unit: '%' },
  { cle: 'distribution du poids', nom: 'Répartition du poids', unit: '%' },
  { cle: 'repartition du poids', nom: 'Répartition du poids', unit: '%' },
  { cle: 'deplacement total', nom: 'Déplacement total', unit: 'mm' },
  { cle: 'vitesse moyenne', nom: 'Vitesse moyenne', unit: 'mm/s' },
  { cle: 'indice de fatigue', nom: 'Indice de fatigue', unit: '' },
  { cle: 'force maximale', nom: 'Force max', unit: 'kg' },
  { cle: 'force minimale', nom: 'Force minimale', unit: 'kg' },
  { cle: 'force moyenne', nom: 'Force moyenne', unit: 'kg' },
  { cle: 'nombre de squats', nom: 'Répétitions', unit: '' },
  { cle: 'nombre de skips', nom: 'Répétitions', unit: '' },
  { cle: 'poids du corps', nom: 'Poids de corps', unit: 'kg' },
  { cle: 'poids de corps', nom: 'Poids de corps', unit: 'kg' },
  { cle: 'temps en l', nom: "Temps en l'air", unit: 's' },
  { cle: 'temps de vol', nom: 'Temps de vol', unit: 's' },
  { cle: 'temps de contact', nom: 'Temps de contact', unit: 's' },
  { cle: 'repetitions', nom: 'Répétitions', unit: '' },
  { cle: 'impulsions', nom: 'Impulsion 200 ms', unit: 'kg·s' },
  { cle: 'impulsion', nom: 'Impulsion 200 ms', unit: 'kg·s' },
  { cle: 'puissance', nom: 'Puissance', unit: 'W/kg' },
  { cle: 'force max', nom: 'Force max', unit: 'kg' },
  { cle: 'cadence', nom: 'Cadence', unit: '/min' },
  { cle: 'hauteur', nom: 'Hauteur', unit: 'cm' },
].sort((a, b) => b.cle.length - a.cle.length);

/** Les titres de section. Seul le paragraphe de synthèse qui suit l'un d'eux est lu. */
const DEBUT_SYNTHESE = /^\s*(clinical overview|apercu clinique|aperçu clinique|vue d'ensemble clinique|resume global|résumé global)\s*$/i;
const FIN_SYNTHESE = /^\s*(interpretation|interprétation|practical implications|implications pratiques|conseil|titre|title)\s*$/i;

/**
 * Isole le paragraphe de synthèse d'un bloc de page.
 * Rend une chaîne vide quand la page n'en a pas : beaucoup de pages n'en ont pas.
 */
export function synthese(lignes: string[]): string {
  const debut = lignes.findIndex((l) => DEBUT_SYNTHESE.test(l));
  if (debut < 0) return '';
  const reste = lignes.slice(debut + 1);
  const fin = reste.findIndex((l) => FIN_SYNTHESE.test(l));
  return (fin < 0 ? reste : reste.slice(0, fin)).join(' ').replace(/\s+/g, ' ').trim();
}

/** Un nombre, tel qu'il peut apparaître dans la prose : « 35.5 », « 47,33 », « -70.7 ». */
const NOMBRE = String.raw`-?\d+(?:[.,]\d+)?`;

/**
 * Découpe la synthèse en fragments, chacun portant au plus une mesure.
 * Les séparateurs viennent de l'observation : Kinvent enchaîne les mesures avec
 * « , avec », « , tandis que », « , et une », « , soit », « , correspondant à ».
 */
function fragments(texte: string): string[][] {
  return texte
    .split(/(?<=[.;])\s+/)
    .map((phrase) =>
      phrase
        .split(/[,\s]\s*(?=avec une |avec des |tandis que |et une |et de |soit une |correspondant |dont |ainsi que )/i)
        .map((f) => f.trim())
        .filter(Boolean),
    )
    .filter((p) => p.length > 0);
}

/** La mesure nommée dans ce fragment, si le catalogue la connaît. */
function mesureDe(fragment: string): { nom: string; unit: string } | null {
  const f = pliage(fragment);
  let trouve: { nom: string; unit: string; pos: number } | null = null;
  for (const m of MESURES) {
    const pos = f.indexOf(m.cle);
    if (pos < 0) continue;
    // À égalité de position on garde la clé la plus longue, qui vient en premier.
    if (!trouve || pos < trouve.pos) trouve = { nom: m.nom, unit: m.unit, pos };
  }
  return trouve ? { nom: trouve.nom, unit: trouve.unit } : null;
}

/**
 * Nom de repli, tiré de la phrase elle-même, quand le catalogue ne connaît pas la mesure.
 * Sans ça, un test que Kinvent ajouterait demain disparaîtrait sans que personne le voie.
 * Le nom déduit est signalé comme tel dans l'écran de relecture.
 */
function nomDeduit(fragment: string): string | null {
  const avant = fragment.split(new RegExp(NOMBRE))[0] ?? '';
  let t = avant
    .replace(/^[^A-Za-zÀ-ÿ]+/, '')
    .replace(/\b(est|sont|atteint|montrent des valeurs|indiquent une|indiquent|porte sur un|porte sur une|porte sur|enregistrees?|enregistrés?|enregistrée?s?|s'etablit a|s'établit à|de|du|des|a|à|une|un|la|le|les|l'|et|avec|soit|dont)\b\s*$/i, '')
    .trim();
  // On recoupe les mots de liaison tant qu'il en reste à la fin.
  for (let i = 0; i < 4; i++) {
    t = t.replace(/\s*\b(est|sont|de|du|des|a|à|une|un|la|le|les|et|avec|soit|respectivement|respective)\b\s*$/i, '').trim();
  }
  t = t.replace(/^(la|le|les|l'|une|un|des|du|de|et|avec|soit|dont|cette|ce|ces)\s+/i, '').trim();
  // Un nom qui commence par une conjonction n'est pas un nom de mesure, c'est un bout
  // de phrase : « Tandis que sur la phase concentrique, elle » a bien failli devenir
  // un libellé de donnée de santé.
  if (/^(tandis|alors|bien|or|alors que|alors qu'|puis|alors,)\b/i.test(t)) return null;
  if (/\b(que|qui|dont|lorsque|puisque)\b/i.test(t)) return null;
  if (t.length < 4 || t.length > 48) return null;
  // Un nom de mesure tient en quelques mots. Au-delà, ce n'est plus un nom mais un
  // morceau de phrase avec son verbe : « Répartition globale du poids se maintient
  // autour » tenait dans les 48 caractères et serait parti en base tel quel, où il
  // aurait fait un libellé que rien ne peut comparer à la mesure du mois suivant.
  if (t.split(/\s+/).length > 6) return null;
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** L'unité écrite juste après une valeur, pour une mesure que le catalogue ignore. */
function uniteApres(fragment: string, valeur: number | null): string | null {
  if (valeur == null) return null;
  const f = fragment.replace(/,/g, '.');
  const m = f.match(new RegExp(String.raw`${String(valeur).replace('.', '\\.')}\s*(kg/s|mm/s|mm²|mm2|mm\?|kgs|kg|mm|ms|%|s)\b`, 'i'));
  if (!m) return null;
  const u = m[1].toLowerCase();
  return u === 'mm2' || u === 'mm?' ? 'mm²' : u === 'kgs' ? 'kg·s' : u;
}

/** L'asymétrie imprimée dans ce fragment, s'il en annonce une. */
function asymDe(fragment: string): number | null {
  const m = fragment.match(new RegExp(String.raw`asym[eé]trie\D{0,8}(${NOMBRE})`, 'i'));
  return m ? lireNombre(m[1]).valeur : null;
}

/**
 * Le nombre qui précède le mot « gauche » (ou « droite ») dans ce fragment.
 *
 * L'ordre est toujours celui-là dans les exports : « 35.5 kg à gauche », « 48.7% sur le
 * côté gauche », « 888.2 mm pour le côté droit ». Jamais l'inverse. On remonte donc en
 * arrière depuis le mot, sur une fenêtre courte, pour ne pas attraper le nombre d'une
 * mesure voisine.
 */
function valeurDuCote(fragment: string, cote: 'gauche' | 'droite'): ValeurLue {
  const mot = cote === 'gauche' ? 'gauche' : 'droit';
  const re = new RegExp(String.raw`(${NOMBRE})\s*[^\s.,;]{0,6}\s*(?:a|à|sur|pour|du|de)?\s*(?:le\s+)?(?:cot[eé]\s+)?${mot}e?\b`, 'i');
  const m = pliage(fragment).match(re);
  return m ? lireNombre(m[1]) : { valeur: null, doute: null };
}

/** Le premier nombre du fragment qui suit la mesure nommée, pour une valeur unique. */
function valeurUnique(fragment: string, cle: string): ValeurLue {
  const f = pliage(fragment);
  const pos = f.indexOf(cle);
  if (pos < 0) return { valeur: null, doute: null };
  const apres = f.slice(pos + cle.length, pos + cle.length + 40).match(new RegExp(`(${NOMBRE})`));
  if (apres) return lireNombre(apres[1]);
  // « 9 répétitions » : le nombre précède parfois le nom.
  const avant = f.slice(Math.max(0, pos - 14), pos).match(new RegExp(`(${NOMBRE})\\D{0,6}$`));
  return avant ? lireNombre(avant[1]) : { valeur: null, doute: null };
}

/**
 * Lit toutes les mesures du paragraphe de synthèse d'une page.
 * Ne rend que ce qu'elle a compris : une mesure sans nom ou sans valeur est abandonnée,
 * pas devinée.
 */
export function lireSynthese(texte: string): MesureProse[] {
  if (!texte) return [];
  const sortie: MesureProse[] = [];

  for (const phrase of fragments(texte)) {
    let mesurePrecedente: { nom: string; unit: string } | null = null;

    for (const frag of phrase) {
      const aGauche = /\bgauche\b/i.test(pliage(frag));
      const aDroite = /\bdroite?\b/i.test(pliage(frag));
      const asym = asymDe(frag);

      // Un fragment qui ne fait qu'annoncer l'asymétrie complète la mesure précédente.
      if (asym != null && !aGauche && !aDroite) {
        const derniere = sortie[sortie.length - 1];
        if (derniere && derniere.asym == null) derniere.asym = asym;
        continue;
      }
      // « respectivement » sans côté nommé : on ne sait pas de quoi on parle. On passe.
      if (/respectiv/i.test(frag) && !(aGauche && aDroite)) continue;

      const connue = mesureDe(frag);
      // « avec une répartition de 71.2 kg à gauche et 80.3 kg à droite » ne se nomme pas
      // tout seul : c'est la ventilation de la mesure annoncée juste avant, dans la même
      // phrase. Sans cet héritage, la force max des squats serait perdue.
      // « avec une répartition de 71.2 kg à gauche et 80.3 kg à droite » ventile la
      // mesure annoncée juste avant. Si celle-ci était un total, la ventilation n'en
      // est plus un : « Force max totale » hérité devient « Force max ».
      const herite = mesurePrecedente
        ? { ...mesurePrecedente, nom: mesurePrecedente.nom.replace(/\s*\(totale\)$|\s+totale$/i, '') }
        : null;
      const mes = connue ?? (aGauche && aDroite ? herite : null);
      if (connue) mesurePrecedente = connue;

      if (aGauche && aDroite) {
        const g = valeurDuCote(frag, 'gauche');
        const d = valeurDuCote(frag, 'droite');
        if (g.valeur == null && d.valeur == null) continue;
        const nom = mes?.nom ?? nomDeduit(frag);
        if (!nom) continue;
        sortie.push({
          nom,
          // Pour une mesure que le catalogue ignore, l'unité est lue dans la phrase.
          // C'est le seul endroit où on s'y risque, et seulement là : dans un paragraphe
          // rédigé en gros caractères, « kg/s » se lit, contrairement aux étiquettes
          // posées en travers d'un camembert.
          unit: mes?.unit ?? uniteApres(frag, g.valeur ?? d.valeur),
          gauche: g,
          droite: d,
          seule: { valeur: null, doute: null },
          bilateral: true,
          asym,
          nomDeduit: !mes,
        });
        continue;
      }

      // Valeur unique. On n'en prend que si le catalogue nomme la mesure : sans nom sûr,
      // un nombre isolé dans une phrase est aussi souvent un détail qu'une mesure.
      if (!connue) continue;
      const cle = MESURES.find((m) => m.nom === connue.nom && pliage(frag).includes(m.cle))?.cle;
      const v = cle ? valeurUnique(frag, cle) : { valeur: null, doute: null };
      if (v.valeur == null) continue;
      sortie.push({
        nom: connue.nom,
        unit: connue.unit,
        gauche: { valeur: null, doute: null },
        droite: { valeur: null, doute: null },
        seule: v,
        bilateral: false,
        asym: null,
        nomDeduit: false,
      });
    }
  }
  return sortie;
}
