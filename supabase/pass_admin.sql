-- Offre souscrite par un client, visible et corrigeable depuis sa fiche coach.
--
-- Trois choses à la fois, parce qu'elles ne tiennent pas l'une sans l'autre :
--   1. l'online coaching devient une ligne de `passes` (il n'en créait AUCUNE : le client
--      appuyait sur « J'ai payé », un message partait, et plus rien n'existait en base —
--      donc ni date de souscription ni date de fin à afficher sur la fiche) ;
--   2. une table d'audit, parce qu'un solde de séances corrigé à la main sans trace est
--      exactement ce qu'on ne peut pas défendre le jour où un client conteste ;
--   3. la RPC de correction, réservée au coach, qui écrit les deux d'un seul geste.

-- 1) Les cartes accueillent un abonnement -------------------------------------------
-- `kind` vaut 'group' ou 'pt' : ce sont les deux valeurs que `credit_kind(activity)`
-- peut rendre, donc un abonnement ('subscription') ne sera JAMAIS choisi par `book_slot`
-- comme carte à débiter. C'est voulu : un online coaching ne porte pas de séances.
alter table public.passes drop constraint if exists passes_kind_check;
alter table public.passes add constraint passes_kind_check
  check (kind in ('group', 'pt', 'subscription'));

-- Un abonnement a zéro séance. `total > 0` interdisait de l'enregistrer.
alter table public.passes drop constraint if exists passes_total_check;
alter table public.passes add constraint passes_total_check check (total >= 0);

-- 2) Les offres sans séances ont besoin d'une validité ------------------------------
-- Sans elle, `activate_pass` calcule `current_date + validity_days` sur un null et la
-- date de fin reste vide. Les deux formules d'online coaching sont rattrapées ici ;
-- les suivantes se saisissent dans l'éditeur d'offres, qui montre maintenant le champ
-- « Validité (jours) » même sans séances.
update public.offers set validity_days = 30
  where credits is null and validity_days is null and (period ilike '%1 mois%' or title ilike '%1 mois%');
update public.offers set validity_days = 90
  where credits is null and validity_days is null and (period ilike '%3 mois%' or title ilike '%3 mois%');

-- 3) La trace des corrections --------------------------------------------------------
create table if not exists public.pass_adjustments (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.passes (id) on delete cascade,
  coach_id uuid not null references public.profiles (id) on delete set null,
  remaining_before int not null,
  remaining_after int not null,
  total_before int not null,
  total_after int not null,
  valid_until_before date,
  valid_until_after date,
  reason text not null,
  created_at timestamptz not null default now()
);
create index if not exists pass_adjustments_pass_idx on public.pass_adjustments (pass_id, created_at desc);
alter table public.pass_adjustments enable row level security;
-- Lecture coach seule. Les motifs disent « geste commercial » ou « séance due » : ça se
-- discute de vive voix, ça ne se lit pas dans l'app du client.
drop policy if exists pass_adjustments_coach_read on public.pass_adjustments;
create policy pass_adjustments_coach_read on public.pass_adjustments
  for select to authenticated using (public.is_coach());
-- Aucune policy d'écriture : la seule façon d'écrire ici est la RPC ci-dessous, qui est
-- `security definer` et contourne donc RLS. Rien ne s'insère depuis le client.
grant select on public.pass_adjustments to authenticated;
grant all on public.pass_adjustments to service_role;

-- 4) La correction manuelle ----------------------------------------------------------
-- Le coach pose le nombre de séances restantes et, s'il veut, une nouvelle date de fin.
-- Un motif est obligatoire : une trace qui dit seulement qu'un chiffre a bougé ne sert
-- à rien six mois plus tard.
--
-- Dépasser le total acheté est autorisé (offrir une 6e séance sur une carte de 5), et
-- dans ce cas `total` monte avec `remaining`. Ce n'est pas un détail cosmétique :
-- `cancel_booking` recrédite avec `least(total, remaining + 1)`, donc un total resté à 5
-- aurait mangé la séance offerte à la première annulation. Ce qui a été acheté reste
-- lisible par `offer_id`.
create or replace function public.coach_adjust_pass(
  p_pass uuid,
  p_remaining int,
  p_reason text,
  p_valid_until date default null
) returns void
language plpgsql security definer set search_path = public as $$
declare p record; new_total int; new_until date;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;
  if p_remaining is null or p_remaining < 0 then raise exception 'bad_remaining'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'reason_required'; end if;

  select * into p from public.passes where id = p_pass for update;
  if not found then raise exception 'pass_not_found'; end if;

  new_total := greatest(p.total, p_remaining);
  new_until := coalesce(p_valid_until, p.valid_until);

  if p.remaining = p_remaining and new_total = p.total and new_until is not distinct from p.valid_until then
    return; -- rien n'a bougé : pas de ligne d'audit vide
  end if;

  insert into public.pass_adjustments (
    pass_id, coach_id, remaining_before, remaining_after, total_before, total_after,
    valid_until_before, valid_until_after, reason
  ) values (
    p.id, auth.uid(), p.remaining, p_remaining, p.total, new_total,
    p.valid_until, new_until, btrim(p_reason)
  );

  update public.passes
    set remaining = p_remaining, total = new_total, valid_until = new_until
    where id = p.id;
end; $$;
revoke all on function public.coach_adjust_pass(uuid, int, text, date) from public;
grant execute on function public.coach_adjust_pass(uuid, int, text, date) to authenticated;

-- 5) Le client signale un achat, cartes ET abonnements --------------------------------
-- Seul changement par rapport à `supabase/passes.sql` : `credits is not null` disparaît.
-- Une offre sans séances crée une ligne 'subscription' à zéro séance, en attente de
-- validation par le coach exactement comme une carte.
create or replace function public.request_pass(p_offer uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare o record; pid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into o from public.offers where id = p_offer and active;
  if not found then raise exception 'offer_not_found'; end if;
  if exists (select 1 from public.passes where client_id = auth.uid() and offer_id = p_offer and status = 'pending') then
    raise exception 'already_pending';
  end if;
  insert into public.passes (client_id, offer_id, label, kind, total, remaining, validity_days, status, source)
  values (
    auth.uid(), o.id, o.title,
    case when o.credits is null then 'subscription' else o.credit_kind end,
    coalesce(o.credits, 0), coalesce(o.credits, 0),
    coalesce(o.validity_days, case when o.credits is null then 30 else 180 end),
    'pending', 'sumup'
  )
  returning id into pid;
  return pid;
end; $$;
grant execute on function public.request_pass(uuid) to authenticated;

-- 6) Le coach attribue une offre depuis la fiche ---------------------------------------
-- Indispensable au premier jour : les clients déjà en online coaching n'ont jamais appuyé
-- sur « J'ai payé », donc leur fiche serait vide sans ça. La validité part de la date de
-- début choisie, pas de today, pour pouvoir enregistrer un abonnement commencé il y a
-- trois semaines.
create or replace function public.coach_grant_pass(
  p_client uuid,
  p_offer uuid,
  p_start date default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare o record; d date; pid uuid;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;
  select * into o from public.offers where id = p_offer;
  if not found then raise exception 'offer_not_found'; end if;
  if not exists (select 1 from public.profiles where id = p_client) then raise exception 'client_not_found'; end if;
  d := coalesce(p_start, current_date);
  insert into public.passes (
    client_id, offer_id, label, kind, total, remaining, validity_days, valid_until,
    status, source, activated_at
  ) values (
    p_client, o.id, o.title,
    case when o.credits is null then 'subscription' else o.credit_kind end,
    coalesce(o.credits, 0), coalesce(o.credits, 0),
    coalesce(o.validity_days, case when o.credits is null then 30 else 180 end),
    d + coalesce(o.validity_days, case when o.credits is null then 30 else 180 end),
    'active', 'studio', d::timestamptz
  )
  returning id into pid;
  return pid;
end; $$;
revoke all on function public.coach_grant_pass(uuid, uuid, date) from public;
grant execute on function public.coach_grant_pass(uuid, uuid, date) to authenticated;

-- 7) Relecture de la base, APRÈS coup ---------------------------------------------------
-- L'éditeur SQL Supabase peut avaler un script entier sans rien exécuter quand son encart
-- « Potential issue detected » s'interpose. Ces trois lectures sont la preuve, pas le
-- silence de l'absence d'erreur.
select 'fonctions' as quoi, p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('coach_adjust_pass', 'coach_grant_pass', 'request_pass')
order by p.proname;

select 'colonnes audit' as quoi, column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'pass_adjustments'
order by ordinal_position;

select 'contrainte kind' as quoi, pg_get_constraintdef(oid) as def
from pg_constraint where conname = 'passes_kind_check';

select 'validite des offres' as quoi, title, credits, validity_days from public.offers order by position;
