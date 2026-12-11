// Le paragraphe rédigé. C'est souvent le plus gros : la page des squats n'affiche
// aucune force, elles n'existent QUE là. Textes repris mot pour mot des pages 4 et 7
// de l'export du 09.12.2026.

const CAS = [
  {
    nom: 'Analyse de squats',
    page: 4,
    texte: `Analyse de Squats
Comparer
Analyse de Squats   Séance 09/12/2026
Nombre de squats
20
Distribution du Poids
50,9% 49,1%
Left Right
Analyse de Squats
Clinical Overview
Le patient présente un poids du corps de 55 kg, une cadence de 60 répétitions par minute sur 20 répétitions totales, et une force maximale globale de 104.4 kg. La force maximale est répartie entre le côté gauche à 54.7 kg et le côté droit à 49.6 kg, avec une force minimale de 4.5 kg enregistrée du côté droit. La répartition du poids au repos est de 50.8% à gauche et 49.1% à droite.`,
    veut: [
      { metric: 'Poids de corps', seule: 55 },
      { metric: 'Force max', seule: 104.4 },
      { metric: 'Force minimale', seule: 4.5 },
      { metric: 'Répartition du poids', g: 50.8, d: 49.1 },
    ],
  },
  {
    // « la répartition GLOBALE du poids » : l'adjectif coupait la clé du catalogue en
    // deux, et la mesure sortait sous le nom « Répartition globale du poids se maintient
    // autour », déduit de la phrase. Un libellé pareil part en base et rien ne peut plus
    // le comparer à la mesure du mois suivant.
    nom: 'Bridge Hamstrings',
    page: 7,
    texte: `Bridge Hamstrings Test
Comparer
Bridge Hamstrings Test   Séance 09/12/2026
Nombre de reps
Distribution du Poids
51,9% 48,1%
Left Right
Titre
Bridge Hamstrings Test
Aperçu clinique
Les données montrent une force maximale totale moyenne de 28.5 kg, avec des valeurs individuelles oscillant entre 13.8 kg et 14.7 kg selon le membre et la répétition. La répartition globale du poids se maintient autour de 51.5% à gauche et 48.4% à droite sur l'ensemble des essais.`,
    veut: [
      { metric: 'Force max totale', seule: 28.5 },
      { metric: 'Répartition du poids', g: 51.5, d: 48.4 },
    ],
  },
];

export function verifier(analyserPage) {
  let fautes = 0;
  console.log('\n— paragraphes de synthèse —');
  for (const c of CAS) {
    const lus = analyserPage(c.texte, c.page).filter((t) => t.source === 'texte');
    const pb = [];
    for (const v of c.veut) {
      const t = lus.find((x) => x.metric === v.metric);
      if (!t) { pb.push(`${v.metric} manque`); continue; }
      if ('seule' in v && t.seule.valeur !== v.seule) pb.push(`${v.metric} = ${t.seule.valeur} au lieu de ${v.seule}`);
      if ('g' in v && (t.gauche.valeur !== v.g || t.droite.valeur !== v.d)) {
        pb.push(`${v.metric} = ${t.gauche.valeur}/${t.droite.valeur} au lieu de ${v.g}/${v.d}`);
      }
    }
    // Aucun nom de mesure ne doit être un morceau de phrase.
    for (const t of lus) {
      if (t.metric && t.metric.split(/\s+/).length > 6) pb.push(`nom bavard : « ${t.metric} »`);
    }
    fautes += pb.length;
    console.log(`  ${pb.length ? '✗' : '✓'} ${c.nom.padEnd(42)} ${pb.join(' | ')}`);
  }
  return fautes;
}
