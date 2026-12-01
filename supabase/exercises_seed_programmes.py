#!/usr/bin/env python3
"""Génère exercises_seed_programmes.sql à partir du catalogue ci-dessous.

Le catalogue couvre tous les exercices cités par les quatre programmes types du
vault (02-offres/programmes/). Le SQL produit n'insère que ce qui manque, en
comparant sur lower(trim(name_fr)) : aucune ligne existante n'est modifiée.

Usage :  python3 supabase/exercises_seed_programmes.py > supabase/exercises_seed_programmes.sql
"""

# (name_fr, name_en, category, equipment, cues)
CATALOGUE = [
    # --- Mobilité
    ("Respiration 90/90", "90/90 breathing", "Mobilité", "Tapis",
     "Dos au sol, hanches et genoux à 90°, pieds en appui. Inspiration par le nez, expiration longue, côtes qui descendent."),
    ("Cat-camel", "Cat-camel", "Mobilité", "Tapis",
     "À quatre pattes. Enrouler puis dérouler la colonne vertèbre par vertèbre, sans forcer aux extrémités."),
    ("Ouverture thoracique bras tendu", "Open book thoracic rotation", "Mobilité", "Tapis",
     "Sur le côté, genou du dessus posé sur un support. Ouvrir le bras vers l'arrière en suivant la main du regard, bassin immobile."),
    ("Rotation 90/90 assis", "Seated 90/90 hip rotation", "Mobilité", "Tapis",
     "Assis, jambes en Z. Passer d'un côté à l'autre sans s'aider des mains quand c'est possible."),
    ("Étirement fléchisseur de hanche à genoux", "Kneeling hip flexor stretch", "Mobilité", "Tapis",
     "Fente à genoux, bassin en rétroversion avant d'avancer. Chercher la tension dans l'aine, pas dans le bas du dos."),
    ("Mobilité cheville genou au mur", "Knee-to-wall ankle mobilisation", "Mobilité", "Mur",
     "Pied à quelques centimètres du mur, genou vers le mur sans décoller le talon."),
    ("Glissé mural omoplates", "Wall slide", "Mobilité", "Mur",
     "Avant-bras au mur, monter en gardant le contact. Côtes basses, pas de cambrure compensatoire."),
    ("Dislocation d'épaule à l'élastique", "Band shoulder dislocate", "Mobilité", "Élastique",
     "Élastique large, bras tendus, passage lent de l'avant vers l'arrière. Élargir la prise si ça accroche."),
    ("Squat profond tenu", "Deep squat hold", "Mobilité", "Poids du corps",
     "Position basse tenue, talons au sol, coudes contre l'intérieur des genoux. Respirer dans la position."),
    ("Chien tête en bas à genoux", "Kneeling down dog", "Mobilité", "Tapis",
     "Hanches vers l'arrière et vers le haut, dos long. Garder les genoux fléchis plutôt que d'arrondir le dos."),
    ("Fente en rotation", "World's greatest stretch", "Mobilité", "Poids du corps",
     "Fente avant main au sol, puis rotation du buste bras au ciel. Un passage lent valant mieux que trois rapides."),

    # --- Activation
    ("Pont fessier au sol", "Glute bridge", "Activation", "Tapis",
     "Pieds à plat, expiration en montant, bassin terminé par les fessiers et non par la cambrure."),
    ("Pont fessier unilatéral", "Single-leg glute bridge", "Activation", "Tapis",
     "Une jambe au sol, l'autre fléchie au-dessus. Bassin de niveau d'un côté à l'autre."),
    ("Coquille à l'élastique", "Band clamshell", "Activation", "Élastique",
     "Sur le côté, élastique au-dessus des genoux. Ouvrir le genou sans rouler le bassin vers l'arrière."),
    ("Abduction de hanche debout à l'élastique", "Standing band hip abduction", "Activation", "Élastique",
     "Debout, appui léger d'une main. Ouvrir la jambe sur le côté, buste immobile."),
    ("Marche latérale à l'élastique", "Band lateral walk", "Activation", "Élastique",
     "Élastique aux chevilles ou au-dessus des genoux, demi-squat tenu, pas latéraux sans que les genoux rentrent."),
    ("Rétraction d'omoplates à l'élastique", "Band scapular retraction", "Activation", "Élastique",
     "Bras tendus, serrer les omoplates sans hausser les épaules. Deux secondes tenues en fin de course."),
    ("Oiseau-chien", "Bird dog", "Activation", "Tapis",
     "À quatre pattes, bras et jambe opposés tendus. Bassin qui ne bascule pas, un verre d'eau tiendrait sur le bas du dos."),
    ("Dead bug", "Dead bug", "Activation", "Tapis",
     "Dos au sol, lombaire en contact permanent. Descendre bras et jambe opposés sans décoller le bas du dos."),
    ("Élévation de mollet debout", "Standing calf raise", "Activation", "Poids du corps",
     "Montée complète sur la pointe, deux secondes de descente contrôlée."),

    # --- Membres inférieurs, dominante genou
    ("Squat au poids du corps", "Bodyweight squat", "Membres inférieurs", "Poids du corps",
     "Pieds largeur de bassin, descente jusqu'où l'amplitude est propre. Genoux dans l'axe des pieds."),
    ("Squat gobelet", "Goblet squat", "Membres inférieurs", "Kettlebell",
     "Poids tenu contre la poitrine, coudes rentrés, buste gréé. C'est le squat de référence du studio."),
    ("Squat barre devant", "Front squat", "Membres inférieurs", "Barre",
     "Barre en appui sur les deltoïdes avant, coudes hauts. Buste plus vertical qu'en squat dos."),
    ("Squat barre dos", "Back squat", "Membres inférieurs", "Barre",
     "Barre en position basse ou haute selon la mobilité d'épaule. Descente contrôlée, pas de rebond en bas."),
    ("Squat à la boîte", "Box squat", "Membres inférieurs", "Barre",
     "Boîte réglée à la profondeur tolérée. Effleurer la boîte sans s'y asseoir ni relâcher le gainage."),
    ("Squat mural tenu", "Wall sit", "Membres inférieurs", "Mur",
     "Dos au mur, cuisses parallèles au sol si l'amplitude le permet. Isométrie, respiration continue."),
    ("Presse à cuisses", "Leg press", "Membres inférieurs", "Machine",
     "Amplitude réglée avant la charge. Bas du dos qui reste en contact avec le dossier."),
    ("Extension de genou à la machine", "Leg extension", "Membres inférieurs", "Machine",
     "Montée complète, une seconde tenue en haut, descente contrôlée."),
    ("Fente avant", "Forward lunge", "Membres inférieurs", "Poids du corps",
     "Pas en avant, genou arrière vers le sol. Buste droit, pas de chute du bassin sur le côté."),
    ("Fente arrière avec haltères", "Reverse lunge with dumbbells", "Membres inférieurs", "Haltères",
     "Pas en arrière plutôt qu'en avant : plus doux pour le genou avant. Appui du pied avant complet."),
    ("Fente bulgare", "Bulgarian split squat", "Membres inférieurs", "Haltères",
     "Pied arrière sur un banc, buste légèrement penché pour charger la hanche. Bassin de niveau."),
    ("Montée sur banc", "Step-up", "Membres inférieurs", "Haltères",
     "Hauteur de banc réglée avant la charge. Montée sans pousser avec la jambe restée au sol."),
    ("Split squat tenu", "Split squat hold", "Membres inférieurs", "Poids du corps",
     "Position basse de fente tenue. Isométrie en fin d'amplitude, respiration continue."),

    # --- Chaîne postérieure, dominante hanche
    ("Soulevé de terre roumain avec haltères", "Dumbbell Romanian deadlift", "Chaîne postérieure", "Haltères",
     "Hanches vers l'arrière, dos long, haltères qui longent les cuisses. S'arrêter où le dos commence à s'arrondir."),
    ("Soulevé de terre roumain à la barre", "Barbell Romanian deadlift", "Chaîne postérieure", "Barre",
     "Même consigne qu'aux haltères, barre au contact des jambes tout du long."),
    ("Soulevé de terre barre", "Deadlift", "Chaîne postérieure", "Barre",
     "Barre au-dessus du milieu du pied, gainage pris avant le décollage. Pas de traction du bas du dos."),
    ("Soulevé de terre sumo", "Sumo deadlift", "Chaîne postérieure", "Barre",
     "Appuis larges, pointes légèrement ouvertes, buste plus vertical. Souvent mieux toléré en cas d'historique lombaire."),
    ("Soulevé de terre une jambe", "Single-leg deadlift", "Chaîne postérieure", "Haltères",
     "Appui d'une main au mur si l'équilibre manque, avant toute baisse de charge. Bassin de niveau."),
    ("Hip thrust barre", "Barbell hip thrust", "Chaîne postérieure", "Barre",
     "Omoplates sur le banc, menton rentré, fin de course par les fessiers. Expiration pendant la montée."),
    ("Good morning", "Good morning", "Chaîne postérieure", "Barre",
     "Charge légère et amplitude modeste au départ. Mouvement de hanche, pas de flexion lombaire."),
    ("Balancier kettlebell", "Kettlebell swing", "Chaîne postérieure", "Kettlebell",
     "Mouvement de hanche, pas de squat. Expiration sèche en haut, kettlebell qui ne dépasse pas les épaules."),
    ("Flexion de jambes à la machine", "Leg curl", "Chaîne postérieure", "Machine",
     "Amplitude complète, descente en trois secondes."),
    ("Extension lombaire sur banc", "Back extension", "Chaîne postérieure", "Banc",
     "Monter jusqu'à l'alignement, pas au-delà. Mouvement de hanche d'abord."),
    ("Nordic curl assisté", "Assisted nordic curl", "Chaîne postérieure", "Tapis",
     "Descente freinée le plus longtemps possible, mains prêtes à rattraper. Deux à trois secondes suffisent au départ."),

    # --- Haut du corps, poussée
    ("Développé couché barre", "Barbell bench press", "Haut du corps", "Barre",
     "Omoplates serrées, pieds ancrés, barre au niveau du bas des pectoraux. Pareur présent au bloc 3."),
    ("Développé couché haltères", "Dumbbell bench press", "Haut du corps", "Haltères",
     "Prise neutre si l'épaule gêne. Descente jusqu'où l'épaule reste stable."),
    ("Développé incliné haltères", "Incline dumbbell press", "Haut du corps", "Haltères",
     "Banc à 30°. Coudes à 45° du buste, pas écartés à 90°."),
    ("Pompes", "Push-up", "Haut du corps", "Poids du corps",
     "Corps gréé d'un bloc, coudes à 45°. Mieux vaut cinq pompes propres que douze affaissées."),
    ("Pompes mains surélevées", "Incline push-up", "Haut du corps", "Banc",
     "Mains sur un banc. Régression de référence des pompes : on baisse la hauteur à mesure que ça progresse."),
    ("Développé militaire haltères", "Dumbbell overhead press", "Haut du corps", "Haltères",
     "Côtes basses, pas de cambrure pour finir le mouvement. Version assise dossier redressé si la lombaire gêne."),
    ("Développé militaire barre", "Barbell overhead press", "Haut du corps", "Barre",
     "Gainage pris avant de pousser, tête qui passe sous la barre en haut. Le mouvement le plus exposé pour l'épaule."),
    ("Développé à la poulie en position debout", "Standing cable press", "Haut du corps", "Poulie",
     "Appuis stables, poussée horizontale, bassin qui ne tourne pas."),
    ("Écarté aux haltères", "Dumbbell fly", "Haut du corps", "Haltères",
     "Coudes légèrement fléchis et fixes. Amplitude limitée par la stabilité d'épaule."),
    ("Extension triceps à la poulie", "Cable triceps extension", "Haut du corps", "Poulie",
     "Coudes au corps, extension complète sans balancier du buste."),
    ("Dips sur banc", "Bench dip", "Haut du corps", "Banc",
     "Descente jusqu'à l'horizontale du bras, pas plus bas. À retirer à la première gêne d'épaule."),

    # --- Haut du corps, tirage
    ("Tirage vertical à la poulie haute", "Lat pulldown", "Haut du corps", "Poulie",
     "Barre vers le haut des pectoraux, omoplates qui descendent avant que les coudes tirent."),
    ("Traction assistée à l'élastique", "Band-assisted pull-up", "Haut du corps", "Élastique",
     "Élastique sous les genoux ou les pieds. Amplitude complète dès la première répétition."),
    ("Rowing haltère un bras", "One-arm dumbbell row", "Haut du corps", "Haltères",
     "Appui d'une main sur le banc, dos long, tirage vers la hanche. Pas de rotation du buste."),
    ("Rowing barre penché", "Bent-over barbell row", "Haut du corps", "Barre",
     "Buste autour de 45°, dos gréé. Charge réduite dès que le dos s'arrondit."),
    ("Tirage horizontal à la poulie basse", "Seated cable row", "Haut du corps", "Poulie",
     "Buste quasi immobile, tirage vers le nombril, deux secondes de retour."),
    ("Rowing inversé", "Inverted row", "Haut du corps", "Barre",
     "Barre réglée haut pour commencer, corps gréé d'un bloc. Hauteur baissée à mesure que ça progresse."),
    ("Face pull à la poulie", "Cable face pull", "Haut du corps", "Poulie",
     "Corde à hauteur de visage, coudes hauts, rotation externe en fin de course. L'assurance de l'épaule."),
    ("Oiseau aux haltères", "Dumbbell rear delt raise", "Haut du corps", "Haltères",
     "Buste penché, charge légère, pas d'élan. Deux secondes de descente."),
    ("Élévation latérale aux haltères", "Dumbbell lateral raise", "Haut du corps", "Haltères",
     "Monter jusqu'à l'horizontale, épaules basses, pas de balancier."),
    ("Curl biceps aux haltères", "Dumbbell biceps curl", "Haut du corps", "Haltères",
     "Coudes fixes au corps, descente complète et contrôlée."),

    # --- Gainage
    ("Planche ventrale", "Front plank", "Gainage", "Tapis",
     "Bassin en rétroversion légère, fessiers serrés. Dix secondes dures valent mieux qu'une minute affaissée."),
    ("Planche latérale", "Side plank", "Gainage", "Tapis",
     "Appui coude et pied, hanche haute. Version genou au sol si la hanche descend."),
    ("Pallof press à l'élastique", "Band Pallof press", "Gainage", "Élastique",
     "Résister à la rotation : le buste ne bouge pas, seuls les bras s'allongent."),
    ("Portage valise", "Suitcase carry", "Gainage", "Haltères",
     "Une seule charge, épaules de niveau, pas d'inclinaison du buste. Le gainage le plus utile au quotidien."),
    ("Marche du fermier", "Farmer's walk", "Gainage", "Haltères",
     "Deux charges, pas réguliers, épaules basses. Charge axiale utile pour l'os."),
    ("Roulette abdominale", "Ab wheel rollout", "Gainage", "Roulette",
     "Amplitude limitée à ce que la lombaire tient sans cambrer. Depuis les genoux."),
    ("Relevé de jambes suspendu", "Hanging leg raise", "Gainage", "Barre de traction",
     "Genoux fléchis au départ. Bassin qui s'enroule, pas seulement les jambes qui montent."),
    ("Hollow hold", "Hollow hold", "Gainage", "Tapis",
     "Lombaire au sol en permanence. Jambes remontées si le bas du dos décolle."),

    # --- Puissance
    ("Saut vertical", "Countermovement jump", "Puissance", "Poids du corps",
     "La réception compte plus que la hauteur : pieds à plat, genoux dans l'axe, amorti par les hanches."),
    ("Saut sur boîte", "Box jump", "Puissance", "Boîte",
     "Monter sur la boîte, redescendre en marchant. Hauteur choisie pour une réception propre."),
    ("Saut en contrebas", "Drop jump", "Puissance", "Boîte",
     "Boîte basse, contact au sol bref. Exercice du bloc 3 seulement, et seulement si le bilan l'autorise."),
    ("Lancer de medicine ball au mur", "Medicine ball wall throw", "Puissance", "Medicine ball",
     "Lancer avec l'intention, pas avec la charge. Ballon léger, geste rapide."),
    ("Lancer de medicine ball par-dessus l'épaule", "Medicine ball rotational throw", "Puissance", "Medicine ball",
     "Rotation menée par les hanches, bras qui suivent."),
    ("Épaulé-jeté haltère", "Dumbbell clean and press", "Puissance", "Haltères",
     "Extension de hanche explosive, réception coude sous l'haltère. Charge modérée, technique d'abord."),
    ("Sprint en côte", "Hill sprint", "Puissance", "Extérieur",
     "Pente modérée, 20 mètres, récupération complète entre les répétitions. Plus sûr qu'un sprint sur le plat."),

    # --- Agilité
    ("Échelle de rythme", "Agility ladder", "Agilité", "Échelle",
     "Fréquence d'appui plutôt que vitesse de déplacement. Deux passages par série."),
    ("Course en navette 5-10-5", "5-10-5 shuttle run", "Agilité", "Plots",
     "Changement de direction sur un appui franc, genou dans l'axe. Récupération complète."),
    ("Déplacement latéral entre plots", "Lateral shuffle", "Agilité", "Plots",
     "Demi-squat tenu, pas chassés, pieds qui ne se croisent pas."),

    # --- Capacité aérobie
    ("Marche rapide", "Brisk walking", "Capacité aérobie", "Extérieur",
     "Allure où la conversation reste possible mais hachée. La base de la dépense quotidienne."),
    ("Vélo d'appartement", "Stationary bike", "Capacité aérobie", "Vélo",
     "Hauteur de selle réglée avant de commencer. Articulation ménagée, utile en reprise."),
    ("Rameur", "Rowing machine", "Capacité aérobie", "Rameur",
     "Jambes, puis buste, puis bras. Retour dans l'ordre inverse, dos jamais arrondi sous tension."),
    ("Tapis de course en pente", "Incline treadmill walk", "Capacité aérobie", "Tapis de course",
     "Marche en forte pente sans se tenir aux barres. Remplace la course chez le client au genou sensible."),
    ("Elliptique", "Elliptical", "Capacité aérobie", "Elliptique",
     "Option sans impact quand la cheville ou le genou ne tolère pas la marche en pente."),
    ("Saut à la corde", "Jump rope", "Capacité aérobie", "Corde à sauter",
     "Sauts bas, contacts brefs. Premier filtre d'impact avant tout travail de saut."),
    ("Poussée de traîneau", "Sled push", "Capacité aérobie", "Traîneau",
     "Buste penché, poussée continue. Conditionnement sans impact ni excentrique."),
    ("Battle rope", "Battle rope", "Capacité aérobie", "Corde ondulatoire",
     "Demi-squat tenu, cadence constante sur toute la durée de l'intervalle."),
    ("Burpee", "Burpee", "Capacité aérobie", "Poids du corps",
     "À retirer dès que la technique se dégrade. Peu adapté au client au poignet ou à l'épaule sensible."),
    ("Mountain climber", "Mountain climber", "Capacité aérobie", "Tapis",
     "Bassin bas et stable, pas de rebond lombaire. Cadence réduite plutôt que gainage perdu."),
]


def sql_str(value):
    if value is None:
        return "null"
    return "'" + value.replace("'", "''") + "'"


def main():
    print("-- Catalogue d'exercices des quatre programmes types HMT")
    print("-- Généré par supabase/exercises_seed_programmes.py. Ne pas éditer à la main.")
    print("-- Source : ~/HMT-Brain/02-offres/programmes/")
    print("--")
    print("-- Idempotent : n'insère que les exercices absents, comparés sur lower(trim(name_fr)).")
    print("-- Aucune ligne existante n'est modifiée, aucune n'est supprimée.")
    print("-- À exécuter dans le SQL Editor de Supabase, connecté en coach.")
    print()
    print("begin;")
    print()
    print("create temporary table _seed_exercises (")
    print("  name_fr text,")
    print("  name_en text,")
    print("  category text,")
    print("  equipment text,")
    print("  cues text")
    print(") on commit drop;")
    print()
    print("insert into _seed_exercises (name_fr, name_en, category, equipment, cues) values")
    rows = []
    for name_fr, name_en, category, equipment, cues in CATALOGUE:
        rows.append(
            "  ({}, {}, {}, {}, {})".format(
                sql_str(name_fr), sql_str(name_en), sql_str(category), sql_str(equipment), sql_str(cues)
            )
        )
    print(",\n".join(rows) + ";")
    print()
    print("insert into public.exercises (name_fr, name_en, category, equipment, cues)")
    print("select s.name_fr, s.name_en, s.category, s.equipment, s.cues")
    print("from _seed_exercises s")
    print("where not exists (")
    print("  select 1 from public.exercises e")
    print("  where lower(trim(e.name_fr)) = lower(trim(s.name_fr))")
    print(");")
    print()
    print("-- Compte-rendu : ce qui vient d'être ajouté, et le total du catalogue.")
    print("select")
    print("  (select count(*) from _seed_exercises) as exercices_du_seed,")
    print("  (select count(*) from public.exercises) as total_catalogue_apres;")
    print()
    print("commit;")
    print()
    print("-- Exercices du seed qui n'ont pas encore de vidéo, à remplir depuis l'onglet Exercices :")
    print("-- select name_fr, category from public.exercises where youtube_id is null order by category, name_fr;")


if __name__ == "__main__":
    main()
