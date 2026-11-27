import json
body = """> **Suivi médical indispensable.** En cas d'obésité avancée ou morbide, ce programme accompagne un suivi par un médecin et, idéalement, un diététicien. Diabète, hypertension, apnée du sommeil ou traitements en cours (antidiabétiques, anticoagulants, analogues du GLP-1…) peuvent modifier les recommandations. Toute reprise d'activité physique doit être validée médicalement.
# Notre philosophie
Pas de régime restrictif : une perte de poids lente et régulière, obtenue en rééquilibrant les hormones qui gouvernent la faim, la satiété et le stockage des graisses. Chaque habitude est introduite progressivement, pour qu'elle dure.
# Les hormones visées
- **Insuline :** régule la glycémie ; en excès, favorise le stockage des graisses. Pour la soutenir : réduire les sucres rapides, index glycémique bas, fibres à chaque repas.
- **Leptine & ghréline :** satiété (leptine) et signal de faim (ghréline). Pour les soutenir : protéines et fibres, repas réguliers, 7 à 8 h de sommeil.
- **GLP-1 :** hormone naturelle de la satiété, ralentit la vidange gastrique. Pour la soutenir : protéines, légumes, légumineuses, manger lentement.
- **Cortisol :** hormone du stress ; en excès chronique, favorise le stockage abdominal. Pour le réguler : sommeil, respiration, activité douce, moins de caféine.
- **Dopamine & sérotonine :** motivation, humeur, contrôle des envies et compulsions. Pour les soutenir : protéines le matin, glucides complexes le soir, oméga-3, activité physique.
# La méthode de l'assiette
- ½ assiette de légumes : verts, crus ou cuits
- ¼ de protéines : poisson, volaille, œufs, légumineuses, tofu
- ¼ de féculents complets : quinoa, riz complet, patate douce, lentilles
- + 1 c. à soupe d'huile d'olive ou une petite poignée d'oléagineux
**Ordre conseillé :** légumes d'abord, puis protéines, féculents en dernier. Cela limite le pic de glycémie et renforce la satiété.
# Journée type
Base méditerranéenne à index glycémique bas. Trois repas réguliers ; une collation seulement en cas de vraie faim.
- **Petit-déjeuner :** 2 œufs ou fromage blanc nature, légumes (tomates, épinards), 1 petite tranche de pain complet ou flocons d'avoine, thé ou café sans sucre (dopamine, satiété durable, glycémie stable dès le matin)
- **Collation (si faim) :** 1 fruit entier (pomme, poire, petits fruits) + quelques amandes (éviter l'hypoglycémie et les fringales)
- **Déjeuner :** crudités en entrée, poulet ou poisson, ½ assiette de légumes, petite portion de quinoa ou de lentilles, huile d'olive (GLP-1, insuline stable)
- **Après-midi :** yaourt nature ou skyr + graines de courge, ou une infusion (contrer le pic de cortisol et l'envie de sucre de fin de journée)
- **Dîner :** soupe de légumes ou légumes vapeur, poisson blanc, dinde ou tofu, petite portion de patate douce (sérotonine, sommeil, digestion légère)
- **Soirée :** infusion de camomille, mélisse ou verveine (détente, baisse du cortisol)
# À privilégier
- Légumes verts, crucifères, salades
- Poissons gras 2 fois par semaine (saumon, sardines, maquereau)
- Légumineuses : lentilles, pois chiches, haricots
- Céréales complètes en petite quantité
- Huile d'olive, noix, amandes
- Eau, eau pétillante, thé, infusions
# À limiter
- Boissons sucrées, jus de fruits, sodas (même light)
- Pain blanc, viennoiseries, biscuits
- Plats ultra-transformés et fritures
- Alcool
- Grignotage entre les repas
- Caféine après 14 h
# Les bons réflexes à table
- Manger assis, sans écran, en 20 minutes minimum : la satiété met ce temps à arriver.
- Poser les couverts entre les bouchées et bien mastiquer.
- Boire un verre d'eau avant chaque repas.
- Utiliser une assiette plus petite pour ajuster naturellement les portions.
# Activité physique : douce et progressive
Objectif : protéger les articulations tout en améliorant la sensibilité à l'insuline et en préservant la masse musculaire.
- **Semaines 1 à 4 :** marche de 10 à 15 min, mobilité articulaire, exercices assis ou sur chaise. Tous les jours si possible.
- **Semaines 5 à 8 :** marche de 20 à 30 min, aquagym ou vélo d'appartement, renforcement léger (élastiques). 4 à 5 fois par semaine.
- **Semaines 9 à 12 :** marche de 30 à 45 min, renforcement musculaire guidé en studio, natation. 5 fois par semaine dont 2 renforcements.
Bouger 2 à 3 minutes toutes les heures de position assise aide aussi à réguler la glycémie.
# Sommeil
- 7 à 8 h par nuit, horaires réguliers
- Pas d'écran 1 h avant le coucher
- Chambre fraîche et sombre
- Ronflements ou fatigue au réveil : en parler au médecin (apnée du sommeil)
# Stress
- Respiration lente : 5 min, 2 fois par jour
- Yoga doux ou étirements
- Marche en extérieur
- Identifier les moments où l'on mange par émotion
# Accompagnement
- Suivi psychologique recommandé si les compulsions alimentaires sont fréquentes.
- Mesures de composition corporelle régulières au studio (Biody Manager) pour suivre la masse grasse et la masse musculaire, pas seulement le poids.
- Un objectif réaliste : perdre 5 à 10 % du poids initial apporte déjà des bénéfices majeurs sur la santé.
> **Important.** Ce document est un cadre de bien-être et d'hygiène de vie. Il ne remplace pas un avis médical. Consultez votre médecin avant tout changement important d'alimentation ou d'activité, en particulier en cas de traitement en cours."""
q=lambda s:"'"+s.replace("'","''")+"'"
sql = "delete from public.resources where storage_path = 'HMT_Plan_Obesite.pdf';\ninsert into public.resources (title, category, summary, body, storage_path, lang, published, position) values (" + ", ".join([q("Plan alimentaire & mode de vie · Obésité"), q("Plans alimentaires"), q("Accompagnement des personnes en obésité avancée : une approche hormonale, progressive et durable."), q(body), q("HMT_Plan_Obesite.pdf"), "'all'", "true", "1"]) + ");\nselect title, category from public.resources order by category, position;"
open("/home/claude/hmt-coaching-app/supabase/resources_seed4.sql","w").write(sql)
print(json.dumps(sql))
