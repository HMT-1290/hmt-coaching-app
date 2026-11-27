-- Agenda des cours et cartes de séances (débit automatique à la réservation).

-- 1) Type d'activité sur les créneaux
alter table public.slots add column if not exists activity text not null default 'pt'
  check (activity in ('yoga', 'pilates', 'functional', 'pt'));
create or replace function public.credit_kind(activity text) returns text
language sql immutable as $$ select case when activity = 'pt' then 'pt' else 'group' end $$;

-- 2) Formules vendues : crédits, type de crédit, validité
alter table public.offers add column if not exists credits int;
alter table public.offers add column if not exists credit_kind text check (credit_kind in ('group', 'pt'));
alter table public.offers add column if not exists validity_days int;

-- 3) Cartes des clients
create table if not exists public.passes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  offer_id uuid references public.offers (id) on delete set null,
  label text not null,
  kind text not null check (kind in ('group', 'pt')),
  total int not null check (total > 0),
  remaining int not null check (remaining >= 0),
  validity_days int not null default 180,
  valid_until date,
  status text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  source text not null default 'sumup' check (source in ('sumup', 'studio')),
  created_at timestamptz not null default now(),
  activated_at timestamptz
);
create index if not exists passes_client_idx on public.passes (client_id, status);
alter table public.passes enable row level security;
drop policy if exists passes_read on public.passes;
create policy passes_read on public.passes for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists passes_coach_write on public.passes;
create policy passes_coach_write on public.passes for all to authenticated using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.passes to authenticated;
grant all on public.passes to service_role;

-- 4) Lien réservation → carte débitée
alter table public.bookings add column if not exists pass_id uuid references public.passes (id) on delete set null;
alter table public.bookings add column if not exists late_cancel boolean not null default false;

-- Le client signale un achat (paiement SumUp) : carte en attente de validation par le coach
create or replace function public.request_pass(p_offer uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare o record; pid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into o from public.offers where id = p_offer and active and credits is not null;
  if not found then raise exception 'offer_not_found'; end if;
  if exists (select 1 from public.passes where client_id = auth.uid() and offer_id = p_offer and status = 'pending') then
    raise exception 'already_pending';
  end if;
  insert into public.passes (client_id, offer_id, label, kind, total, remaining, validity_days, status, source)
  values (auth.uid(), o.id, o.title, o.credit_kind, o.credits, o.credits, coalesce(o.validity_days, 180), 'pending', 'sumup')
  returning id into pid;
  return pid;
end; $$;
grant execute on function public.request_pass(uuid) to authenticated;

-- Le coach active une carte (la validité démarre à l'activation)
create or replace function public.activate_pass(p_pass uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;
  update public.passes set status = 'active', activated_at = now(),
    valid_until = (current_date + validity_days)
  where id = p_pass and status = 'pending';
end; $$;
grant execute on function public.activate_pass(uuid) to authenticated;

-- Réservation avec débit automatique d'une séance sur la carte qui expire le plus tôt
create or replace function public.book_slot(p_slot uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s record; p record; bid uuid; taken int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'slot_not_found'; end if;
  if s.starts_at < now() then raise exception 'slot_past'; end if;
  if exists (select 1 from public.bookings where slot_id = p_slot and client_id = auth.uid() and status in ('pending', 'confirmed')) then
    raise exception 'already_booked';
  end if;
  select count(*) into taken from public.bookings where slot_id = p_slot and status in ('pending', 'confirmed');
  if taken >= s.capacity then raise exception 'slot_full'; end if;
  select * into p from public.passes
    where client_id = auth.uid() and status = 'active' and remaining > 0
      and kind = public.credit_kind(s.activity)
      and (valid_until is null or valid_until >= (s.starts_at at time zone 'Europe/Zurich')::date)
    order by valid_until nulls last, created_at
    limit 1 for update;
  if not found then raise exception 'no_credit'; end if;
  update public.passes set remaining = remaining - 1 where id = p.id;
  insert into public.bookings (slot_id, client_id, status, pass_id) values (p_slot, auth.uid(), 'confirmed', p.id)
  returning id into bid;
  return bid;
end; $$;
grant execute on function public.book_slot(uuid) to authenticated;

-- Annulation : jusqu'à 24 h avant, la séance est recréditée ; ensuite elle est due
create or replace function public.cancel_booking(p_booking uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare b record; st timestamptz; refunded boolean := false;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'not_found'; end if;
  if b.client_id <> auth.uid() and not public.is_coach() then raise exception 'forbidden'; end if;
  if b.status not in ('pending', 'confirmed') then return false; end if;
  select starts_at into st from public.slots where id = b.slot_id;
  if b.pass_id is not null and (st - now() >= interval '24 hours' or public.is_coach()) then
    update public.passes set remaining = least(total, remaining + 1) where id = b.pass_id;
    refunded := true;
  end if;
  update public.bookings set status = 'cancelled', late_cancel = (b.pass_id is not null and not refunded) where id = p_booking;
  return refunded;
end; $$;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- Formules de cartes (prix et liens SumUp à compléter par le coach)
insert into public.offers (title, description, period, credits, credit_kind, validity_days, position, active)
select * from (values
  ('Carte 5 cours collectifs', '- Yoga, pilates et functional training
- 5 séances à réserver dans l''agenda
- Valable 45 jours dès l''activation', 'Valable 45 jours', 5, 'group', 45, 10, true),
  ('Carte 10 cours collectifs', '- Yoga, pilates et functional training
- 10 séances à réserver dans l''agenda
- Valable 2 mois (60 jours) dès l''activation', 'Valable 2 mois', 10, 'group', 60, 11, true),
  ('Cours collectif à l''unité', '- 1 séance de yoga, pilates ou functional training
- Valable 1 mois', '1 séance', 1, 'group', 30, 12, true),
  ('Personal training à l''unité', '- 1 séance de personal training
- Valable 1 mois', '1 séance', 1, 'pt', 30, 14, true)
) as v(title, description, period, credits, credit_kind, validity_days, position, active)
where not exists (select 1 from public.offers where credits is not null);

select title, credits, credit_kind, validity_days from public.offers order by position;

-- Créneaux avec type d'activité et places prises
drop function if exists public.slots_with_counts(timestamptz, timestamptz);
create or replace function public.slots_with_counts(from_ts timestamptz, to_ts timestamptz)
returns table (id uuid, starts_at timestamptz, duration_min int, location text, title text, capacity int, activity text, taken int)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.duration_min, s.location, s.title, s.capacity, s.activity,
    (select count(*)::int from public.bookings b where b.slot_id = s.id and b.status in ('pending', 'confirmed'))
  from public.slots s
  where s.starts_at >= from_ts and s.starts_at < to_ts
  order by s.starts_at;
$$;
grant execute on function public.slots_with_counts(timestamptz, timestamptz) to authenticated;
alter publication supabase_realtime add table public.passes;
