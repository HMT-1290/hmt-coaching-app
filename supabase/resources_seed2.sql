delete from public.resources where storage_path in ('HMT_Alimentation_Dopamine.pdf', 'HMT_Alimentation_GABA.pdf');
insert into public.resources (title, category, summary, body, storage_path, lang, published, position) values ('Alimentation · Dopamine', 'Alimentation & neurotransmetteurs', 'Énergie, motivation et contrôle des envies. Profils : fatigue chronique, prise de poids, baisse de motivation.', '# Le rôle de la dopamine
La dopamine est le neurotransmetteur de l''énergie, de la motivation et de la récompense. Elle soutient la concentration, la vitalité et le métabolisme. Lorsqu''elle est basse, on recherche plus facilement des « boosts » rapides : sucre, caféine, grignotage.
# Signes qu''elle peut avoir besoin d''être soutenue
- Fatigue persistante, manque d''élan le matin
- Envies de sucre ou de caféine
- Difficulté à se motiver ou à se concentrer
- Prise de poids liée aux fringales
**Nutriments clés :** tyrosine et phénylalanine (précurseurs), fer, vitamines B6 et B9.
# À privilégier
- Œufs, volaille, viandes maigres
- Poissons et fruits de mer
- Fromage blanc, yaourt nature, ricotta
- Amandes, graines de courge et de sésame
- Avocat, banane, betterave
- Légumineuses, soja, tofu
- Cacao noir à plus de 70 %, thé vert
# À limiter
- Sucres raffinés et pâtisseries
- Alcool
- Excès de caféine
- Aliments ultra-transformés
- Repas sautés, surtout le petit-déjeuner
# Mode de vie
- Activité physique intense et courte (HIIT, renforcement) : stimule fortement la dopamine
- Se fixer de petits objectifs atteignables chaque jour
- Lumière naturelle le matin, 15 à 20 minutes
- Sommeil régulier de 7 à 8 h
- Limiter le défilement sur écran, qui épuise le circuit de récompense
# Journée type
- **Petit-déjeuner :** omelette de 2 à 3 œufs aux épinards, ½ avocat, 1 tranche de pain complet, thé vert (le pic de protéines du matin lance la production de dopamine)
- **Collation :** fromage blanc nature + une poignée d''amandes (énergie stable, pas de coup de barre)
- **Déjeuner :** poulet ou saumon, quinoa, légumes verts et betterave, huile d''olive (tyrosine et fer)
- **Collation :** 1 banane + 2 carrés de chocolat noir (plaisir maîtrisé, sans pic de sucre)
- **Dîner :** tofu ou poisson blanc, lentilles, légumes vapeur (repas léger, protéines végétales)
# Les règles de base
- Méthode de l''assiette : ½ légumes, ¼ protéines, ¼ féculents complets.
- Trois repas à heures régulières ; collations selon la faim réelle.
- 1,5 à 2 litres d''eau par jour, plus en cas d''entraînement.
- Manger lentement, sans écran.
> **Important.** Ce document est un cadre de bien-être et d''hygiène de vie inspiré de l''approche des neurotransmetteurs du Dr Eric Braverman. Il ne remplace pas un avis médical. En cas de pathologie, de traitement en cours (notamment antidépresseurs ou anxiolytiques) ou avant toute prise de compléments, consultez votre médecin.', 'HMT_Alimentation_Dopamine.pdf', 'all', true, 2);
insert into public.resources (title, category, summary, body, storage_path, lang, published, position) values ('Alimentation · GABA', 'Alimentation & neurotransmetteurs', 'Calme, gestion du stress et de l''anxiété. Profils : stress, anxiété, troubles du sommeil.', '# Le rôle du GABA
Le GABA est le frein naturel du cerveau. Il apaise, stabilise l''humeur et aide à lâcher prise. Quand il manque, on se sent tendu, agité, et l''on peut chercher à se calmer avec la nourriture.
# Signes qu''il peut avoir besoin d''être soutenu
- Anxiété, nervosité, ruminations
- Tensions musculaires, mâchoires serrées
- Difficulté à s''endormir
- Grignotage lié au stress
**Nutriments clés :** glutamine, magnésium, vitamine B6, glucides complexes.
# À privilégier
- Avoine, riz complet, sarrasin
- Lentilles, haricots, pois chiches
- Épinards, blettes, brocoli
- Banane, agrumes
- Amandes, noix de cajou, graines de courge
- Aliments fermentés : yaourt, kéfir, choucroute
- Thé vert (riche en L-théanine)
# À limiter
- Caféine, surtout après 14 h
- Alcool, qui perturbe le GABA
- Sucres rapides
- Repas pris dans la précipitation
# Mode de vie
- Respiration lente ou cohérence cardiaque : 5 minutes, 3 fois par jour
- Yoga, étirements, méditation
- Marche en nature
- Activité physique modérée, sans excès d''intensité le soir
- Rituel du coucher sans écran
# Journée type
- **Petit-déjeuner :** porridge d''avoine, banane, amandes, cannelle, thé vert (glucides complexes et magnésium)
- **Collation :** kéfir ou yaourt nature + noix de cajou (fermentés et magnésium)
- **Déjeuner :** poisson ou poulet, riz complet, épinards, brocoli (glutamine et vitamine B6)
- **Collation :** 1 orange + quelques graines de courge (pic de stress de fin d''après-midi)
- **Dîner :** dhal de lentilles, légumes verts, un peu de riz complet (repas apaisant, favorise l''endormissement)
- **Soirée :** infusion de camomille, mélisse ou passiflore (détente)
# Les règles de base
- Méthode de l''assiette : ½ légumes, ¼ protéines, ¼ féculents complets.
- Trois repas à heures régulières ; collations selon la faim réelle.
- 1,5 à 2 litres d''eau par jour, plus en cas d''entraînement.
- Manger lentement, sans écran.
> **Important.** Ce document est un cadre de bien-être et d''hygiène de vie inspiré de l''approche des neurotransmetteurs du Dr Eric Braverman. Il ne remplace pas un avis médical. En cas de pathologie, de traitement en cours (notamment antidépresseurs ou anxiolytiques) ou avant toute prise de compléments, consultez votre médecin.', 'HMT_Alimentation_GABA.pdf', 'all', true, 3);
select title, category, position from public.resources order by category, position;