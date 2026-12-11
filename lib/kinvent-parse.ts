// Analyse du texte reconnu sur un export Kinvent.
//
// Fichier séparé de kinvent-ocr.ts exprès : il ne touche ni au navigateur ni au réseau,
// c'est une fonction texte → tests. Elle se vérifie donc sur de vrais textes reconnus,
// hors de l'app (voir supabase/../outils, et les textes de contrôle du 07.12).
//
// Tout ce qui suit vient de l'observation d'un export réel de 11 pages, pas d'une
// supposition sur le format :
//
//   1. « Gauche » et « Droite » sont les en-têtes d'une ligne, les deux valeurs sont sur
//      la ligne suivante. Chercher un nombre juste après le mot ne trouve rien.
//   2. Les unités sont perdues : « 28.2 kg » est lu « 28.2 w », et le « kg » suivant
//      devient « % ». On ne lit donc JAMAIS l'unité, on prend celle du catalogue.
//   3. Des chiffres sont lus comme des lettres : « 84.4 » devient « B4.4 ». On ne répare
//      pas en devinant, on marque la valeur comme douteuse et le coach tranche.
//   4. Un même encadré peut contenir plusieurs paires Gauche/Droite (répartition,
//      uniformité du transfert). Seule la première, celle de la mesure, compte.
//   5. Le commentaire rédigé qui suit répète les chiffres en toutes lettres
//      (« 28.1 kg à gauche »). Il faut couper le bloc avant, sinon tout se mélange.

import { KINVENT_TESTS, type Mesure } from './kinvent-tests';
import { pliage, lireNombre, type ValeurLue } from './kinvent-parse-base';
import { lireSynthese, synthese } from './kinvent-prose';

export type { ValeurLue } from './kinvent-parse-base';
export { pliage, lireNombre } from './kinvent-parse-base';

export type TestLu = {
  key: string;
  test_type: string;
  metric: string | null;
  unit: string | null;
  gauche: ValeurLue;
  droite: ValeurLue;
  seule: ValeurLue;
  bilateral: boolean;
  tested_on: string | null; // AAAA-MM-JJ
  asym_lue: number | null; // l'asymétrie telle qu'imprimée, pour recoupement
  page: number;
  /** D'où vient la mesure : l'encadré de la page, ou le paragraphe de synthèse. */
  source?: 'ecran' | 'texte';
  /** Vrai quand le nom de la mesure est déduit de la phrase et non du catalogue. */
  nomDeduit?: boolean;
  /** Résultat du recoupement avec l'asymétrie imprimée. Voir recouper(). */
  controle?: 'confirme' | 'ecart' | 'reconstruit' | 'virgule' | 'incomplet' | 'sans repere';
};

const vide: ValeurLue = { valeur: null, doute: null };

/**
 * Bornes du vraisemblable, par unité. Larges exprès : elles ne servent pas à juger un
 * résultat, seulement à écarter l'absurde quand il faut choisir entre deux lectures.
 * Une préhension de 282 kg n'existe pas ; 28.2 kg, si.
 */
const PLAGES: Record<string, [number, number]> = {
  kg: [1, 250],
  cm: [1, 120],
  ms: [5, 5000],
  '%': [0, 100],
  'mm²': [1, 30000],
  'W/kg': [0.5, 400],
  '/min': [10, 400],
  s: [0.05, 600],
  // Pas de borne pour les unités vides : RSI, mRSI et l'indice de fatigue sont des
  // rapports sans échelle fixe, et une borne inventée écarterait des lectures justes.
};

const plausible = (v: number, unit: string | null) => {
  const p = unit ? PLAGES[unit] : undefined;
  return !p || (v >= p[0] && v <= p[1]);
};

/** « 26/10/2026 » → « 2026-10-26 ». Null si la date n'a pas de sens. */
function dateIso(j: string, m: string, a: string): string | null {
  const J = Number(j), M = Number(m), A = Number(a);
  if (!(J >= 1 && J <= 31 && M >= 1 && M <= 12 && A >= 2000 && A <= 2100)) return null;
  return `${A}-${String(M).padStart(2, '0')}-${String(J).padStart(2, '0')}`;
}

/** Reconnaît un titre de test, en tolérant les déchets que la reconnaissance met devant. */
function titreDeLigne(ligne: string): { key: string; label: string } | null {
  const l = pliage(ligne);
  if (l.length > 90) return null; // une phrase du commentaire, pas un titre
  for (const t of KINVENT_TESTS) {
    if (t.key === 'other') continue;
    const cible = pliage(t.kinvent ?? t.label);
    if (cible && l.includes(cible)) return { key: t.key, label: t.label };
  }
  return null;
}

// Lignes qui contiennent des chiffres mais ne sont jamais la mesure.
const LIGNES_A_IGNORER = /asym|moyenne de la population|uniformite|uniformité|max gauche|max droite|ecart type|écart type|cadence|100% de la|nombre de squats/i;

/**
 * Mesures reconnues, et l'unité qui va avec.
 *
 * L'unité vient d'ici et jamais du texte reconnu : « 28.2 kg » est lu « 28.2 w », et
 * « mm² » devient « mm? » ou « ma ». Elle ne vient pas non plus du catalogue de tests,
 * parce qu'un même test change d'unité selon la mesure : l'équilibre bipodal se lit en
 * mm² quand c'est une surface d'ellipse et en % quand c'est une répartition de poids.
 */
// Du plus long au plus court à l'intérieur d'une même famille : « hauteur moyenne »
// doit être reconnu avant « hauteur », et « puissance moyenne » avant « puissance »,
// sinon le terme court avale le long et la mesure sort sous le mauvais nom.
const METRIQUES: { cle: string; nom: string; unit: string }[] = [
  { cle: 'force maximale', nom: 'Force max', unit: 'kg' },
  { cle: 'force moyenne', nom: 'Force moyenne', unit: 'kg' },
  { cle: 'force max', nom: 'Force max', unit: 'kg' },
  { cle: 'ellipse de confiance', nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: "surface d'ellipse", nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: 'hauteur moyenne', nom: 'Hauteur moyenne', unit: 'cm' },
  { cle: 'hauteur maximale', nom: 'Hauteur maximale', unit: 'cm' },
  { cle: 'hauteur', nom: 'Hauteur', unit: 'cm' },
  { cle: 'temps de contact le plus court', nom: 'Temps de contact le plus court', unit: 'ms' },
  { cle: 'temps de contact moyen', nom: 'Temps de contact moyen', unit: 'ms' },
  { cle: 'temps de contact', nom: 'Temps de contact', unit: 'ms' },
  { cle: "temps en l'air", nom: "Temps en l'air", unit: 's' },
  { cle: 'puissance moyenne', nom: 'Puissance moyenne', unit: 'W/kg' },
  { cle: 'puissance', nom: 'Puissance', unit: 'W/kg' },
  { cle: 'indice de fatigue', nom: 'Indice de fatigue', unit: '' },
  { cle: 'cadence', nom: 'Cadence', unit: '/min' },
  { cle: 'nombre de skips', nom: 'Nombre de skips', unit: '' },
  { cle: 'nombre de sauts', nom: 'Nombre de sauts', unit: '' },
  { cle: 'repartition du poids', nom: 'Répartition du poids', unit: '%' },
  { cle: 'distribution du poids', nom: 'Répartition du poids', unit: '%' },
  { cle: 'poids de corps', nom: 'Poids de corps', unit: 'kg' },
];

/**
 * La mesure est celle nommée juste AVANT la paire de valeurs, pas la première de la page.
 * Page 2, l'en-tête « Distribution du Poids » précède un encadré qui donne en réalité une
 * surface d'ellipse : prendre la première trouvée étiquetait la bonne valeur du mauvais nom.
 */
function metriqueAvant(bloc: string[], ligneValeurs: number): { nom: string; unit: string } | null {
  for (let i = Math.min(ligneValeurs, bloc.length - 1); i >= 0; i--) {
    const l = pliage(bloc[i]);
    for (const m of METRIQUES) if (l.includes(m.cle)) return { nom: m.nom, unit: m.unit };
  }
  return null;
}

/** Les deux premiers nombres d'une ligne, dans l'ordre. */
function deuxNombres(ligne: string): [ValeurLue, ValeurLue] {
  const jetons = ligne.split(/\s+/).filter((x) => /\d/.test(x));
  return [lireNombre(jetons[0] ?? ''), lireNombre(jetons[1] ?? '')];
}

/**
 * Trouve la paire gauche/droite d'un bloc.
 * Deux dispositions existent dans les exports : les en-têtes au-dessus des valeurs,
 * ou le mot et sa valeur sur la même ligne.
 */
function pairePaires(lignes: string[]): { gauche: ValeurLue; droite: ValeurLue; ligne: number } {
  for (let i = 0; i < lignes.length; i++) {
    const l = pliage(lignes[i]);
    if (LIGNES_A_IGNORER.test(lignes[i])) continue;
    // Uniquement « Gauche / Droite ». Le « Left / Right » anglais qui apparaît dans la
    // page des squats est l'étiquette du camembert de répartition, pas la mesure : s'y
    // fier faisait lire la ligne « Cadence 1 2 O [min » comme un résultat de force.
    const aGauche = /\bgauche\b/.test(l);
    const aDroite = /\bdroite\b/.test(l);
    if (!aGauche || !aDroite) continue;

    // Disposition 1 : « Gauche 28.2 Droite 32.5 » sur la même ligne.
    const inline = l.match(/gauche\D{0,4}(\S+).*?droite\D{0,4}(\S+)/);
    if (inline && /\d/.test(inline[1]) && /\d/.test(inline[2])) {
      return { gauche: lireNombre(inline[1]), droite: lireNombre(inline[2]), ligne: i };
    }

    // Disposition 2 : en-têtes seuls, valeurs sur une des lignes suivantes.
    for (let j = i + 1; j < Math.min(i + 4, lignes.length); j++) {
      if (LIGNES_A_IGNORER.test(lignes[j])) continue;
      if (!/\d/.test(lignes[j])) continue;
      const [g, d] = deuxNombres(lignes[j]);
      if (g.valeur != null || d.valeur != null || g.doute || d.doute) return { gauche: g, droite: d, ligne: j };
    }
  }
  return { gauche: vide, droite: vide, ligne: -1 };
}

// ---------------------------------------------------------------------------
// Les deux dispositions que les encadrés Gauche/Droite ne couvrent pas
// ---------------------------------------------------------------------------

/** Les mesures d'un test, de la plus longue à la plus courte. */
function mesuresParLongueur(metrics: Mesure[]): { m: Mesure; cle: string }[] {
  return metrics
    .map((m) => ({ m, cle: pliage(m.metric) }))
    .sort((a, b) => b.cle.length - a.cle.length);
}

/** Enlève ce que la reconnaissance met devant un libellé : puces, tirets, points. */
const nettoyerDebut = (l: string) => pliage(l).replace(/^[^a-z0-9]+/, '');

/** Tous les nombres d'une ligne, dans l'ordre, une fois le libellé retiré. */
function nombresApres(ligne: string, cle: string): ValeurLue[] {
  const l = nettoyerDebut(ligne);
  const reste = l.startsWith(cle) ? l.slice(cle.length) : l;
  return reste
    .split(/\s+/)
    .filter((x) => /\d/.test(x))
    .map(lireNombre);
}

/**
 * Tableau « Paramètres | Gauche | Droite | Asymétrie ».
 *
 * C'est la disposition de « Sauts multiples sur une jambe », et la seule du catalogue
 * où un test livre quatorze mesures bilatérales d'un coup. Rien dans le reste du
 * fichier ne sait la lire : il n'y a pas d'en-tête « Gauche » au-dessus des valeurs,
 * le mot est en haut d'une COLONNE, et chaque ligne porte sa propre mesure.
 *
 * On ancre sur le libellé en DÉBUT de ligne, pas n'importe où dedans. « MRSI » et
 * « Pic mRSI » contiennent tous deux « RSI » : chercher au milieu de la ligne ferait
 * sortir trois mesures différentes sous le même nom.
 */
function lireTableau(bloc: string[], metrics: Mesure[]): { m: Mesure; gauche: ValeurLue; droite: ValeurLue; asym: number | null }[] {
  const ordre = mesuresParLongueur(metrics);
  const vues = new Set<string>();
  const sortie: { m: Mesure; gauche: ValeurLue; droite: ValeurLue; asym: number | null }[] = [];

  for (const ligne of bloc) {
    const l = nettoyerDebut(ligne);
    if (!l) continue;
    const hit = ordre.find((o) => o.cle && l.startsWith(o.cle));
    if (!hit || vues.has(hit.m.metric)) continue;

    const nombres = nombresApres(ligne, hit.cle);
    // Trois colonnes de chiffres : gauche, droite, asymétrie. Deux suffisent — une
    // ligne dont l'asymétrie est illisible reste une ligne utilisable.
    if (nombres.length < 2) continue;
    const [g, d, a] = nombres;
    if (g.valeur == null && d.valeur == null && !g.doute && !d.doute) continue;
    if (g.valeur != null && !plausible(g.valeur, hit.m.unit)) continue;
    if (d.valeur != null && !plausible(d.valeur, hit.m.unit)) continue;

    vues.add(hit.m.metric);
    sortie.push({ m: hit.m, gauche: g, droite: d, asym: a?.valeur ?? null });
  }
  return sortie;
}

/**
 * Carte à valeur unique portant plusieurs mesures (Skipping, Sauts multiples).
 *
 * Kinvent y pose le chiffre et son libellé l'un sous l'autre, en deux colonnes. Selon
 * la façon dont la reconnaissance recompose les lignes, le nombre peut atterrir sur la
 * même ligne que son libellé, sur celle d'avant, ou sur celle d'après. On regarde les
 * trois, dans cet ordre, et on retient la première lecture vraisemblable.
 *
 * Cette tolérance n'est pas du luxe : c'est la seule chose qui distingue une carte lue
 * d'une carte vide, et je n'ai pas pu la confronter à une vraie sortie de reconnaissance.
 */
function lireCarte(bloc: string[], metrics: Mesure[]): { m: Mesure; seule: ValeurLue }[] {
  const ordre = mesuresParLongueur(metrics);
  const sortie: { m: Mesure; seule: ValeurLue }[] = [];

  for (const { m, cle } of ordre) {
    if (!cle) continue;
    const i = bloc.findIndex((l) => pliage(l).includes(cle));
    if (i < 0) continue;

    const candidats: ValeurLue[] = [];
    const surLaLigne = nombresApres(bloc[i], cle);
    candidats.push(...surLaLigne);
    if (i > 0) candidats.push(...nombresApres(bloc[i - 1], ''));
    if (i + 1 < bloc.length) candidats.push(...nombresApres(bloc[i + 1], ''));

    const bon = candidats.find((c) => c.valeur != null && plausible(c.valeur, m.unit));
    if (bon) sortie.push({ m, seule: bon });
    else {
      const doute = candidats.find((c) => c.doute);
      if (doute) sortie.push({ m, seule: doute });
    }
  }
  return sortie;
}

/**
 * Analyse une page reconnue et en tire les tests qu'elle contient.
 *
 * Une page sans bandeau de titre ne rend rien, volontairement. Rattacher ses chiffres au
 * test de la page précédente a été essayé le 07.12 : ça n'a rien ajouté de juste et ça a
 * collé les forces de réaction au sol du skipping sur l'analyse de squats.
 */
export function analyserPage(texte: string, page: number): TestLu[] {
  const lignes = texte.split('\n');
  // La date est imprimée une fois en haut de page, à côté du titre. Un même test peut
  // occuper plusieurs encadrés sur la page, et seul le premier la porte : sans ce repli,
  // les mesures tirées du paragraphe de synthèse arrivaient sans date et bloquaient
  // l'enregistrement.
  const mDatePage = texte.match(/(\d{1,2})\s*[/.]\s*(\d{1,2})\s*[/.]\s*(\d{4})/);
  const datePage = mDatePage ? dateIso(mDatePage[1], mDatePage[2], mDatePage[3]) : null;
  const debuts: { i: number; key: string; label: string }[] = [];
  lignes.forEach((ligne, i) => {
    const t = titreDeLigne(ligne);
    // Un même titre répété à la ligne suivante, c'est l'en-tête puis l'encadré : un seul test.
    if (t && !(debuts.length && debuts[debuts.length - 1].key === t.key && i - debuts[debuts.length - 1].i <= 2)) {
      debuts.push({ i, ...t });
    }
  });

  // Un même test s'étale souvent sur plusieurs encadrés de la page : le bandeau, la
  // carte de résultats, puis le pavé rédigé. Les traiter séparément faisait lire le
  // paragraphe comme s'il était un tableau de valeurs, d'où des lectures absurdes
  // (« Répartition du poids : 701.7 / 23.3 »). On les recolle avant d'analyser.
  const parTest = new Map<string, { key: string; label: string; lignes: string[] }>();
  debuts.forEach((d, k) => {
    const fin = k + 1 < debuts.length ? debuts[k + 1].i : lignes.length;
    const deja = parTest.get(d.key);
    if (deja) deja.lignes.push(...lignes.slice(d.i, fin));
    else parTest.set(d.key, { key: d.key, label: d.label, lignes: lignes.slice(d.i, fin) });
  });

  const sortie: TestLu[] = [];
  [...parTest.values()].forEach((d) => {
    let bloc = d.lignes;
    // Le même export mêle les deux langues : « Aperçu clinique » page 1, « Clinical
    // Overview » page 8. Oublier l'anglais laissait passer le commentaire rédigé, et ses
    // chiffres en toutes lettres devenaient des tests.
    const blocEntier = bloc;
    const coupe = bloc.findIndex((l, idx) => idx > 0 && /^\s*(titre|title|apercu clinique|aperçu clinique|clinical overview|vue d'ensemble clinique|resume global|résumé global|analyse de performance|interpretation|interprétation|practical implications|implications pratiques|conseil)\s*$/i.test(l));
    if (coupe > 0) bloc = bloc.slice(0, coupe);

    const def = KINVENT_TESTS.find((t) => t.key === d.key)!;

    const mDate = bloc.join(' ').match(/(\d{1,2})\s*[/.]\s*(\d{1,2})\s*[/.]\s*(\d{4})/);
    const mAsym = bloc.join(' ').match(/(-?[\d.,]+)\s*%\s*asym/i);
    const dateDuTest = (mDate ? dateIso(mDate[1], mDate[2], mDate[3]) : null) ?? datePage;

    // Les tests à plusieurs mesures passent par leur propre lecteur, et seulement par
    // lui : une carte Skipping qui tomberait ensuite dans la lecture à valeur unique
    // ressortirait une seconde fois sous un nom de mesure pris au hasard de la page.
    if (def.metrics && def.metrics.length) {
      const lignes2 = def.bilateral
        ? lireTableau(bloc, def.metrics).map((r) => ({
            metric: r.m.metric, unit: r.m.unit,
            gauche: r.gauche, droite: r.droite, seule: vide, asym: r.asym,
          }))
        : lireCarte(bloc, def.metrics).map((r) => ({
            metric: r.m.metric, unit: r.m.unit,
            gauche: vide, droite: vide, seule: r.seule, asym: null,
          }));
      for (const r of lignes2) {
        sortie.push({
          key: d.key,
          test_type: d.label,
          metric: r.metric,
          unit: r.unit,
          gauche: r.gauche,
          droite: r.droite,
          seule: r.seule,
          bilateral: def.bilateral,
          tested_on: dateDuTest,
          asym_lue: r.asym ?? lireNombre(mAsym?.[1] ?? '').valeur,
          page,
          source: 'ecran',
        });
      }
      for (const m of lireSynthese(synthese(blocEntier))) {
        sortie.push({
          key: d.key, test_type: d.label, metric: m.nom, unit: m.unit,
          gauche: m.gauche, droite: m.droite, seule: m.seule, bilateral: m.bilateral,
          tested_on: dateDuTest, asym_lue: m.asym, page, source: 'texte', nomDeduit: m.nomDeduit,
        });
      }
      return;
    }

    let gauche = vide, droite = vide, seule = vide;
    let ligneValeurs = -1;
    if (def.bilateral) {
      const p = pairePaires(bloc);
      gauche = p.gauche;
      droite = p.droite;
      ligneValeurs = p.ligne;
    } else {
      // Valeur unique : « Poids de Corps: 93.1 kg », « Hauteur 32 cm ».
      const l = bloc.find((x) => /\d/.test(x) && !LIGNES_A_IGNORER.test(x) && !/\d{1,2}[/.]\d{1,2}[/.]\d{4}/.test(x));
      if (l) {
        ligneValeurs = bloc.indexOf(l);
        // La date doit être reconnue en entier : « ^\d{1,2}[/.] » seul écartait aussi
        // « 93.1 », donc la valeur elle-même.
        const jeton = l.split(/\s+/).find((x) => /\d/.test(x) && !/^\d{1,2}[/.]\d{1,2}[/.]\d{4}/.test(x));
        seule = lireNombre(jeton ?? '');
      }
    }
    const mes = metriqueAvant(bloc, ligneValeurs >= 0 ? ligneValeurs : bloc.length - 1);

    const rien = gauche.valeur == null && droite.valeur == null && seule.valeur == null
      && !gauche.doute && !droite.doute && !seule.doute;

    const tested_on = dateDuTest;

    if (!rien) {
      sortie.push({
        key: d.key,
        test_type: d.label,
        metric: mes?.nom ?? def.metric ?? null,
        unit: mes?.unit ?? def.unit ?? null, // jamais celle du texte reconnu : elle est illisible
        gauche,
        droite,
        seule,
        bilateral: def.bilateral,
        tested_on,
        asym_lue: lireNombre(mAsym?.[1] ?? '').valeur,
        page,
        source: 'ecran',
      });
    }

    // Puis tout ce que le paragraphe de synthèse ajoute. C'est souvent le plus gros :
    // la page des squats n'affiche aucune force, elles ne sont QUE dans ce paragraphe.
    for (const m of lireSynthese(synthese(blocEntier))) {
      sortie.push({
        key: d.key,
        test_type: d.label,
        metric: m.nom,
        unit: m.unit,
        gauche: m.gauche,
        droite: m.droite,
        seule: m.seule,
        bilateral: m.bilateral,
        tested_on,
        asym_lue: m.asym,
        page,
        source: 'texte',
        nomDeduit: m.nomDeduit,
      });
    }
  });
  return sortie;
}

/**
 * Recoupe chaque test avec l'asymétrie que Kinvent a imprimée à côté des valeurs.
 *
 * C'est une vérification gratuite et redoutable : l'asymétrie se recalcule à partir des
 * deux valeurs. Si les deux concordent, la lecture est juste, et on le sait. Sinon, un
 * chiffre a été mal reconnu et il ne faut surtout pas l'enregistrer en silence.
 * Sur l'export de contrôle du 07.12, le recoupement a confirmé 3 lignes au centième près
 * et levé la main sur les 2 qui étaient fausses.
 *
 * Quand un côté est illisible, l'asymétrie permet parfois de le retrouver. « B4.4w » à
 * côté de 59.9 et d'une asymétrie de 9.1 % ne peut être que 54.4 (l'autre candidat, 65.9,
 * ne finit pas par les chiffres lus). On ne propose la reconstruction QUE dans ce cas :
 * un seul candidat, et ses chiffres correspondent à ce qui a été lu. Jamais au jugé.
 */
export function recouper(t: TestLu): TestLu {
  if (!t.bilateral) return t;
  const g = t.gauche.valeur, d = t.droite.valeur, a = t.asym_lue;

  const ecartA = (x: number, y: number) =>
    Math.max(x, y) > 0 ? Math.abs((Math.abs(x - y) / Math.max(x, y)) * 100 - (a ?? 0)) : 99;

  if (g != null && d != null) {
    if (a == null) return { ...t, controle: 'sans repere' };
    if (ecartA(g, d) <= 0.6) return { ...t, controle: 'confirme' };

    // La virgule est ce qui se perd le plus souvent : « 32.5 » devient « 325 ».
    // On n'essaie le facteur 10 que sur un côté à la fois, et on ne l'accepte que si
    // l'asymétrie imprimée retombe juste. Une seule combinaison doit marcher, sinon on
    // laisse l'écart visible plutôt que de choisir à la place du coach.
    const essais: { g: number; d: number; quoi: 'gauche' | 'droite' }[] = [
      { g: g / 10, d, quoi: 'gauche' },
      { g: g * 10, d, quoi: 'gauche' },
      { g, d: d / 10, quoi: 'droite' },
      { g, d: d * 10, quoi: 'droite' },
    ];
    // L'asymétrie seule ne peut pas trancher : décaler la virgule d'un côté ou de
    // l'autre donne exactement le même rapport. 282/325 et 28.2/32.5 valent tous deux
    // 13.3 %. C'est la plausibilité qui départage, et elle seule.
    const bons = essais.filter((e) => ecartA(e.g, e.d) <= 0.6 && plausible(e.g, t.unit) && plausible(e.d, t.unit));
    if (bons.length === 1) {
      const e = bons[0];
      const note = 'virgule rétablie, vérifiée sur l’asymétrie';
      return {
        ...t,
        gauche: e.quoi === 'gauche' ? { valeur: e.g, doute: note } : t.gauche,
        droite: e.quoi === 'droite' ? { valeur: e.d, doute: note } : t.droite,
        controle: 'virgule',
      };
    }
    return { ...t, controle: 'ecart' };
  }

  // Un seul côté lu, et une asymétrie : deux reconstructions possibles.
  const connu = g ?? d;
  const manquant = g == null ? 'gauche' : 'droite';
  const brut = (g == null ? t.gauche.doute : t.droite.doute) ?? '';
  if (connu == null || a == null || a >= 100) return { ...t, controle: 'incomplet' };
  const chiffresLus = brut.replace(/[^\d.,]/g, '').replace(',', '.');
  const candidats = [connu * (1 - a / 100), connu / (1 - a / 100)]
    .map((x) => Math.round(x * 10) / 10)
    .filter((x) => Number.isFinite(x) && x > 0);
  const retenus = chiffresLus
    ? candidats.filter((x) => String(x).endsWith(chiffresLus) || String(x).includes(chiffresLus))
    : [];
  if (retenus.length !== 1) return { ...t, controle: 'incomplet' };

  const repare: ValeurLue = { valeur: retenus[0], doute: `reconstruit depuis l'asymétrie (lu « ${brut} »)` };
  return {
    ...t,
    gauche: manquant === 'gauche' ? repare : t.gauche,
    droite: manquant === 'droite' ? repare : t.droite,
    controle: 'reconstruit',
  };
}

/** Deux lectures identiques = le même encadré répété dans l'export. */
export function sansDoublons(tests: TestLu[]): TestLu[] {
  const vu = new Set<string>();
  return tests.filter((t) => {
    const cle = [t.test_type, t.metric, t.tested_on, t.gauche.valeur, t.droite.valeur, t.seule.valeur].join('|');
    if (vu.has(cle)) return false;
    vu.add(cle);
    return true;
  });
}

/** Ce que vaut une lecture, une fois recoupée avec l'asymétrie imprimée. */
function confiance(t: TestLu): number {
  switch (t.controle) {
    case 'confirme':
      return 3;
    case 'virgule':
      return 2;
    case 'reconstruit':
    case 'sans repere':
    case undefined:
      return 1;
    default:
      return 0;
  }
}

/**
 * Une même mesure lue deux fois — dans l'encadré ET dans le paragraphe — ne donne qu'une
 * ligne. On garde celle que l'asymétrie imprimée confirme ; à égalité, celle de l'écran,
 * pour que le chiffre affiché dans l'app soit celui qu'Eric voit sur son PDF.
 */
export function fusionner(tests: TestLu[]): TestLu[] {
  const par = new Map<string, TestLu>();
  for (const t of tests) {
    const cle = [t.test_type, t.metric, t.tested_on, t.bilateral].join('|');
    const deja = par.get(cle);
    if (!deja) {
      par.set(cle, t);
      continue;
    }
    const mieux =
      confiance(t) > confiance(deja) ? t
      : confiance(t) < confiance(deja) ? deja
      : deja.source === 'ecran' ? deja
      : t;
    // L'asymétrie imprimée se récupère de l'autre source quand elle y est seule.
    par.set(cle, { ...mieux, asym_lue: mieux.asym_lue ?? deja.asym_lue ?? t.asym_lue });
  }
  return [...par.values()];
}

/** Analyse toutes les pages d'un export. */
export function analyserExport(pages: string[]): TestLu[] {
  // Recoupé deux fois, et ce n'est pas un oubli : la première passe sert à départager
  // les doublons, la seconde profite de l'asymétrie qu'une source avait et l'autre pas.
  // Seules les lignes restées sans repère sont reprises : repasser sur une valeur déjà
  // réparée effaçait l'avertissement qui disait justement qu'elle l'avait été.
  const tous = pages.flatMap((t, i) => analyserPage(t, i + 1));
  return fusionner(sansDoublons(tous).map(recouper)).map((t) =>
    t.controle === 'sans repere' && t.asym_lue != null ? recouper(t) : t,
  );
}
