// Les encadrés Gauche/Droite, c'est-à-dire la lecture qui existait avant le 11.12.
// Ces cas sont là pour qu'une modification du lecteur ne les emporte pas en silence.
// Textes repris des pages 1 à 7 de l'export du 09.12.2026.

const CAS = [
  {
    nom: 'Flexion du genou (sur une ligne)',
    page: 1,
    texte: `Flexion du Genou en position Couchée à 90° de Flexion
Comparer
Flexion du Genou en position Couchée à 90° de Flexion   Séance 09/12/2026
Force Max
Gauche 19.4 kg Droite 20.6 kg
5.7 % Asymétrie`,
    veut: { test_type: 'Flexion du genou', metric: 'Force max', g: 19.4, d: 20.6 },
  },
  {
    nom: 'Extension du genou (en-têtes puis valeurs)',
    page: 2,
    texte: `Extension du Genou en position Assise à 90° de Flexion
Comparer
Extension du Genou en position Assise à 90° de Flexion   Séance 09/12/2026
Force Max
Gauche                     Droite
36.7                       29.4
20.1 % Asymétrie`,
    veut: { test_type: 'Extension du genou', metric: 'Force max', g: 36.7, d: 29.4 },
  },
  {
    nom: 'Abduction de la hanche',
    page: 2,
    texte: `Abduction de la Hanche en position Couchée
Comparer
Abduction de la Hanche en position Couchée   Séance 09/12/2026
Force Max
Gauche 13.7 kg Droite 12.9 kg
6.0 % Asymétrie`,
    veut: { test_type: 'Hanche', metric: 'Force max', g: 13.7, d: 12.9 },
  },
  {
    nom: 'Équilibre bipodal',
    page: 3,
    texte: `Equilibre Bipodal
Comparer
Equilibre Bipodal   Séance 09/12/2026
Ellipse de Confiance - Yeux Fermés
1186 mm²
Gauche 225 mm² Droite 249 mm²
9.5 % Asymétrie`,
    veut: { test_type: 'Équilibre bipodal', metric: "Surface d'ellipse", g: 225, d: 249 },
  },
  {
    nom: 'Équilibre unipodal',
    page: 5,
    texte: `Equilibre Unipodal
Comparer
Equilibre Unipodal   Séance 09/12/2026
Ellipse de Confiance - Yeux Ouverts
Gauche 663 mm² Droite 640 mm²
3.4 % Asymétrie`,
    veut: { test_type: 'Équilibre unipodal', metric: "Surface d'ellipse", g: 663, d: 640 },
  },
  {
    nom: 'Calcul du poids de corps',
    page: 6,
    texte: `Calcul du poids de corps
Comparer
Calcul du poids de corps   Séance 09/12/2026
Poids de Corps
Poids de Corps: 55.5 kg`,
    veut: { test_type: 'Poids de corps', metric: 'Poids de corps', seule: 55.5 },
  },
  {
    // Ces deux-là ne doivent RIEN rendre à l'écran. Leur répartition n'est étiquetée
    // qu'en anglais, sur un histogramme : s'y fier faisait lire la ligne « Cadence
    // 1 2 O [min » comme un résultat de force. Leurs chiffres viennent du paragraphe,
    // et c'est cas-synthese.mjs qui les vérifie.
    nom: 'Analyse de squats (histogramme Left/Right)',
    page: 4,
    texte: `Analyse de Squats
Comparer
Analyse de Squats   Séance 09/12/2026
Nombre de squats
20
Distribution du Poids
50,9% 49,1%
Left Right`,
    veut: { rien: true },
  },
  {
    nom: 'Bridge Hamstrings (histogramme Left/Right)',
    page: 7,
    texte: `Bridge Hamstrings Test
Comparer
Bridge Hamstrings Test   Séance 09/12/2026
Nombre de reps
Distribution du Poids
51,9% 48,1%
Left Right`,
    veut: { rien: true },
  },
];

export function verifier(analyserPage) {
  let fautes = 0;
  console.log('\n— encadrés Gauche / Droite —');
  for (const c of CAS) {
    const lus = analyserPage(c.texte, c.page).filter((t) => t.source === 'ecran');
    const t = lus[0];
    const pb = [];
    if (c.veut.rien) {
      if (t) pb.push(`a lu « ${t.metric} » alors qu'il ne doit rien lire à l'écran`);
    } else if (!t) {
      pb.push('rien lu');
    } else {
      if (t.test_type !== c.veut.test_type) pb.push(`test « ${t.test_type} » au lieu de « ${c.veut.test_type} »`);
      if (t.metric !== c.veut.metric) pb.push(`mesure « ${t.metric} » au lieu de « ${c.veut.metric} »`);
      if ('g' in c.veut && t.gauche.valeur !== c.veut.g) pb.push(`gauche ${t.gauche.valeur} au lieu de ${c.veut.g}`);
      if ('d' in c.veut && t.droite.valeur !== c.veut.d) pb.push(`droite ${t.droite.valeur} au lieu de ${c.veut.d}`);
      if ('seule' in c.veut && t.seule.valeur !== c.veut.seule) pb.push(`valeur ${t.seule.valeur} au lieu de ${c.veut.seule}`);
      if (t.tested_on !== '2026-12-09') pb.push(`date ${t.tested_on}`);
    }
    fautes += pb.length;
    console.log(`  ${pb.length ? '✗' : '✓'} ${c.nom.padEnd(42)} ${pb.join(' | ')}`);
  }
  return fautes;
}
