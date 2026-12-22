-- Photographier son assiette : le bucket, les colonnes du journal, et la limite
-- qui empêche une boucle d'appeler le modèle mille fois dans la nuit.
--
-- À exécuter dans l'éditeur SQL Supabase, après les fichiers existants.
--
-- Le bucket est PRIVÉ, comme `avatars`, et pour la même raison : la photo du
-- repas d'un client est une donnée personnelle, et elle se trouve en pratique
-- montrer son intérieur, sa table, parfois son visage dans un reflet. Dans un
-- bucket public, l'URL resterait valable pour quiconque la possède, même après
-- la suppression du compte. Chaque affichage passe par une URL signée d'une heure.
--
-- Convention de chemin : `<id du client>/<horodatage>.jpg`. Le premier dossier EST
-- l'identifiant du propriétaire, et toutes les politiques s'y adossent. Un fichier
-- posé à la racine serait invisible de tous, coach compris, et surtout il
-- survivrait à la suppression du compte : `delete-client` purge par dossier.

begin;

---------------------------------------------------------------------------
-- 1. Ce que le journal retient d'une photo
---------------------------------------------------------------------------
-- `photo_path` : le fichier dans le bucket, null pour une saisie ordinaire.
-- `source`     : d'où vient la ligne. Une estimation faite sur une photo n'a pas
--                la même valeur qu'un aliment choisi dans la base OSAV, et le
--                journal doit pouvoir le dire. Sans cette colonne, dans six mois,
--                plus personne ne sait quels chiffres ont été mesurés et lesquels
--                ont été devinés par un modèle.
-- `detail`     : les aliments reconnus et leurs grammages, tels que le modèle les
--                a nommés. Ils ne servent pas au calcul — les macros viennent du
--                modèle lui-même — mais ils rendent le chiffre relisible : un
--                client qui voit « 220 g de riz » alors qu'il en a mangé 100
--                comprend d'où vient l'erreur, et corrige.
alter table public.food_entries add column if not exists photo_path text;
alter table public.food_entries add column if not exists source     text;
alter table public.food_entries add column if not exists detail     jsonb;

alter table public.food_entries drop constraint if exists food_entries_source_check;
alter table public.food_entries add constraint food_entries_source_check
  check (source is null or source in ('manuel', 'photo', 'plan', 'frigo', 'recette'));

-- Les droits sur les colonnes NEUVES. Si les privilèges de `food_entries` avaient été
-- posés colonne par colonne plutôt que sur la table, `authenticated` n'aurait aucun
-- droit sur celles-ci et l'enregistrement d'une photo échouerait — en silence côté
-- client, avec une erreur de permission qu'on mettrait une heure à relier à ça. Posé
-- sur une table déjà ouverte, ce grant ne change rien ; dans l'autre cas, il sauve.
grant insert (photo_path, source, detail), update (photo_path, source, detail)
  on public.food_entries to authenticated;

-- Pour que le coach puisse isoler les repas estimés sur photo dans un journal.
-- Ce n'est PAS ce qui compte le quota : voir § 5, et la note qui y explique
-- pourquoi compter ici serait un trou.
create index if not exists food_entries_photo_jour
  on public.food_entries (client_id, eaten_on) where source = 'photo';

---------------------------------------------------------------------------
-- 2. Le bucket
---------------------------------------------------------------------------
-- 8 Mo : une photo de téléphone non réduite pèse facilement 4 à 6 Mo. L'app la
-- réduit avant l'envoi, mais la borne du serveur ne doit pas dépendre du client.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('meal-photos', 'meal-photos', false, 8388608,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do update
  set public = false,
      file_size_limit = 8388608,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

---------------------------------------------------------------------------
-- 3. Qui voit quelle photo
---------------------------------------------------------------------------
-- Le coach voit tout : c'est le fond de l'affaire, il doit pouvoir regarder ce que
-- le client a réellement mangé. Un client voit les siennes et rien d'autre. À la
-- différence des avatars, il n'y a ici aucune photo « du coach » à partager : pas
-- de troisième cas, et pas de porte ouverte au cas où.
drop policy if exists "meal-photos: lecture" on storage.objects;
create policy "meal-photos: lecture" on storage.objects for select to authenticated
using (
  bucket_id = 'meal-photos'
  and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text)
);

-- Dépôt : chacun dans son dossier. Le coach n'a aucune raison de poser une photo
-- de repas à la place d'un client, et le lui permettre reviendrait à pouvoir
-- écrire dans son journal alimentaire sans qu'il le sache.
drop policy if exists "meal-photos: depot" on storage.objects;
create policy "meal-photos: depot" on storage.objects for insert to authenticated
with check (
  bucket_id = 'meal-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- Effacer une photo qu'on a prise doit toujours être possible : sans ça,
-- « supprime cette ligne de ton journal » laisse l'image derrière elle.
drop policy if exists "meal-photos: retrait" on storage.objects;
create policy "meal-photos: retrait" on storage.objects for delete to authenticated
using (
  bucket_id = 'meal-photos'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_coach())
);

---------------------------------------------------------------------------
-- 4. Un client n'accroche pas la photo d'un autre à son journal
---------------------------------------------------------------------------
-- Même raisonnement que `check_avatar_path` : les politiques de `food_entries`
-- limitent déjà chacun à ses lignes, ce trigger ferme la dernière porte. Le coach
-- lit toutes les photos ; sans cette garde, il pourrait enregistrer dans la ligne
-- d'un client le chemin de la photo d'un autre, et l'app montrerait la mauvaise
-- assiette à la mauvaise personne.
create or replace function public.check_meal_photo_path() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.photo_path is not null
     and split_part(new.photo_path, '/', 1) <> new.client_id::text then
    raise exception 'photo_path_mismatch';
  end if;
  return new;
end; $$;
drop trigger if exists food_entries_check_photo on public.food_entries;
create trigger food_entries_check_photo before insert or update on public.food_entries
  for each row execute function public.check_meal_photo_path();

---------------------------------------------------------------------------
-- 5. La limite quotidienne
---------------------------------------------------------------------------
-- Chaque photo analysée coûte de l'argent réel sur le compte d'Eric. Personne ne
-- photographie vingt repas par jour ; une boucle qui part en vrille, si. La limite
-- ne protège pas d'un client gourmand, elle protège d'un bug.
--
-- Comptée en heure de Genève et non en UTC : à 1 h du matin, un client suisse
-- est encore « hier » pour UTC+1, et il perdrait son quota du lendemain.
--
-- **Ce qui se compte, c'est l'ANALYSE, pas le repas enregistré.** La première
-- version comptait les lignes `food_entries` posées avec `source = 'photo'`, et
-- c'était un trou : l'app n'enregistre la ligne qu'au moment où le client valide
-- l'estimation, donc quelqu'un qui analyse et annule, analyse et annule, ne
-- consommait rien du tout et pouvait appeler le modèle sans fin. C'est l'appel qui
-- coûte, jamais l'enregistrement : c'est donc l'appel qu'il faut inscrire, et
-- l'inscrire AVANT de le passer.
--
-- Table à part, écrite par la seule clé de service. Un client ne doit pas pouvoir
-- effacer son propre compteur : s'il le pouvait, la limite ne limiterait rien.
create table if not exists public.photo_analyses (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists photo_analyses_client_jour
  on public.photo_analyses (client_id, created_at desc);

alter table public.photo_analyses enable row level security;

-- Lecture seule, et seulement sur soi. Aucune politique d'écriture : `service_role`
-- contourne RLS, personne d'autre n'écrit. Sous RLS activé, l'absence de politique
-- vaut refus, ce qui est exactement ce qu'on veut ici.
drop policy if exists "photo_analyses: lecture" on public.photo_analyses;
create policy "photo_analyses: lecture" on public.photo_analyses for select to authenticated
using (client_id = auth.uid() or public.is_coach());

revoke all on table public.photo_analyses from anon;
grant select on table public.photo_analyses to authenticated;

-- `security definer` parce que la fonction Edge l'appelle avec les droits du client,
-- et qu'elle doit pouvoir compter même ce que RLS laisserait passer autrement.
create or replace function public.photos_restantes(p_client uuid default auth.uid())
returns integer
language plpgsql stable security definer set search_path = public as $$
declare
  v_limite constant integer := 15;
  v_faites integer;
begin
  if p_client is null then raise exception 'not_authenticated'; end if;
  if p_client <> auth.uid() and not public.is_coach() then
    raise exception 'forbidden';
  end if;

  select count(*) into v_faites
  from public.photo_analyses
  where client_id = p_client
    and (created_at at time zone 'Europe/Zurich')::date
        = (now() at time zone 'Europe/Zurich')::date;

  return greatest(0, v_limite - v_faites);
end; $$;

revoke all on function public.photos_restantes(uuid) from public;
grant execute on function public.photos_restantes(uuid) to authenticated, service_role;

---------------------------------------------------------------------------
-- 6. Vérification
---------------------------------------------------------------------------
select id, public, file_size_limit from storage.buckets where id = 'meal-photos';

select policyname from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'meal-photos:%'
order by policyname;

select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'food_entries'
  and column_name in ('photo_path', 'source', 'detail')
order by column_name;

-- `authenticated` doit pouvoir écrire les trois colonnes neuves.
select column_name, privilege_type from information_schema.column_privileges
where table_schema = 'public' and table_name = 'food_entries'
  and column_name in ('photo_path', 'source', 'detail')
  and grantee = 'authenticated'
order by column_name, privilege_type;

-- NE PAS appeler `photos_restantes()` ici. Elle lit `auth.uid()`, qui est NUL dans
-- l'éditeur SQL : la fonction lève `not_authenticated`, et comme tout ce fichier est
-- dans une transaction, l'erreur annule l'installation entière. Vérifié le 22.12 :
-- la requête de contrôle avait tué sa propre migration, sans que rien ne le dise à part
-- une ligne d'erreur qui ressemblait à un problème de droits.
-- On vérifie donc que la fonction EXISTE, on ne l'exécute pas.
select p.proname as fonction, pg_get_function_identity_arguments(p.oid) as arguments
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'photos_restantes';

-- La table du compteur doit exister, avoir RLS, et n'accorder la lecture qu'en SELECT.
select relrowsecurity as rls_active from pg_class where oid = 'public.photo_analyses'::regclass;
select policyname, cmd from pg_policies
where schemaname = 'public' and tablename = 'photo_analyses';

commit;
