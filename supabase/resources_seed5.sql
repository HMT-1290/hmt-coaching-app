delete from public.resources where storage_path = 'HMT_Alimentation_Serotonine.pdf';
insert into public.resources (title, category, summary, body, storage_path, lang, published, position) values ('Alimentation · Sérotonine', 'Alimentation & neurotransmetteurs', 'Humeur, sommeil et satiété. Profils : prise de poids émotionnelle, humeur, sommeil.', '# Le rôle de la sérotonine
La sérotonine régule l''humeur, le sommeil et la sensation de satiété. Elle est la précurseure de la mélatonine, l''hormone du sommeil. Un manque peut favoriser les envies de sucré en fin de journée et la prise de poids émotionnelle.
# Signes qu''elle peut avoir besoin d''être soutenue
- Humeur basse, irritabilité
- Envies de sucré ou de féculents le soir
- Sommeil léger ou réveils nocturnes
- Manger par émotion
**Nutriments clés :** tryptophane, glucides complexes, oméga-3, vitamine D, magnésium.
# À privilégier
- Dinde, poulet, œufs
- Fromage, yaourt, lait
- Graines de courge, de sésame et de tournesol
- Banane, ananas, kiwi
- Avoine, patate douce, riz complet
- Poissons gras
- Chocolat noir
# À limiter
- Sucres rapides (pic puis chute de l''humeur)
- Alcool
- Caféine en excès
- Dîners trop pauvres en glucides
# Mode de vie
- Lumière du jour : 30 minutes à l''extérieur chaque jour
- Activité d''endurance douce : marche rapide, vélo, natation
- Horaires de sommeil réguliers
- Liens sociaux et activités plaisantes
- Vitamine D en hiver : en parler à son médecin
# Journée type
- **Petit-déjeuner :** œufs brouillés, pain complet, kiwi, thé ou café (tryptophane et vitamine C)
- **Collation :** une poignée de graines de courge (tryptophane et magnésium)
- **Déjeuner :** dinde ou saumon, légumes, quinoa (protéines et oméga-3)
- **Collation :** yaourt nature + ananas (contre les envies de sucré)
- **Dîner :** poulet ou poisson blanc, patate douce, légumes vapeur (les glucides du soir aident le tryptophane à atteindre le cerveau)
- **Soirée :** lait chaud ou infusion de camomille (favorise la mélatonine)
# Les règles de base
- Méthode de l''assiette : ½ légumes, ¼ protéines, ¼ féculents complets.
- Trois repas à heures régulières ; collations selon la faim réelle.
- 1,5 à 2 litres d''eau par jour, plus en cas d''entraînement.
- Manger lentement, sans écran.
> **Important.** Ce document est un cadre de bien-être et d''hygiène de vie inspiré de l''approche des neurotransmetteurs du Dr Eric Braverman. Il ne remplace pas un avis médical. En cas de pathologie, de traitement en cours (notamment antidépresseurs ou anxiolytiques) ou avant toute prise de compléments, consultez votre médecin.', 'HMT_Alimentation_Serotonine.pdf', 'all', true, 4);
select title, category, count(*) over (partition by title) as copies from public.resources order by category, position;