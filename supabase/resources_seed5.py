import json
ns={}; exec(open("resources_seed2.py").read().split("R = [")[0], ns)
body = """# Le rôle de la sérotonine
La sérotonine régule l'humeur, le sommeil et la sensation de satiété. Elle est la précurseure de la mélatonine, l'hormone du sommeil. Un manque peut favoriser les envies de sucré en fin de journée et la prise de poids émotionnelle.
# Signes qu'elle peut avoir besoin d'être soutenue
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
- Sucres rapides (pic puis chute de l'humeur)
- Alcool
- Caféine en excès
- Dîners trop pauvres en glucides
# Mode de vie
- Lumière du jour : 30 minutes à l'extérieur chaque jour
- Activité d'endurance douce : marche rapide, vélo, natation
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
""" + ns["BASE"] + ns["DISC"]
q=lambda s:"'"+s.replace("'","''")+"'"
sql = "delete from public.resources where storage_path = 'HMT_Alimentation_Serotonine.pdf';\ninsert into public.resources (title, category, summary, body, storage_path, lang, published, position) values (" + ", ".join([q("Alimentation · Sérotonine"), q("Alimentation & neurotransmetteurs"), q("Humeur, sommeil et satiété. Profils : prise de poids émotionnelle, humeur, sommeil."), q(body), q("HMT_Alimentation_Serotonine.pdf"), "'all'", "true", "4"]) + ");\nselect title, category, count(*) over (partition by title) as copies from public.resources order by category, position;"
open("resources_seed5.sql","w").write(sql)
print(json.dumps(sql))
