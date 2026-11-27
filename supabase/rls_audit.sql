-- Audit RLS en lecture seule. À coller dans l'éditeur SQL de Supabase.
-- Ne modifie rien : aucun create, alter, insert, update ni delete.
-- Ne lit aucune donnée client : seulement le catalogue système (pg_catalog).
-- Rend 4 résultats. Le n°1 est le verdict : s'il est vide, tout est cloisonné.

-- ========== 1. VERDICT : les anomalies, et rien d'autre ==========
with t as (
  select c.oid, c.relname as table_name, c.relrowsecurity as rls_on, c.relforcerowsecurity as rls_forced
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
),
p as (
  select pol.polrelid as oid, count(*) as nb_policies,
         bool_or(pol.polroles::text like '%anon%' or 0 = any(pol.polroles)) as touche_anon,
         bool_or(pg_get_expr(pol.polqual, pol.polrelid) = 'true') as lecture_ouverte
  from pg_policy pol group by 1
),
g as (
  select c.oid, bool_or(a.grantee = 'anon') as grant_anon
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  cross join lateral aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) acl
  join lateral (select pg_get_userbyid(acl.grantee) as grantee) a on true
  where n.nspname = 'public' and c.relkind = 'r' group by 1
)
select t.table_name,
       case
         when not t.rls_on then 'GRAVE — RLS désactivé'
         when coalesce(p.nb_policies, 0) = 0 then 'GRAVE — RLS actif mais AUCUNE politique (table inaccessible ou mal configurée)'
         when g.grant_anon then 'GRAVE — privilège accordé au rôle anon'
         when p.touche_anon then 'A VERIFIER — une politique cible le rôle anon'
         when p.lecture_ouverte then 'A VERIFIER — une politique en using(true) : tout client connecté lit tout'
       end as probleme,
       coalesce(p.nb_policies, 0) as nb_politiques
from t left join p on p.oid = t.oid left join g on g.oid = t.oid
where not t.rls_on
   or coalesce(p.nb_policies, 0) = 0
   or coalesce(g.grant_anon, false)
   or coalesce(p.touche_anon, false)
   or coalesce(p.lecture_ouverte, false)
order by 2, 1;

-- ========== 2. Les 3 tables créées à la main : leurs politiques, en clair ==========
select c.relname as table_name,
       c.relrowsecurity as rls_actif,
       pol.polname as politique,
       case pol.polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE'
                       when 'd' then 'DELETE' when '*' then 'ALL' end as commande,
       array(select rolname from pg_roles where oid = any(pol.polroles)) as roles,
       pg_get_expr(pol.polqual, pol.polrelid) as condition_lecture,
       pg_get_expr(pol.polwithcheck, pol.polrelid) as condition_ecriture
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy pol on pol.polrelid = c.oid
where n.nspname = 'public'
  and c.relname in ('anamneses', 'anamnesis_coach_notes', 'kinvent_tests')
order by c.relname, pol.polname;

-- ========== 3. Inventaire complet : 1 ligne par table ==========
select c.relname as table_name,
       c.relrowsecurity as rls_actif,
       count(pol.polname) as nb_politiques
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy pol on pol.polrelid = c.oid
where n.nspname = 'public' and c.relkind = 'r'
group by 1, 2 order by 2, 1;

-- ========== 4. Fichiers : politiques sur storage.objects ==========
select pol.polname as politique,
       case pol.polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE'
                       when 'd' then 'DELETE' when '*' then 'ALL' end as commande,
       array(select rolname from pg_roles where oid = any(pol.polroles)) as roles,
       pg_get_expr(pol.polqual, pol.polrelid) as condition_lecture,
       pg_get_expr(pol.polwithcheck, pol.polrelid) as condition_ecriture
from pg_policy pol
join pg_class c on c.oid = pol.polrelid
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'storage' and c.relname = 'objects'
order by pol.polname;
