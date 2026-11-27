-- HMT Coaching v2 : liste d'attente, rappels la veille, hydratation & sommeil, acceptation CGV / confidentialité.

---------------------------------------------------------------------------
-- 1. Liste d'attente
---------------------------------------------------------------------------
create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.slots (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (slot_id, client_id)
);
alter table public.waitlist enable row level security;
drop policy if exists wl_read on public.waitlist;
create policy wl_read on public.waitlist for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists wl_delete on public.waitlist;
create policy wl_delete on public.waitlist for delete to authenticated using (client_id = auth.uid() or public.is_coach());
grant select, delete on public.waitlist to authenticated;
grant all on public.waitlist to service_role;

-- Carte utilisable pour un créneau (la plus proche de l'expiration).
create or replace function public.usable_pass(p_client uuid, p_slot uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select p.id from public.passes p, public.slots s
  where s.id = p_slot and p.client_id = p_client and p.status = 'active' and p.remaining > 0
    and p.kind = public.credit_kind(s.activity)
    and (p.valid_until is null or p.valid_until >= (s.starts_at at time zone 'Europe/Zurich')::date)
  order by p.valid_until nulls last, p.created_at
  limit 1;
$$;

create or replace function public.join_waitlist(p_slot uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s record; taken int; pos int;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from public.slots where id = p_slot;
  if not found then raise exception 'slot_not_found'; end if;
  if s.starts_at < now() then raise exception 'slot_past'; end if;
  if exists (select 1 from public.bookings where slot_id = p_slot and client_id = auth.uid() and status in ('pending', 'confirmed')) then
    raise exception 'already_booked';
  end if;
  select count(*) into taken from public.bookings where slot_id = p_slot and status in ('pending', 'confirmed');
  if taken < s.capacity then raise exception 'slot_not_full'; end if;
  if public.usable_pass(auth.uid(), p_slot) is null then raise exception 'no_credit'; end if;
  insert into public.waitlist (slot_id, client_id) values (p_slot, auth.uid()) on conflict do nothing;
  select count(*) into pos from public.waitlist w
    where w.slot_id = p_slot and w.created_at <= (select created_at from public.waitlist where slot_id = p_slot and client_id = auth.uid());
  return pos;
end; $$;
grant execute on function public.join_waitlist(uuid) to authenticated;

-- Une place se libère : le premier de la liste qui a encore une séance sur sa carte est inscrit automatiquement.
create or replace function public.promote_waitlist(p_slot uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s record; w record; pid uuid; bid uuid; taken int;
begin
  select * into s from public.slots where id = p_slot for update;
  if not found or s.starts_at < now() + interval '1 hour' then return null; end if;
  select count(*) into taken from public.bookings where slot_id = p_slot and status in ('pending', 'confirmed');
  if taken >= s.capacity then return null; end if;
  for w in select * from public.waitlist where slot_id = p_slot order by created_at loop
    delete from public.waitlist where id = w.id;
    continue when exists (select 1 from public.bookings where slot_id = p_slot and client_id = w.client_id and status in ('pending', 'confirmed'));
    pid := public.usable_pass(w.client_id, p_slot);
    continue when pid is null;
    update public.passes set remaining = remaining - 1 where id = pid;
    insert into public.bookings (slot_id, client_id, status, pass_id) values (p_slot, w.client_id, 'confirmed', pid) returning id into bid;
    perform public.call_push(jsonb_build_object('type', 'waitlist', 'booking_id', bid));
    return bid;
  end loop;
  return null;
end; $$;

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
  perform public.promote_waitlist(b.slot_id);
  return refunded;
end; $$;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- Le coach supprime ou refuse une réservation : on fait aussi avancer la liste d'attente.
create or replace function public.on_booking_freed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.status in ('pending', 'confirmed') and new.status = 'declined' then
    perform public.promote_waitlist(new.slot_id);
  end if;
  return new;
end; $$;
drop trigger if exists bookings_freed on public.bookings;
create trigger bookings_freed after update on public.bookings for each row execute function public.on_booking_freed();

-- Créneaux : places prises + personnes en liste d'attente.
drop function if exists public.slots_with_counts(timestamptz, timestamptz);
create or replace function public.slots_with_counts(from_ts timestamptz, to_ts timestamptz)
returns table (id uuid, starts_at timestamptz, duration_min int, location text, title text, capacity int, activity text, taken int, waiting int)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.duration_min, s.location, s.title, s.capacity, s.activity,
    (select count(*)::int from public.bookings b where b.slot_id = s.id and b.status in ('pending', 'confirmed')),
    (select count(*)::int from public.waitlist w where w.slot_id = s.id)
  from public.slots s
  where s.starts_at >= from_ts and s.starts_at < to_ts
  order by s.starts_at;
$$;
grant execute on function public.slots_with_counts(timestamptz, timestamptz) to authenticated;

---------------------------------------------------------------------------
-- 2. Rappels la veille (18:00 heure suisse en hiver)
---------------------------------------------------------------------------
select cron.unschedule('hmt-eve-reminders') where exists (select 1 from cron.job where jobname = 'hmt-eve-reminders');
select cron.schedule('hmt-eve-reminders', '0 17 * * *', $$select public.call_push('{"type":"eve"}'::jsonb)$$);

---------------------------------------------------------------------------
-- 3. Hydratation et sommeil
---------------------------------------------------------------------------
create table if not exists public.daily_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  water_ml int not null default 0 check (water_ml between 0 and 10000),
  sleep_hours numeric(3,1) check (sleep_hours between 0 and 16),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  updated_at timestamptz not null default now(),
  unique (client_id, day)
);
alter table public.daily_logs enable row level security;
drop policy if exists dl_read on public.daily_logs;
create policy dl_read on public.daily_logs for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists dl_write on public.daily_logs;
create policy dl_write on public.daily_logs for insert to authenticated with check (client_id = auth.uid());
drop policy if exists dl_update on public.daily_logs;
create policy dl_update on public.daily_logs for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
drop policy if exists dl_delete on public.daily_logs;
create policy dl_delete on public.daily_logs for delete to authenticated using (client_id = auth.uid() or public.is_coach());
grant select, insert, update, delete on public.daily_logs to authenticated;
grant all on public.daily_logs to service_role;

-- Objectifs (fixés par le coach, 2 L d'eau et 8 h de sommeil par défaut)
alter table public.profiles add column if not exists water_goal_ml int not null default 2000;
alter table public.profiles add column if not exists sleep_goal_h numeric(3,1) not null default 8;

---------------------------------------------------------------------------
-- 4. CGV et politique de confidentialité
---------------------------------------------------------------------------
alter table public.profiles add column if not exists terms_version text;
alter table public.profiles add column if not exists terms_accepted_at timestamptz;

create or replace function public.accept_terms(p_version text) returns void
language sql security definer set search_path = public as $$
  update public.profiles set terms_version = p_version, terms_accepted_at = now() where id = auth.uid();
$$;
grant execute on function public.accept_terms(text) to authenticated;

select 'ok' as v2;
alter publication supabase_realtime add table public.waitlist;
