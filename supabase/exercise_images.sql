-- Une image par mouvement : le bucket, les deux colonnes, et qui peut y écrire.
--
-- À exécuter dans l'éditeur SQL Supabase, après les fichiers existants.
--
-- **Ce bucket est PUBLIC, et c'est le seul de l'app à l'être.** La différence avec
-- `avatars` et `meal-photos` n'est pas une question de rigueur, c'est une question
-- de nature : un visage et une assiette sont des données personnelles, l'illustration
-- d'un squat n'appartient à personne en particulier. Trois conséquences qui vont
-- toutes dans le bon sens :
--
--   1. La bibliothèque compte 93 mouvements. En privé, afficher la liste voudrait dire
--      signer 93 URL à chaque ouverture — un aller-retour, et des URL qui périment au
--      bout d'une heure.
--   2. Une URL publique se met en cache par le navigateur et par Cloudflare. Une URL
--      signée ne se met en cache nulle part, puisqu'elle change à chaque signature.
--      En studio, sur un réseau qui traîne, c'est la différence qui se voit.
--   3. Rien de ce qui est ici ne devient confidentiel plus tard. Si un jour une image
--      le devenait, c'est qu'elle n'avait rien à faire dans cette table.
--
-- Convention de chemin : `<id de l'exercice>/<horodatage>.jpg`. Pas d'identifiant de
-- personne dans le chemin, contrairement aux deux autres buckets : il n'y en a pas à
-- y mettre. C'est l'exercice qui porte l'image, pas celui qui l'a déposée.

begin;

---------------------------------------------------------------------------
-- 1. Où l'image est rangée
---------------------------------------------------------------------------
-- `image_credit` n'est pas décoratif et il n'est pas optionnel dans l'esprit : c'est
-- lui qui dit d'où vient l'image et à quel titre on a le droit de l'afficher. La
-- bibliothèque vidéo a déjà `video_credit` pour exactement cette raison — les vidéos
-- y sont cherchées sous licence Creative Commons, qui exige l'attribution. Une image
-- sans crédit est une image dont personne ne saura, dans six mois, si on pouvait la
-- mettre là.
alter table public.exercises add column if not exists image_path   text;
alter table public.exercises add column if not exists image_credit text;

grant insert (image_path, image_credit), update (image_path, image_credit)
  on public.exercises to authenticated;

---------------------------------------------------------------------------
-- 2. Le bucket
---------------------------------------------------------------------------
-- 2 Mo : l'app réduit à 1024 px de côté avant l'envoi, ce qui donne 150 à 400 ko.
-- La borne du serveur ne doit pas dépendre du client, mais elle n'a pas besoin
-- d'être large : une illustration de mouvement n'est pas une photo d'art.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('exercise-images', 'exercise-images', true, 2097152,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

---------------------------------------------------------------------------
-- 3. Qui dépose, qui retire
---------------------------------------------------------------------------
-- La lecture est publique par le bucket lui-même, il n'y a pas de politique de
-- lecture à écrire. L'écriture, elle, est au coach seul : la bibliothèque de
-- mouvements est son outil de travail, un client n'y ajoute rien.
drop policy if exists "exercise-images: depot" on storage.objects;
create policy "exercise-images: depot" on storage.objects for insert to authenticated
with check (bucket_id = 'exercise-images' and public.is_coach());

drop policy if exists "exercise-images: remplacement" on storage.objects;
create policy "exercise-images: remplacement" on storage.objects for update to authenticated
using (bucket_id = 'exercise-images' and public.is_coach());

drop policy if exists "exercise-images: retrait" on storage.objects;
create policy "exercise-images: retrait" on storage.objects for delete to authenticated
using (bucket_id = 'exercise-images' and public.is_coach());

---------------------------------------------------------------------------
-- 4. Vérification
---------------------------------------------------------------------------
select id, public, file_size_limit from storage.buckets where id = 'exercise-images';

select policyname, cmd from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'exercise-images:%'
order by policyname;

select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'exercises'
  and column_name in ('image_path', 'image_credit')
order by column_name;

-- Combien de mouvements ont déjà une image, et combien attendent.
select count(*) filter (where image_path is not null) as avec_image,
       count(*) filter (where image_path is null)     as sans_image,
       count(*)                                       as total
from public.exercises;

commit;
