-- IMPORTANT : tout ce fichier s'exécute dans UNE transaction, et ce n'est pas du zèle.
-- Il contient un `drop function` sur slots_with_counts, la fonction qui alimente l'agenda
-- de tout le monde. Sans transaction, une erreur de syntaxe survenant après ce drop
-- laisserait la production sans agenda, pour le coach comme pour les clients, jusqu'à ce
-- que quelqu'un s'en aperçoive. Avec, soit tout passe, soit rien ne bouge.
begin;

-- Retirer une activité de l'agenda des clients, sans rien détruire.
--
-- Décidé par Eric le 11.12, parmi trois lectures possibles de sa demande. Ce n'est NI un
-- filtre d'affichage côté coach, NI une suppression. Les créneaux restent en base, avec
-- leurs réservations, leur historique et leurs statistiques ; ils cessent simplement
-- d'être proposés. Arrêter le yoga en janvier ne doit pas effacer les cours de décembre.
--
-- La portée est le MOIS AFFICHÉ, et seulement les créneaux à venir de ce mois. Masquer un
-- créneau passé reviendrait à réécrire l'historique d'un client qui y était.
--
-- La règle qui compte, et qui n'est pas évidente : un créneau masqué reste visible pour
-- un client QUI Y EST DÉJÀ INSCRIT. « Masqué » veut dire « on ne le propose plus », pas
-- « on l'efface de ceux qui s'y sont inscrits ». Sans cette exception, un client perdrait
-- de vue sa propre réservation sans que personne ne l'ait annulée, et se présenterait ou
-- ne se présenterait pas sans rien comprendre.

alter table public.slots add column if not exists hidden boolean not null default false;

comment on column public.slots.hidden is
  'Créneau retiré de l''offre : invisible et non réservable, sauf pour un client déjà inscrit. Posé par set_activity_hidden.';

create index if not exists slots_activity_month on public.slots (activity, starts_at);

---------------------------------------------------------------------------
-- 1. Lister les créneaux : les masqués ne sortent plus, sauf pour le coach
--    et pour le client déjà inscrit
---------------------------------------------------------------------------
drop function if exists public.slots_with_counts(timestamptz, timestamptz);
create or replace function public.slots_with_counts(from_ts timestamptz, to_ts timestamptz)
returns table (
  id uuid, starts_at timestamptz, duration_min int, location text, title text,
  capacity int, activity text, taken int, waiting int, hidden boolean
)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.duration_min, s.location, s.title, s.capacity, s.activity,
    (select count(*)::int from public.bookings b where b.slot_id = s.id and b.status in ('pending', 'confirmed')),
    (select count(*)::int from public.waitlist w where w.slot_id = s.id),
    s.hidden
  from public.slots s
  where s.starts_at >= from_ts and s.starts_at < to_ts
    and (
      not s.hidden
      or public.is_coach()
      -- Le client inscrit garde SON créneau sous les yeux. Voir l'en-tête.
      or exists (
        select 1 from public.bookings b
        where b.slot_id = s.id and b.client_id = auth.uid() and b.status in ('pending', 'confirmed')
      )
    )
  order by s.starts_at;
$$;
grant execute on function public.slots_with_counts(timestamptz, timestamptz) to authenticated;

---------------------------------------------------------------------------
-- 2. On ne réserve pas, et on ne s'inscrit pas en liste d'attente, sur un
--    créneau retiré de l'offre
---------------------------------------------------------------------------
-- Les deux gardes sont là même si un créneau masqué n'apparaît plus : l'écran n'est pas
-- une sécurité. Un onglet resté ouvert avant le masquage suffirait à appeler la RPC, et
-- dans book_slot ça débiterait une séance sur la carte du client.
create or replace function public.book_slot(p_slot uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s record; p record; bid uuid; taken int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'slot_not_found'; end if;
  if s.hidden then raise exception 'slot_hidden'; end if;
  if s.starts_at < now() then raise exception 'slot_past'; end if;
  if exists (select 1 from public.bookings where slot_id = p_slot and client_id = auth.uid() and status in ('pending', 'confirmed'))
    then raise exception 'already_booked'; end if;
  select count(*) into taken from public.bookings where slot_id = p_slot and status in ('pending', 'confirmed');
  if taken >= s.capacity then raise exception 'slot_full'; end if;
  select * into p from public.passes
    where client_id = auth.uid() and status = 'active' and remaining > 0
      and kind = public.credit_kind(s.activity)
      and (valid_until is null or valid_until >= (s.starts_at at time zone 'Europe/Zurich')::date)
    order by valid_until nulls last, created_at limit 1 for update;
  if not found then raise exception 'no_credit'; end if;
  update public.passes set remaining = remaining - 1 where id = p.id;
  insert into public.bookings (slot_id, client_id, status, pass_id)
    values (p_slot, auth.uid(), 'confirmed', p.id) returning id into bid;
  return bid;
end; $$;
grant execute on function public.book_slot(uuid) to authenticated;

create or replace function public.join_waitlist(p_slot uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare s record; taken int; pos int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from public.slots where id = p_slot;
  if not found then raise exception 'slot_not_found'; end if;
  if s.hidden then raise exception 'slot_hidden'; end if;
  if s.starts_at < now() then raise exception 'slot_past'; end if;
  if exists (select 1 from public.bookings where slot_id = p_slot and client_id = auth.uid() and status in ('pending', 'confirmed'))
    then raise exception 'already_booked'; end if;
  select count(*) into taken from public.bookings where slot_id = p_slot and status in ('pending', 'confirmed');
  if taken < s.capacity then raise exception 'slot_not_full'; end if;
  if public.usable_pass(auth.uid(), p_slot) is null then raise exception 'no_credit'; end if;
  insert into public.waitlist (slot_id, client_id) values (p_slot, auth.uid()) on conflict do nothing;
  select count(*) into pos from public.waitlist w
    where w.slot_id = p_slot
      and w.created_at <= (select created_at from public.waitlist where slot_id = p_slot and client_id = auth.uid());
  return pos;
end; $$;
grant execute on function public.join_waitlist(uuid) to authenticated;

---------------------------------------------------------------------------
-- 3. Ce que le coach verra AVANT de décocher
---------------------------------------------------------------------------
-- Eric a demandé à voir d'abord qui est concerné. Cette fonction ne change rien : elle
-- compte, pour chaque activité du mois, les créneaux à venir, ceux déjà retirés, et les
-- clients inscrits qui garderaient leur place.
create or replace function public.activity_month(p_month date)
returns table (activity text, a_venir int, caches int, inscrits int)
language plpgsql stable security definer set search_path = public as $$
begin
  -- Réservée au coach. Elle est security definer, donc sans cette garde n'importe quel
  -- client connecté lirait le nombre d'inscrits de chaque activité.
  if not public.is_coach() then raise exception 'forbidden'; end if;
  return query
  with bornes as (
    select date_trunc('month', p_month)::date as d1,
           (date_trunc('month', p_month) + interval '1 month')::date as d2
  )
  select coalesce(s.activity, 'pt') as activity,
         count(*)::int as a_venir,
         count(*) filter (where s.hidden)::int as caches,
         coalesce(sum((select count(*) from public.bookings b
                       where b.slot_id = s.id and b.status in ('pending', 'confirmed'))), 0)::int as inscrits
  from public.slots s, bornes
  where (s.starts_at at time zone 'Europe/Zurich') >= bornes.d1
    and (s.starts_at at time zone 'Europe/Zurich') < bornes.d2
    and s.starts_at >= now()
  group by 1
  order by 1;
end; $$;
revoke all on function public.activity_month(date) from public, anon;
grant execute on function public.activity_month(date) to authenticated;

---------------------------------------------------------------------------
-- 4. Retirer (ou remettre) une activité pour le mois affiché
---------------------------------------------------------------------------
create or replace function public.set_activity_hidden(p_month date, p_activity text, p_hidden boolean)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  d1 date := date_trunc('month', p_month)::date;
  d2 date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_touches int;
  v_inscrits int;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;

  -- Les inscrits sont comptés AVANT la mise à jour : après, ils sont toujours là, mais
  -- autant que le compte rendu dise ce qui vient de se passer, pas ce qui reste.
  select coalesce(sum((select count(*) from public.bookings b
                       where b.slot_id = s.id and b.status in ('pending', 'confirmed'))), 0)::int
    into v_inscrits
  from public.slots s
  where coalesce(s.activity, 'pt') = p_activity
    and (s.starts_at at time zone 'Europe/Zurich') >= d1
    and (s.starts_at at time zone 'Europe/Zurich') < d2
    and s.starts_at >= now()
    and s.hidden is distinct from p_hidden;

  update public.slots s set hidden = p_hidden
  where coalesce(s.activity, 'pt') = p_activity
    and (s.starts_at at time zone 'Europe/Zurich') >= d1
    and (s.starts_at at time zone 'Europe/Zurich') < d2
    -- Jamais le passé : masquer un créneau déjà tenu réécrirait l'historique du client
    -- qui y était.
    and s.starts_at >= now()
    and s.hidden is distinct from p_hidden;
  get diagnostics v_touches = row_count;

  return jsonb_build_object('creneaux', v_touches, 'inscrits', v_inscrits);
end; $$;
revoke all on function public.set_activity_hidden(date, text, boolean) from public, anon;
grant execute on function public.set_activity_hidden(date, text, boolean) to authenticated;

commit;
