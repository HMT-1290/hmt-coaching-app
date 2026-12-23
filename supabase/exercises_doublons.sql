-- Ménage des 8 paires de fiches en double de la bibliothèque de mouvements.
--
-- Vérifié dans la base réelle le 23.12 : la bibliothèque contient 141 mouvements,
-- dont 8 paires qui décrivent le même geste sous deux noms. Sans ce ménage, chaque
-- illustration se pose deux fois — c'était déjà le cas de la paire 7, qui portait
-- deux images du même tirage.
--
-- Fiche GARDÉE : celle que les modèles de programme utilisent. Ces modèles se
-- régénèrent depuis `program_templates_seed.py`, donc ils réécriront toujours ce
-- nom-là ; garder l'autre, c'est recréer le doublon au prochain passage.
--
-- Avant de lancer ce fichier, deux images sont à retirer DANS L'APP (écran
-- Bibliothèque, bouton « Retirer l'image ») sur les fiches « Tirage vertical » et
-- « Pompes inclinées ». La base ne sait pas effacer le fichier dans le bucket :
-- supprimer la ligne ici laisserait deux fichiers orphelins que plus personne
-- n'irait chercher. Le garde-fou du § 3 refuse d'exécuter tant que ce n'est pas fait.
--
-- Rien n'est détruit avant que les séances assignées aient changé de fiche :
-- l'historique des séries enregistrées suit, puisqu'il est accroché à la ligne de
-- séance et non à l'exercice.

begin;

-- ---------------------------------------------------------------------------
-- § 1  Garde-fou d'entrée : les 16 fiches doivent exister, sous ces noms exacts.
-- ---------------------------------------------------------------------------
do $$
declare n int;
begin
  select count(*) into n from public.exercises where name_fr in (
    'Bird dog','Oiseau-chien',
    'Pont fessier','Pont fessier au sol',
    'Squat gobelet','Squat goblet',
    'Pompes inclinées','Pompes mains surélevées',
    'Corde à sauter','Saut à la corde',
    'Balancier kettlebell','Kettlebell swing',
    'Tirage vertical','Tirage vertical à la poulie haute',
    'Gainage latéral','Planche latérale'
  );
  if n <> 16 then
    raise exception 'Attendu 16 fiches, trouvé %. Un nom a changé : ne rien supprimer avant de relire la liste.', n;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- § 2  La vidéo de « Squat goblet » passe sur la fiche gardée.
--      C'est la seule vidéo YouTube des 16, et elle est du mauvais côté.
-- ---------------------------------------------------------------------------
update public.exercises c
   set youtube_id = s.youtube_id
  from public.exercises s
 where c.name_fr = 'Squat gobelet'
   and s.name_fr = 'Squat goblet'
   and s.youtube_id is not null
   and c.youtube_id is null;

-- ---------------------------------------------------------------------------
-- § 3  Les séances assignées changent de fiche (paires 3, 4 et 6).
--      Vérifié : pas de contrainte d'unicité sur (workout_id, exercise_id), et
--      aucune séance ne contient déjà les deux fiches d'une paire. Le transfert
--      ne peut donc pas buter.
-- ---------------------------------------------------------------------------
update public.workout_exercises we
   set exercise_id = c.id
  from public.exercises s, public.exercises c
 where we.exercise_id = s.id
   and (s.name_fr, c.name_fr) in (
     ('Squat goblet',       'Squat gobelet'),
     ('Pompes inclinées',   'Pompes mains surélevées'),
     ('Kettlebell swing',   'Balancier kettlebell')
   );

-- ---------------------------------------------------------------------------
-- § 4  Garde-fou de sortie : plus rien ne doit pointer sur les 8 fiches à
--      supprimer, et aucune ne doit encore porter d'image.
-- ---------------------------------------------------------------------------
do $$
declare
  v_seances int; v_modeles int; v_images text;
begin
  select count(*) into v_seances
    from public.workout_exercises we
    join public.exercises e on e.id = we.exercise_id
   where e.name_fr in ('Bird dog','Pont fessier','Squat goblet','Pompes inclinées',
                       'Corde à sauter','Kettlebell swing','Tirage vertical','Gainage latéral');
  if v_seances > 0 then
    raise exception 'Il reste % séance(s) assignée(s) sur une fiche à supprimer. Le transfert du § 3 n''a pas tout pris.', v_seances;
  end if;

  select count(*) into v_modeles
    from public.template_items ti
    join public.exercises e on e.id = ti.exercise_id
   where e.name_fr in ('Bird dog','Pont fessier','Squat goblet','Pompes inclinées',
                       'Corde à sauter','Kettlebell swing','Tirage vertical','Gainage latéral');
  if v_modeles > 0 then
    raise exception 'Une fiche à supprimer est utilisée par % ligne(s) de modèle. Relire quelle fiche garder.', v_modeles;
  end if;

  select string_agg(name_fr, ', ') into v_images
    from public.exercises
   where name_fr in ('Bird dog','Pont fessier','Squat goblet','Pompes inclinées',
                     'Corde à sauter','Kettlebell swing','Tirage vertical','Gainage latéral')
     and image_path is not null;
  if v_images is not null then
    raise exception 'Retirer d''abord l''image de : %. Dans l''app, écran Bibliothèque, bouton « Retirer l''image » — sinon le fichier reste orphelin dans le bucket.', v_images;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- § 5  Suppression des 8 fiches en double.
-- ---------------------------------------------------------------------------
delete from public.exercises
 where name_fr in ('Bird dog','Pont fessier','Squat goblet','Pompes inclinées',
                   'Corde à sauter','Kettlebell swing','Tirage vertical','Gainage latéral');

-- ---------------------------------------------------------------------------
-- § 6  Contrôle. Ne jamais appeler ici une fonction qui lit `auth.uid()` : il est
--      NUL dans l'éditeur SQL, la fonction lève, et comme tout ce fichier est dans
--      une transaction, l'erreur annulerait l'installation entière. Vécu le 22.12.
-- ---------------------------------------------------------------------------
select
  (select count(*) from public.exercises)                                   as mouvements_restants,
  (select count(*) from public.exercises where image_path is not null)       as avec_image,
  (select count(*) from public.exercises where youtube_id is not null)       as avec_video,
  (select count(*) from public.exercises e
     where exists (select 1 from public.exercises d
                    where d.id <> e.id and d.name_en = e.name_en and d.name_en is not null)
  )                                                                          as fiches_partageant_un_nom_anglais;

commit;
