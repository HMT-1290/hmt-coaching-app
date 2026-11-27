-- Agenda HMT : créneaux publiés par le coach, demandes des clients, validation par le coach.

create table if not exists public.slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null,
  duration_min int not null default 60 check (duration_min between 10 and 480),
  location text not null default 'Nations',
  title text,
  capacity int not null default 1 check (capacity between 1 and 50),
  created_at timestamptz not null default now()
);
create index if not exists slots_starts_at_idx on public.slots (starts_at);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null references public.slots (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  note text,
  reported boolean not null default false,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists bookings_slot_idx on public.bookings (slot_id);
create index if not exists bookings_client_idx on public.bookings (client_id);
create unique index if not exists bookings_one_active_per_client
  on public.bookings (slot_id, client_id) where status in ('pending', 'confirmed');

alter table public.slots enable row level security;
alter table public.bookings enable row level security;

drop policy if exists slots_read on public.slots;
create policy slots_read on public.slots for select to authenticated using (true);
drop policy if exists slots_coach_write on public.slots;
create policy slots_coach_write on public.slots for all to authenticated using (public.is_coach()) with check (public.is_coach());

drop policy if exists bookings_read on public.bookings;
create policy bookings_read on public.bookings for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists bookings_insert on public.bookings;
create policy bookings_insert on public.bookings for insert to authenticated
  with check ((client_id = auth.uid() and status = 'pending') or public.is_coach());
drop policy if exists bookings_update on public.bookings;
create policy bookings_update on public.bookings for update to authenticated
  using (client_id = auth.uid() or public.is_coach()) with check (client_id = auth.uid() or public.is_coach());
drop policy if exists bookings_delete on public.bookings;
create policy bookings_delete on public.bookings for delete to authenticated using (public.is_coach());

-- Contrôles : places disponibles, créneau futur, le client ne peut qu'annuler.
create or replace function public.bookings_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare cap int; taken int; st timestamptz;
begin
  if tg_op = 'UPDATE' and not public.is_coach() then
    if new.status <> 'cancelled' or old.status not in ('pending', 'confirmed')
       or new.slot_id <> old.slot_id or new.client_id <> old.client_id or new.reported <> old.reported then
      raise exception 'not_allowed';
    end if;
  end if;
  if tg_op = 'UPDATE' and new.status is distinct from old.status and new.status in ('confirmed', 'declined') then
    new.decided_at := now();
  end if;
  if new.status in ('pending', 'confirmed') and (tg_op = 'INSERT' or old.status not in ('pending', 'confirmed')) then
    select capacity, starts_at into cap, st from public.slots where id = new.slot_id for update;
    if st < now() then raise exception 'slot_past'; end if;
    select count(*) into taken from public.bookings
      where slot_id = new.slot_id and status in ('pending', 'confirmed') and id <> new.id;
    if taken >= cap then raise exception 'slot_full'; end if;
  end if;
  return new;
end; $$;
drop trigger if exists bookings_guard on public.bookings;
create trigger bookings_guard before insert or update on public.bookings
  for each row execute function public.bookings_guard();

-- Créneaux à venir avec le nombre de places prises (visible par tous les clients, sans leurs noms).
create or replace function public.slots_with_counts(from_ts timestamptz, to_ts timestamptz)
returns table (id uuid, starts_at timestamptz, duration_min int, location text, title text, capacity int, taken int)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.duration_min, s.location, s.title, s.capacity,
    (select count(*)::int from public.bookings b where b.slot_id = s.id and b.status in ('pending', 'confirmed'))
  from public.slots s
  where s.starts_at >= from_ts and s.starts_at < to_ts
  order by s.starts_at;
$$;
grant execute on function public.slots_with_counts(timestamptz, timestamptz) to authenticated;

-- Notifications : nouvelle demande, décision du coach, annulation.
create or replace function public.on_booking_push() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    perform public.call_push(jsonb_build_object('type', 'booking', 'booking_id', new.id, 'event', case when tg_op = 'INSERT' then 'new' else new.status end));
  end if;
  return new;
end; $$;
drop trigger if exists bookings_push on public.bookings;
create trigger bookings_push after insert or update on public.bookings
  for each row execute function public.on_booking_push();

grant all on public.slots, public.bookings to service_role;
grant select, insert, update, delete on public.slots, public.bookings to authenticated;

alter publication supabase_realtime add table public.bookings;
alter publication supabase_realtime add table public.slots;
