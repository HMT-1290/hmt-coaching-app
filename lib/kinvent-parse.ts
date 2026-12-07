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

import { KINVENT_TESTS } from './kinvent-tests';

export type ValeurLue = { valeur: number | null; doute: string | null };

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
  /** Résultat du recoupement avec l'asymétrie imprimée. Voir recouper(). */
  controle?: 'confirme' | 'ecart' | 'reconstruit' | 'virgule' | 'incomplet' | 'sans repere';
};

/** Sans accents, en minuscules, espaces normalisés. La reconnaissance perd les accents. */
export const pliage = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Lit un nombre tel que la reconnaissance l'a rendu.
 * Accepte « 28.2 », « 28,2 », « 59.9 », et la ponctuation collée (« 32.5% », « 28.2w »).
 * Refuse — en le signalant — tout ce qui mêle une lettre AVANT les chiffres : « B4.4 »
 * est un 84.4 mal lu, et le corriger au jugé reviendrait à inventer une donnée de santé.
 */
export function lireNombre(brut: string): ValeurLue {
  const t = brut.trim();
  if (!t) return { valeur: null, doute: null };
  if (/^[A-Za-zÀ-ÿ]/.test(t) && /\d/.test(t)) return { valeur: null, doute: t };
  const m = t.match(/^(-?\d+(?:[.,]\d+)?)/);
  if (!m) return { valeur: null, doute: null };
  const v = Number(m[1].replace(',', '.'));
  return Number.isFinite(v) ? { valeur: v, doute: null } : { valeur: null, doute: t };
}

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
const METRIQUES: { cle: string; nom: string; unit: string }[] = [
  { cle: 'force max', nom: 'Force max', unit: 'kg' },
  { cle: 'force maximale', nom: 'Force max', unit: 'kg' },
  { cle: 'ellipse de confiance', nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: "surface d'ellipse", nom: "Surface d'ellipse", unit: 'mm²' },
  { cle: 'hauteur', nom: 'Hauteur', unit: 'cm' },
  { cle: 'temps de contact moyen', nom: 'Temps de contact moyen', unit: 'ms' },
  { cle: 'temps de contact', nom: 'Temps de contact', unit: 'ms' },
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

/** Analyse une page reconnue et en tire les tests qu'elle contient. */
export function analyserPage(texte: string, page: number): TestLu[] {
  const lignes = texte.split('\n');
  const debuts: { i: number; key: string; label: string }[] = [];
  lignes.forEach((ligne, i) => {
    const t = titreDeLigne(ligne);
    // Un même titre répété à la ligne suivante, c'est l'en-tête puis l'encadré : un seul test.
    if (t && !(debuts.length && debuts[debuts.length - 1].key === t.key && i - debuts[debuts.length - 1].i <= 2)) {
      debuts.push({ i, ...t });
    }
  });

  const sortie: TestLu[] = [];
  debuts.forEach((d, k) => {
    const fin = k + 1 < debuts.length ? debuts[k + 1].i : lignes.length;
    let bloc = lignes.slice(d.i, fin);
    // Le même export mêle les deux langues : « Aperçu clinique » page 1, « Clinical
    // Overview » page 8. Oublier l'anglais laissait passer le commentaire rédigé, et ses
    // chiffres en toutes lettres devenaient des tests.
    const coupe = bloc.findIndex((l, idx) => idx > 0 && /^\s*(titre|title|apercu clinique|aperçu clinique|clinical overview|interpretation|interprétation|practical implications|implications pratiques|conseil)\s*$/i.test(l));
    if (coupe > 0) bloc = bloc.slice(0, coupe);

    const def = KINVENT_TESTS.find((t) => t.key === d.key)!;

    const mDate = bloc.join(' ').match(/(\d{1,2})\s*[/.]\s*(\d{1,2})\s*[/.]\s*(\d{4})/);
    const mAsym = bloc.join(' ').match(/(-?[\d.,]+)\s*%\s*asym/i);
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
    if (rien) return;

    sortie.push({
      key: d.key,
      test_type: d.label,
      metric: mes?.nom ?? def.metric ?? null,
      unit: mes?.unit ?? def.unit ?? null, // jamais celle du texte reconnu : elle est illisible
      gauche,
      droite,
      seule,
      bilateral: def.bilateral,
      tested_on: mDate ? dateIso(mDate[1], mDate[2], mDate[3]) : null,
      asym_lue: lireNombre(mAsym?.[1] ?? '').valeur,
      page,
    });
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

/** Analyse toutes les pages d'un export. */
export function analyserExport(pages: string[]): TestLu[] {
  return sansDoublons(pages.flatMap((t, i) => analyserPage(t, i + 1))).map(recouper);
}
