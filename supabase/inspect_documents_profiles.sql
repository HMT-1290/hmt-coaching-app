-- Lecture seule. Ne modifie rien.
-- Objectif : connaître l'état réel de `documents` et `profiles` avant de les modifier.
-- `documents` fait partie des 3 tables créées hors dépôt : son SQL n'existe nulle part,
-- c'est un risque déjà noté le 27.11. Ce fichier sert aussi à commencer à le combler.

-- 1. Colonnes des deux tables
select table_name, ordinal_position as n, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name in ('documents', 'profiles')
order by table_name, ordinal_position;

-- 2. Politiques RLS en place sur `documents`
select policyname, cmd, permissive, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'documents'
order by cmd, policyname;

-- 3. RLS est-elle active, et y a-t-il des contraintes d'unicité ?
select c.relname, c.relrowsecurity as rls_active, c.relforcerowsecurity as rls_forcee
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('documents', 'profiles');

select conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid = 'public.documents'::regclass;

-- 4. Ce que la table contient déjà, pour ne rien casser
select kind, count(*) as n, min(created_at)::date as plus_ancien, max(created_at)::date as plus_recent
from public.documents group by kind order by n desc;

-- 5. Politiques du bucket de stockage `documents`
select policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;
