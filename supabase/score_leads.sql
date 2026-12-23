-- Demandes de bilan laissées à la fin du Score Mobilité (page publique /score).
--
-- La page /score est servie en statique et n'a PAS de session Supabase : personne
-- n'est connecté quand le formulaire part. Elle n'écrit donc jamais ici en direct.
-- C'est l'Edge Function `score-lead` qui insère, avec la clé de service, hors RLS.
--
-- Conséquence volontaire : AUCUN privilège n'est accordé au rôle `anon` sur cette
-- table. `supabase/rls_audit.sql` classe tout privilège `anon` en « GRAVE », et une
-- table de prospects est précisément celle qu'on ne veut pas voir lisible par le
-- premier venu muni de la clé publique — qui est dans app.json, donc dans le bundle,
-- donc publique.
--
-- Ce que contient `answers` : les 12 réponses au questionnaire. Dos, douleurs,
-- sommeil. Ce sont des données de santé déclarées, pas un diagnostic, mais elles
-- méritent le même soin que le reste : la table est fermée, et la page affiche une
-- case de consentement explicite avec un lien vers la politique de confidentialité.
-- `consent_at` garde l'horodatage de ce consentement, qui est la seule preuve qu'il
-- a été donné.

begin;

create table if not exists public.score_leads (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),

  prenom      text not null,
  email       text not null,
  -- La langue de la page au moment de l'envoi : Eric répond dans celle-là.
  lang        text not null default 'fr' check (lang in ('fr', 'en')),

  -- Le résultat, figé au moment de la demande. Refaire le test plus tard crée une
  -- nouvelle ligne : on garde l'historique plutôt que d'écraser, c'est ce qui
  -- permettra un jour de montrer une progression.
  score       integer not null check (score between 0 and 100),
  pillars     jsonb   not null default '{}'::jsonb,
  answers     jsonb   not null default '[]'::jsonb,

  consent_at  timestamptz not null default now(),

  -- Suivi côté coach. `handled` passe à true quand Eric a répondu.
  handled     boolean not null default false,
  handled_at  timestamptz,
  notes       text
);

comment on table public.score_leads is
  'Demandes de bilan issues de la page publique /score. Alimentée uniquement par l''Edge Function score-lead.';

-- Les deux lectures qu'Eric fera : les plus récentes d'abord, et celles qui attendent.
create index if not exists score_leads_created_idx on public.score_leads (created_at desc);
create index if not exists score_leads_handled_idx on public.score_leads (handled, created_at desc)
  where handled = false;

alter table public.score_leads enable row level security;

-- Rien pour anon. Jamais.
revoke all on public.score_leads from anon;
revoke all on public.score_leads from authenticated;
grant select, update on public.score_leads to authenticated;

drop policy if exists score_leads_coach_select on public.score_leads;
create policy score_leads_coach_select on public.score_leads
  for select to authenticated using (public.is_coach());

-- Le coach marque une demande comme traitée et peut y laisser une note. Il ne crée
-- ni ne supprime : les lignes viennent de la fonction, et une demande qu'on efface
-- est une personne qu'on perd sans trace.
drop policy if exists score_leads_coach_update on public.score_leads;
create policy score_leads_coach_update on public.score_leads
  for update to authenticated using (public.is_coach()) with check (public.is_coach());

commit;

-- --------------------------------------------------------------------------
-- Vérification. Elle n'appelle AUCUNE fonction qui lit auth.uid() : dans
-- l'éditeur SQL il n'y a pas d'utilisateur connecté, `is_coach()` y lèverait son
-- exception, et comme le fichier est une transaction, l'erreur annulerait toute
-- l'installation. On vérifie ce qui EXISTE, pas ce qui se comporte.
-- --------------------------------------------------------------------------
select 'colonnes' as quoi, count(*) as nombre
  from information_schema.columns
 where table_schema = 'public' and table_name = 'score_leads'
union all
select 'politiques', count(*)
  from pg_policies
 where schemaname = 'public' and tablename = 'score_leads'
union all
select 'index', count(*)
  from pg_indexes
 where schemaname = 'public' and tablename = 'score_leads'
union all
select 'privileges anon (doit valoir 0)', count(*)
  from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'score_leads' and grantee = 'anon';
-- Attendu : colonnes 12 · politiques 2 · index 3 · privileges anon 0
