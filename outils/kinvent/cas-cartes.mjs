// Les deux dispositions que les encadrés Gauche/Droite ne couvrent pas :
// la carte à plusieurs chiffres (Skipping, Sauts multiples) et le tableau bilatéral
// (Sauts multiples sur une jambe). Textes repris des pages 5 et 6 de l'export du
// 09.12.2026. Sur les cartes, Kinvent pose le chiffre AU-DESSUS de son libellé.

const sautsMultiples = `Sauts multiples
Comparer
Sauts multiples
13
Nombre de sauts
0.969
Indice de fatigue
19.1 cm
Hauteur moyenne
52.0
Cadence
15.0
Durée
14.4 W/kg
Puissance moyenne
Séance 09/12/2026`;

const skipping = `Skipping
Comparer
Skipping
12
Nombre de Skips
1.400
Temps en l'air
5.00
Durée
217
Puissance (W/kg)
144
Cadence
1.03
Indice de fatigue
Séance 09/12/2026`;

// La même carte, mais la reconnaissance a recollé chaque libellé avec sa valeur.
// Les deux découpages doivent donner le même résultat : c'est tout l'intérêt du cas.
const skippingColle = `Skipping
Comparer
Skipping
Nombre de Skips 12
Temps en l'air 1.400
Durée 5.00
Puissance (W/kg) 217
Cadence 144
Indice de fatigue 1.03
Séance 09/12/2026`;

const uneJambe = `Sauts multiples sur une jambe
Paramètres Gauche Droite Asymétrie
Nombre de sauts 24 30 20.0 %
Cadence 96 120 20.0 %
Temps de contact moyen (ms) 280.0 289.3 3.2 %
Temps de contact le plus court (ms) 252.0 246.0 2.4 %
Taille moyenne (cm) 5.24 5.28 0.9 %
Hauteur maximale (cm) 7.00 7.42 5.6 %
Force moyenne (kg) 93.87 95.80 2.0 %
Force maximale (kg) 107.33 107.00 0.3 %
RSI 0.742 0.723 2.5 %
Pic RSI 0.933 0.921 1.3 %
MRSI 0.190 0.186 2.2 %
Pic mRSI 0.271 0.278 2.4 %
Puissance moyenne (W/kg) 7.37 8.49 13.2 %
Indice de fatigue 1.05 0.90 14.2 %
Séance 09/12/2026`;

const CARTES = [
  { nom: 'Sauts multiples', texte: sautsMultiples, page: 5, veut: {
    'Hauteur moyenne': 19.1, 'Puissance moyenne': 14.4, Cadence: 52,
    'Indice de fatigue': 0.969, 'Nombre de sauts': 13 } },
  { nom: 'Skipping', texte: skipping, page: 6, veut: {
    Puissance: 217, Cadence: 144, "Temps en l'air": 1.4,
    'Indice de fatigue': 1.03, 'Nombre de skips': 12 } },
  { nom: 'Skipping (libellé et valeur sur une ligne)', texte: skippingColle, page: 6, veut: {
    Puissance: 217, Cadence: 144, "Temps en l'air": 1.4,
    'Indice de fatigue': 1.03, 'Nombre de skips': 12 } },
];

const TABLEAU = {
  'Nombre de sauts': [24, 30], Cadence: [96, 120], 'Temps de contact moyen': [280, 289.3],
  'Temps de contact le plus court': [252, 246], 'Taille moyenne': [5.24, 5.28],
  'Hauteur maximale': [7, 7.42], 'Force moyenne': [93.87, 95.8], 'Force maximale': [107.33, 107],
  RSI: [0.742, 0.723], 'Pic RSI': [0.933, 0.921], MRSI: [0.19, 0.186], 'Pic mRSI': [0.271, 0.278],
  'Puissance moyenne': [7.37, 8.49], 'Indice de fatigue': [1.05, 0.9],
};

export function verifier(analyserPage) {
  let fautes = 0;
  console.log('\n— cartes à plusieurs mesures —');
  for (const c of CARTES) {
    const lus = analyserPage(c.texte, c.page).filter((t) => t.source === 'ecran');
    const pb = [];
    for (const [metric, veut] of Object.entries(c.veut)) {
      const t = lus.find((x) => x.metric === metric);
      if (!t) pb.push(`${metric} manque`);
      else if (t.seule.valeur !== veut) pb.push(`${metric} = ${t.seule.valeur} au lieu de ${veut}`);
    }
    if (lus[0]?.tested_on !== '2026-12-09') pb.push(`date ${lus[0]?.tested_on}`);
    fautes += pb.length;
    console.log(`  ${pb.length ? '✗' : '✓'} ${c.nom.padEnd(42)} ${pb.join(' | ')}`);
  }

  console.log('\n— tableau Paramètres / Gauche / Droite / Asymétrie —');
  const lus = analyserPage(uneJambe, 6).filter((t) => t.source === 'ecran');
  const pb = [];
  if (lus[0]?.test_type !== 'Sauts multiples sur une jambe') {
    // Le titre contient « Sauts multiples » : si l'ordre du catalogue change, ce tableau
    // se fait lire comme une carte à valeur unique et les quatorze lignes disparaissent.
    pb.push(`test reconnu « ${lus[0]?.test_type} »`);
  }
  for (const [metric, [g, d]] of Object.entries(TABLEAU)) {
    const t = lus.find((x) => x.metric === metric);
    if (!t) pb.push(`${metric} manque`);
    else if (t.gauche.valeur !== g || t.droite.valeur !== d) {
      pb.push(`${metric} = ${t.gauche.valeur}/${t.droite.valeur} au lieu de ${g}/${d}`);
    }
  }
  fautes += pb.length;
  console.log(`  ${pb.length ? '✗' : '✓'} ${String(lus.length).padStart(2)} lignes sur 14  ${pb.join(' | ')}`);
  return fautes;
}
