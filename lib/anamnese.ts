// Questionnaire d'anamnèse HMT — reprend le document « HMT_Anamnese_Client.pdf ».
export type FieldType = 'text' | 'long' | 'date' | 'number' | 'choice' | 'multi' | 'scale' | 'yesno';
export type Field = {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  half?: boolean; // affiché sur une demi-largeur (ordinateur)
  redFlag?: boolean; // un « Oui » est signalé au coach
};
export type Section = { key: string; title: string; hint?: string; fields: Field[] };

const PAIN_TYPES = ['Aiguë', 'Chronique', 'Au repos', "À l'effort", 'Nocturne', 'Irradiante'];
const pain = (n: number): Field[] => [
  { key: `pain${n}_zone`, label: `Zone ${n}`, type: 'text', half: true },
  { key: `pain${n}_since`, label: 'Depuis quand', type: 'text', half: true },
  { key: `pain${n}_intensity`, label: 'Intensité (0 = aucune, 10 = maximale)', type: 'scale' },
  { key: `pain${n}_type`, label: 'Type de douleur', type: 'multi', options: PAIN_TYPES },
];

export const SECTIONS: Section[] = [
  {
    key: 'perso',
    title: '1. Informations personnelles',
    fields: [
      { key: 'last_name', label: 'Nom', type: 'text', half: true },
      { key: 'first_name', label: 'Prénom', type: 'text', half: true },
      { key: 'birth_date', label: 'Date de naissance (JJ.MM.AAAA)', type: 'text', half: true },
      { key: 'sex', label: 'Sexe', type: 'choice', options: ['Femme', 'Homme', 'Autre'], half: true },
      { key: 'phone', label: 'Téléphone', type: 'text', half: true },
      { key: 'email', label: 'E-mail', type: 'text', half: true },
      { key: 'address', label: 'Adresse', type: 'text' },
      { key: 'job', label: 'Profession', type: 'text', half: true },
      { key: 'work_hours', label: 'Horaires de travail', type: 'text', half: true },
      { key: 'emergency_contact', label: "Contact d'urgence", type: 'text', half: true },
      { key: 'emergency_phone', label: 'Téléphone urgence', type: 'text', half: true },
      { key: 'doctor', label: 'Médecin traitant', type: 'text', half: true },
      { key: 'doctor_phone', label: 'Téléphone médecin', type: 'text', half: true },
      { key: 'source', label: 'Comment avez-vous connu HMT ?', type: 'text' },
    ],
  },
  {
    key: 'objectifs',
    title: '2. Objectifs',
    fields: [
      {
        key: 'main_goal',
        label: 'Objectif principal',
        type: 'multi',
        options: ['Perte de poids', 'Prise de muscle', 'Préparation physique', 'Performance sportive', 'Réhabilitation / blessure', 'Mobilité / posture', 'Gestion douleur', 'Santé / longévité', 'Remise en forme', 'Autre'],
      },
      { key: 'goal_words', label: 'Décrivez votre objectif avec vos mots', type: 'long' },
      { key: 'deadline', label: 'Échéance visée', type: 'text', half: true },
      { key: 'event', label: 'Événement / compétition', type: 'text', half: true },
      { key: 'why_now', label: "Pourquoi maintenant ? Qu'est-ce qui vous motive ?", type: 'long' },
      { key: 'past_blockers', label: "Qu'est-ce qui vous a freiné par le passé ?", type: 'long' },
      { key: 'motivation', label: 'Motivation actuelle', type: 'scale' },
      { key: 'confidence', label: "Confiance à atteindre l'objectif", type: 'scale' },
    ],
  },
  {
    key: 'sante',
    title: '3. Questionnaire de santé (aptitude)',
    hint: 'Ces réponses permettent d’adapter l’entraînement en toute sécurité. Elles restent confidentielles.',
    fields: [
      { key: 'heart', label: 'Un médecin vous a-t-il déjà dit avoir un problème cardiaque ?', type: 'yesno', redFlag: true },
      { key: 'chest_pain', label: "Douleur thoracique au repos ou à l'effort ?", type: 'yesno', redFlag: true },
      { key: 'dizziness', label: 'Vertiges, malaises ou pertes de connaissance ?', type: 'yesno', redFlag: true },
      { key: 'blood_pressure', label: 'Hypertension ou hypotension diagnostiquée ?', type: 'yesno', redFlag: true },
      { key: 'diabetes', label: 'Diabète ou trouble métabolique ?', type: 'yesno', redFlag: true },
      { key: 'asthma', label: 'Asthme ou problème respiratoire ?', type: 'yesno', redFlag: true },
      { key: 'thyroid', label: 'Problème thyroïdien ou hormonal ?', type: 'yesno', redFlag: true },
      { key: 'joints', label: 'Pathologie articulaire, osseuse (arthrose, ostéoporose) ?', type: 'yesno', redFlag: true },
      { key: 'neuro', label: 'Trouble neurologique (épilepsie, migraines…) ?', type: 'yesno', redFlag: true },
      { key: 'pregnancy', label: 'Grossesse en cours ou accouchement < 12 mois ?', type: 'yesno', redFlag: true },
      { key: 'family_heart', label: 'Antécédents familiaux cardiaques (< 55 ans) ?', type: 'yesno', redFlag: true },
      { key: 'medication', label: 'Traitements / médicaments en cours', type: 'long' },
      { key: 'allergies', label: 'Allergies', type: 'text' },
      { key: 'other_conditions', label: 'Autres pathologies / remarques', type: 'long' },
    ],
  },
  {
    key: 'blessures',
    title: '4. Blessures, chirurgies et douleurs',
    fields: [
      { key: 'surgeries', label: 'Chirurgies (type, date)', type: 'long' },
      { key: 'fractures', label: 'Fractures / entorses / luxations', type: 'long' },
      { key: 'recurring', label: 'Blessures récurrentes', type: 'long' },
      ...pain(1),
      ...pain(2),
      ...pain(3),
      { key: 'pain_moves', label: 'Mouvements qui provoquent la douleur', type: 'long' },
      { key: 'pain_relief', label: 'Ce qui soulage', type: 'long' },
      { key: 'followup', label: 'Suivi en cours (physio, ostéo, médecin) ?', type: 'yesno' },
      { key: 'imaging', label: 'Imagerie récente (IRM, radio, écho) ?', type: 'yesno' },
    ],
  },
  {
    key: 'rehab',
    title: '5. Spécifique réhabilitation (si concerné)',
    fields: [
      { key: 'diagnosis', label: 'Diagnostic', type: 'text', half: true },
      { key: 'injury_date', label: 'Date de la blessure', type: 'text', half: true },
      { key: 'surgery_date', label: 'Date opération', type: 'text', half: true },
      { key: 'surgeon', label: 'Chirurgien / praticien', type: 'text', half: true },
      { key: 'restrictions', label: 'Restrictions médicales / protocole prescrit', type: 'long' },
      { key: 'rehab_phase', label: 'Phase actuelle', type: 'choice', options: ['Aiguë', 'Récupération', 'Renforcement', 'Retour au sport'] },
      { key: 'return_goal', label: 'Objectif de retour (sport, niveau, date)', type: 'long' },
      { key: 'apprehension', label: 'Appréhension à reprendre', type: 'scale' },
    ],
  },
  {
    key: 'sport',
    title: '6. Historique sportif',
    fields: [
      { key: 'sports_now', label: 'Sports pratiqués actuellement (fréquence, durée)', type: 'long' },
      { key: 'sports_past', label: 'Sports pratiqués par le passé (niveau, années)', type: 'long' },
      { key: 'level', label: 'Niveau', type: 'choice', options: ['Sédentaire', 'Débutant', 'Intermédiaire', 'Avancé', 'Compétition / élite'] },
      { key: 'strength_exp', label: 'Expérience musculation', type: 'choice', options: ['Aucune', '< 1 an', '1-3 ans', '> 3 ans'] },
      { key: 'sessions_week', label: 'Séances par semaine', type: 'text', half: true },
      { key: 'session_length', label: 'Durée moyenne', type: 'text', half: true },
      { key: 'records', label: 'Records / tests connus (RM, chronos…)', type: 'long' },
      { key: 'likes', label: 'Exercices aimés / détestés', type: 'long' },
    ],
  },
  {
    key: 'perf',
    title: '7. Spécifique performance sportive',
    fields: [
      { key: 'discipline', label: 'Discipline / poste', type: 'text', half: true },
      { key: 'club', label: 'Club / niveau', type: 'text', half: true },
      { key: 'season', label: 'Calendrier saison (prépa, compétitions)', type: 'long' },
      { key: 'qualities', label: 'Qualités à développer', type: 'multi', options: ['Force', 'Puissance', 'Vitesse', 'Endurance', 'Mobilité', 'Explosivité', 'Agilité'] },
      { key: 'club_load', label: "Charge d'entraînement club hebdomadaire", type: 'text' },
    ],
  },
  {
    key: 'compo',
    title: '8. Composition corporelle et perte de poids',
    fields: [
      { key: 'height', label: 'Taille (cm)', type: 'number', half: true },
      { key: 'weight', label: 'Poids actuel (kg)', type: 'number', half: true },
      { key: 'wish_weight', label: 'Poids souhaité (kg)', type: 'number', half: true },
      { key: 'waist', label: 'Tour de taille (cm)', type: 'number', half: true },
      { key: 'min_weight', label: 'Poids le plus bas (adulte)', type: 'number', half: true },
      { key: 'max_weight', label: 'Poids le plus haut (adulte)', type: 'number', half: true },
      { key: 'weight_trend', label: 'Évolution du poids ces 12 derniers mois', type: 'text' },
      { key: 'diets', label: 'Régimes / méthodes déjà essayés et résultats', type: 'long' },
      { key: 'food_relation', label: 'Relation à la nourriture', type: 'multi', options: ['Sereine', 'Grignotage', 'Compulsions', 'Émotionnelle', 'Restrictive'] },
    ],
  },
  {
    key: 'nutrition',
    title: '9. Nutrition et hydratation',
    fields: [
      { key: 'meals_day', label: 'Nombre de repas / jour', type: 'text', half: true },
      { key: 'breakfast', label: 'Petit-déjeuner', type: 'text', half: true },
      { key: 'typical_day', label: 'Journée type (matin / midi / soir / collations)', type: 'long' },
      { key: 'diet', label: 'Régime particulier', type: 'multi', options: ['Aucun', 'Végétarien', 'Végan', 'Sans gluten', 'Sans lactose', 'Halal', 'Autre'] },
      { key: 'water', label: 'Eau (L / jour)', type: 'text', half: true },
      { key: 'coffee', label: 'Café / thé (tasses)', type: 'text', half: true },
      { key: 'alcohol', label: 'Alcool (verres / semaine)', type: 'text', half: true },
      { key: 'sodas', label: 'Sodas / jus', type: 'text', half: true },
      { key: 'eating_out', label: 'Repas à l’extérieur / sem.', type: 'text', half: true },
      { key: 'who_cooks', label: 'Qui cuisine ?', type: 'text', half: true },
      { key: 'supplements', label: 'Compléments alimentaires', type: 'text' },
    ],
  },
  {
    key: 'vie',
    title: '10. Mode de vie et récupération',
    fields: [
      { key: 'sleep_hours', label: 'Heures de sommeil / nuit', type: 'text', half: true },
      { key: 'bed_wake', label: 'Coucher / lever', type: 'text', half: true },
      { key: 'sleep_quality', label: 'Qualité du sommeil', type: 'scale' },
      { key: 'stress', label: 'Niveau de stress', type: 'scale' },
      { key: 'energy', label: "Niveau d'énergie au quotidien", type: 'scale' },
      { key: 'work_activity', label: 'Activité au travail', type: 'choice', options: ['Assis', 'Debout', 'Mixte', 'Physique'] },
      { key: 'steps', label: 'Pas / jour (si connu)', type: 'text', half: true },
      { key: 'screen_time', label: "Temps d'écran / jour", type: 'text', half: true },
      { key: 'tobacco', label: 'Tabac', type: 'text', half: true },
      { key: 'commute', label: 'Trajets (mode, durée)', type: 'text', half: true },
      { key: 'cycle', label: 'Cycle menstruel / contraception (si concerné)', type: 'text' },
      { key: 'constraints', label: 'Contraintes familiales / professionnelles', type: 'long' },
    ],
  },
  {
    key: 'logistique',
    title: '11. Logistique et préférences',
    fields: [
      { key: 'days', label: 'Disponibilités', type: 'multi', options: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] },
      { key: 'slots', label: 'Créneaux', type: 'multi', options: ['Matin', 'Midi', 'Après-midi', 'Soir'] },
      { key: 'studio', label: 'Studio', type: 'choice', options: ['Nations', 'Versoix', 'En ligne'] },
      { key: 'hmt_sessions', label: 'Séances HMT / semaine', type: 'text', half: true },
      { key: 'solo_sessions', label: 'Séances autonomes / sem.', type: 'text', half: true },
      { key: 'home_gear', label: 'Matériel à domicile', type: 'multi', options: ['Aucun', 'Haltères', 'Élastiques', 'Kettlebell', 'Salle'] },
      { key: 'services', label: 'Intérêt services HMT', type: 'multi', options: ['Physio', 'Kinésiologie', 'Sonothérapie', 'Rehab 360', 'Bilan Biody', 'Kinvent', 'Bio-Well', 'ePosture'] },
      { key: 'contact_pref', label: 'Suivi préféré', type: 'multi', options: ['WhatsApp', 'E-mail', 'Application', 'Téléphone'] },
    ],
  },
];

// 12. Réservé au coach — jamais visible par le client
export const COACH_SECTION: Section = {
  key: 'coach',
  title: '12. Réservé au coach — tests initiaux',
  fields: [
    { key: 'biody', label: 'Biody (MG % / MM kg)', type: 'text', half: true },
    { key: 'bmr', label: 'Métabolisme de base', type: 'text', half: true },
    { key: 'hr_rest', label: 'FC repos', type: 'text', half: true },
    { key: 'bp', label: 'Tension artérielle', type: 'text', half: true },
    { key: 'kinvent', label: 'Kinvent (CMJ / asymétries)', type: 'text', half: true },
    { key: 'dyna', label: 'Dynamométrie', type: 'text', half: true },
    { key: 'posture', label: 'ePosture / analyse posturale', type: 'long' },
    { key: 'mobility', label: 'Mobilité (épaules, hanches, chevilles)', type: 'long' },
    { key: 'functional', label: 'Tests fonctionnels (squat, gainage…)', type: 'long' },
    { key: 'red_flags', label: 'Drapeaux rouges / orientation médicale', type: 'long' },
    { key: 'synthesis', label: 'Synthèse et axes prioritaires du plan', type: 'long' },
  ],
};

export type Answers = Record<string, string | string[] | number | null>;

/** Questions de santé auxquelles le client a répondu « Oui ». */
export function redFlags(a: Answers): string[] {
  return SECTIONS.flatMap((s) => s.fields)
    .filter((f) => f.redFlag && a[f.key] === 'Oui')
    .map((f) => f.label + (a[`${f.key}_detail`] ? ` — ${a[`${f.key}_detail`]}` : ''));
}

/** Pourcentage de sections avec au moins une réponse. */
export function progress(a: Answers): number {
  const done = SECTIONS.filter((s) => s.fields.some((f) => {
    const v = a[f.key];
    return Array.isArray(v) ? v.length > 0 : v != null && v !== '';
  })).length;
  return Math.round((done / SECTIONS.length) * 100);
}
