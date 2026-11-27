-- Mesures saisies par le client : poids et mensurations, à la fréquence demandée par le coach.
create table if not exists public.self_measurements (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles (id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1),
  waist_cm numeric(5,1),
  hips_cm numeric(5,1),
  thigh_cm numeric(5,1),
  chest_cm numeric(5,1),
  arm_cm numeric(5,1),
  created_at timestamptz not null default now()
);
create index if not exists self_measurements_client_idx on public.self_measurements (client_id, measured_on);
alter table public.self_measurements enable row level security;
drop policy if exists sm_read on public.self_measurements;
create policy sm_read on public.self_measurements for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists sm_insert on public.self_measurements;
create policy sm_insert on public.self_measurements for insert to authenticated with check (client_id = auth.uid() or public.is_coach());
drop policy if exists sm_update on public.self_measurements;
create policy sm_update on public.self_measurements for update to authenticated using (client_id = auth.uid() or public.is_coach()) with check (client_id = auth.uid() or public.is_coach());
drop policy if exists sm_delete on public.self_measurements;
create policy sm_delete on public.self_measurements for delete to authenticated using (client_id = auth.uid() or public.is_coach());
grant select, insert, update, delete on public.self_measurements to authenticated;
grant all on public.self_measurements to service_role;

-- Fréquence demandée par le coach : none, weekly, biweekly, monthly. Mensurations demandées ou non.
alter table public.profiles add column if not exists measure_frequency text not null default 'none'
  check (measure_frequency in ('none', 'weekly', 'biweekly', 'monthly'));
alter table public.profiles add column if not exists measure_tape boolean not null default true;

-- Seul le coach fixe la fréquence.
create or replace function public.protect_measure_settings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.measure_frequency is distinct from old.measure_frequency or new.measure_tape is distinct from old.measure_tape)
     and auth.uid() is not null and not public.is_coach() then
    new.measure_frequency := old.measure_frequency;
    new.measure_tape := old.measure_tape;
  end if;
  return new;
end; $$;
drop trigger if exists profiles_protect_measure on public.profiles;
create trigger profiles_protect_measure before update on public.profiles
  for each row execute function public.protect_measure_settings();
select count(*) as ok from public.self_measurements;
