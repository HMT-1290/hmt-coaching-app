import json, importlib.util
spec = importlib.util.spec_from_file_location("s1", "/home/claude/hmt-coaching-app/supabase/resources_seed.py")
src = open("/home/claude/hmt-coaching-app/supabase/resources_seed.py").read().split("R = [")[0]
ns = {}; exec(src, ns)
body = """# Pourquoi ces plantes ?
L'acétylcholine soutient la mémoire, la vitesse de pensée et la concentration. Les plantes associées agissent sur la circulation cérébrale et la vigilance. Elles se prennent plutôt le matin ou avant un effort intellectuel.
# En résumé
- **Romarin** (Salvia rosmarinus) : plante traditionnelle de la mémoire et de la clarté d'esprit ; tonique et antioxydante, elle soutient aussi la digestion. Le matin ou en milieu de journée, 1 à 2 tasses par jour.
- **Sauge officinale** (Salvia officinalis) : utilisée pour la mémoire et la concentration, et appréciée aux changements hormonaux de la femme. 1 tasse par jour, en cures courtes (2 à 3 semaines) avec des pauses.
- **Ginkgo** (Ginkgo biloba) : favorise la circulation sanguine, notamment cérébrale. Le matin, en cure de plusieurs semaines. Plutôt en extrait standardisé, sur conseil d'un pharmacien : la tisane de feuilles est peu efficace et non recommandée.
- **Menthe poivrée** (Mentha × piperita) : rafraîchit l'esprit et améliore la vigilance ; facilite aussi la digestion. Pendant le travail intellectuel, 1 à 3 tasses par jour.
# Précautions
- **Romarin :** déconseillé à doses élevées pendant la grossesse, en cas d'épilepsie ou de calculs biliaires. En infusion normale, bien toléré.
- **Sauge officinale :** contient de la thuyone : pas d'usage prolongé ni de fortes doses. Déconseillée pendant la grossesse et l'allaitement, en cas d'épilepsie ou d'antécédent de cancer hormonodépendant.
- **Ginkgo :** interactions importantes : anticoagulants, antiagrégants (aspirine), anti-inflammatoires. Arrêter avant une chirurgie. Déconseillé en cas d'épilepsie et de grossesse.
- **Menthe poivrée :** peut aggraver le reflux gastro-œsophagien. Déconseillée chez le jeune enfant.
# La tisane HMT « Esprit clair »
- 1 part de romarin
- 1 part de menthe poivrée
- ½ part de sauge (en cure courte)
**Préparation :** 1 c. à soupe rase du mélange pour 250 ml d'eau frémissante, 8 minutes à couvert. Une tasse le matin ou avant une séance de travail.
# Le rituel
- La boire en début de séance de travail ou d'apprentissage.
- Associer à un petit-déjeuner riche en choline (œufs) et en oméga-3 (noix).
- Faire des pauses toutes les 60 à 90 minutes.
""" + ns["TISANE"] + "\n" + ns["DISCLAIMER_PLANTES"]
q=lambda s:"'"+s.replace("'","''")+"'"
sql = "delete from public.resources where storage_path = 'HMT_Plantes_Acetylcholine.pdf';\ninsert into public.resources (title, category, summary, body, storage_path, lang, published, position) values (" + ", ".join([q("Plantes & tisanes · Acétylcholine"), q("Plantes & tisanes"), q("Plantes de la mémoire, de la concentration et de la clarté d'esprit, plutôt le matin ou avant un effort intellectuel."), q(body), q("HMT_Plantes_Acetylcholine.pdf"), "'all'", "true", "0"]) + ");\nselect title, position from public.resources order by category, position;"
open("resources_seed3.sql","w").write(sql)
print(json.dumps(sql))
