-- Photos de profil : une colonne sur profiles, un bucket privé, et qui voit quoi.
--
-- À exécuter dans l'éditeur SQL Supabase, après les fichiers existants.
--
-- Le bucket est PRIVÉ, et ce n'est pas négociable : un visage est une donnée
-- personnelle. Dans un bucket public, l'URL d'une photo reste valable pour
-- quiconque la possède, indéfiniment, même après la suppression du compte.
-- Ici chaque affichage passe par une URL signée d'une heure.
--
-- Convention de chemin : `<id du profil>/<horodatage>.<ext>`. Le premier dossier
-- EST l'identifiant du propriétaire, et toutes les politiques ci-dessous s'y
-- adossent. Ne pas poser de fichier à la racine du bucket : il serait invisible
-- de tous, y compris du coach.

---------------------------------------------------------------------------
-- 1. Où le chemin est rangé
---------------------------------------------------------------------------
alter table public.profiles add column if not exists avatar_path text;

---------------------------------------------------------------------------
-- 2. Le bucket
---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

---------------------------------------------------------------------------
-- 3. Qui voit quelle photo
---------------------------------------------------------------------------
-- Le coach voit toutes les photos. Un client voit la sienne, et celle du coach,
-- parce qu'elle s'affiche dans sa messagerie. Il ne voit aucune autre : les
-- clients ne se connaissent pas entre eux dans cette app.
drop policy if exists "avatars: lecture" on storage.objects;
create policy "avatars: lecture" on storage.objects for select to authenticated
using (
  bucket_id = 'avatars'
  and (
    public.is_coach()
    or (storage.foldername(name))[1] = auth.uid()::text
    or (storage.foldername(name))[1] in (select id::text from public.profiles where role = 'coach')
  )
);

-- Dépôt : chacun dans son dossier, et le coach partout. Eric prend la photo au
-- studio pour les clients qui ne le feront jamais eux-mêmes ; le client garde
-- la main sur la sienne.
drop policy if exists "avatars: depot" on storage.objects;
create policy "avatars: depot" on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatars'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coach())
);

drop policy if exists "avatars: remplacement" on storage.objects;
create policy "avatars: remplacement" on storage.objects for update to authenticated
using (
  bucket_id = 'avatars'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coach())
);

-- Retirer sa photo doit toujours être possible, sinon « tu peux la changer »
-- est un mensonge.
drop policy if exists "avatars: retrait" on storage.objects;
create policy "avatars: retrait" on storage.objects for delete to authenticated
using (
  bucket_id = 'avatars'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coach())
);

---------------------------------------------------------------------------
-- 4. Un client ne pose pas la photo d'un autre
---------------------------------------------------------------------------
-- Les politiques de `profiles` limitent déjà chacun à sa propre ligne, et le
-- coach à toutes. Ce trigger ferme la dernière porte : il refuse un avatar_path
-- dont le dossier ne correspond pas au propriétaire de la ligne. Sans lui, un
-- client pourrait écrire dans SON profil le chemin de la photo du coach, qu'il
-- a le droit de lire — inoffensif, mais l'app afficherait le visage d'Eric à
-- la place du sien, et la cohérence des données vaut mieux que ça.
create or replace function public.check_avatar_path() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_path is not null
     and split_part(new.avatar_path, '/', 1) <> new.id::text then
    raise exception 'avatar_path_mismatch';
  end if;
  return new;
end; $$;
drop trigger if exists profiles_check_avatar on public.profiles;
create trigger profiles_check_avatar before insert or update on public.profiles
  for each row execute function public.check_avatar_path();

---------------------------------------------------------------------------
-- 5. Vérification
---------------------------------------------------------------------------
select id, public, file_size_limit from storage.buckets where id = 'avatars';
select policyname from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'avatars:%'
order by policyname;
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name = 'avatar_path';
