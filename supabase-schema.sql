-- HMT Coaching — schéma initial
-- Rôles : 'coach' (Eric) et 'client'. Chaque client ne voit que ses données ; le coach voit tout.

create extension if not exists pgcrypto;

-- ---------- Profils
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'client' check (role in ('client','coach')),
  full_name text,
  email text,
  phone text,
  lang text not null default 'fr' check (lang in ('fr','en')),
  goal text,
  start_weight_kg numeric(5,1),
  target_weight_kg numeric(5,1),
  daily_kcal_target int,
  protein_target_g int,
  carbs_target_g int,
  fat_target_g int,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.is_coach()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'coach');
$$;

-- Crée le profil automatiquement à la première connexion
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Un client ne peut pas se donner le rôle coach
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_coach() then
    raise exception 'Seul le coach peut changer un rôle';
  end if;
  return new;
end;
$$;
create trigger profiles_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- ---------- Bibliothèque d'exercices
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  name_fr text not null,
  name_en text,
  category text,
  equipment text,
  youtube_id text,
  video_credit text,
  cues text,
  created_at timestamptz not null default now()
);

-- ---------- Programmes
create table public.programs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'HMT Transform 12',
  start_date date not null default current_date,
  weeks int not null default 12,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.programs(id) on delete cascade,
  week int not null,
  day int not null,
  title text not null,
  phase text,
  duration_min int,
  notes text,
  position int not null default 0
);

create table public.workout_exercises (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position int not null default 0,
  sets int not null default 3,
  reps text not null default '10',
  rest_sec int default 60,
  notes text
);

-- ---------- Suivi des séances
create table public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  workout_id uuid references public.workouts(id) on delete set null,
  performed_on date not null default current_date,
  completed boolean not null default false,
  rpe int check (rpe between 1 and 10),
  notes text,
  created_at timestamptz not null default now()
);

create table public.set_logs (
  id uuid primary key default gen_random_uuid(),
  log_id uuid not null references public.workout_logs(id) on delete cascade,
  workout_exercise_id uuid references public.workout_exercises(id) on delete set null,
  set_no int not null,
  weight_kg numeric(6,2),
  reps int,
  done boolean not null default true
);

-- ---------- Nutrition (saisie par le client)
create table public.food_entries (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  eaten_on date not null default current_date,
  meal text not null check (meal in ('breakfast','lunch','snack','dinner')),
  name text not null,
  barcode text,
  grams numeric(7,1),
  kcal numeric(7,1),
  protein_g numeric(6,1),
  carbs_g numeric(6,1),
  fat_g numeric(6,1),
  created_at timestamptz not null default now()
);

-- ---------- Mesures et bilans
create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  measured_on date not null default current_date,
  weight_kg numeric(5,1),
  fat_pct numeric(4,1),
  muscle_kg numeric(5,1),
  waist_cm numeric(5,1),
  notes text,
  created_at timestamptz not null default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  kind text not null default 'bilan',
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table public.progress_photos (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  taken_on date not null default current_date,
  storage_path text not null,
  created_at timestamptz not null default now()
);

-- ---------- Messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'text' check (kind in ('text','image','video','audio','pdf')),
  body text,
  storage_path text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_client_idx on public.messages (client_id, created_at);

-- ---------- Rappels (jetons de notification)
create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  token text not null unique,
  platform text,
  created_at timestamptz not null default now()
);

-- ---------- Sécurité au niveau des lignes
alter table public.profiles enable row level security;
alter table public.exercises enable row level security;
alter table public.programs enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_logs enable row level security;
alter table public.set_logs enable row level security;
alter table public.food_entries enable row level security;
alter table public.body_metrics enable row level security;
alter table public.documents enable row level security;
alter table public.progress_photos enable row level security;
alter table public.messages enable row level security;
alter table public.push_tokens enable row level security;

-- Profils
create policy "profil: lire le sien ou coach" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_coach());
create policy "profil: modifier le sien ou coach" on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_coach()) with check (id = auth.uid() or public.is_coach());

-- Exercices : lecture pour tous les connectés, écriture coach
create policy "exercices: lecture" on public.exercises for select to authenticated using (true);
create policy "exercices: coach écrit" on public.exercises for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

-- Tables possédées par un client (client_id)
do $$
declare t text;
begin
  foreach t in array array['programs','workout_logs','food_entries','body_metrics','documents','progress_photos'] loop
    execute format('create policy "%1$s: lecture" on public.%1$I for select to authenticated using (client_id = auth.uid() or public.is_coach())', t);
    execute format('create policy "%1$s: coach écrit" on public.%1$I for all to authenticated using (public.is_coach()) with check (public.is_coach())', t);
  end loop;
end $$;

-- Ce que le client peut écrire lui-même
create policy "workout_logs: client écrit" on public.workout_logs for insert to authenticated with check (client_id = auth.uid());
create policy "workout_logs: client modifie" on public.workout_logs for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "food: client écrit" on public.food_entries for insert to authenticated with check (client_id = auth.uid());
create policy "food: client modifie" on public.food_entries for update to authenticated using (client_id = auth.uid()) with check (client_id = auth.uid());
create policy "food: client supprime" on public.food_entries for delete to authenticated using (client_id = auth.uid());
create policy "metrics: client écrit" on public.body_metrics for insert to authenticated with check (client_id = auth.uid());
create policy "photos: client écrit" on public.progress_photos for insert to authenticated with check (client_id = auth.uid());
create policy "photos: client supprime" on public.progress_photos for delete to authenticated using (client_id = auth.uid());

-- Séances et exercices d'un programme : visibles par le client du programme
create policy "workouts: lecture" on public.workouts for select to authenticated
  using (public.is_coach() or exists (select 1 from public.programs p where p.id = program_id and p.client_id = auth.uid()));
create policy "workouts: coach écrit" on public.workouts for all to authenticated
  using (public.is_coach()) with check (public.is_coach());
create policy "workout_exercises: lecture" on public.workout_exercises for select to authenticated
  using (public.is_coach() or exists (
    select 1 from public.workouts w join public.programs p on p.id = w.program_id
    where w.id = workout_id and p.client_id = auth.uid()));
create policy "workout_exercises: coach écrit" on public.workout_exercises for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

-- Séries notées : via le journal de séance du client
create policy "set_logs: lecture et écriture" on public.set_logs for all to authenticated
  using (public.is_coach() or exists (select 1 from public.workout_logs l where l.id = log_id and l.client_id = auth.uid()))
  with check (public.is_coach() or exists (select 1 from public.workout_logs l where l.id = log_id and l.client_id = auth.uid()));

-- Messages : conversation entre un client et le coach
create policy "messages: lecture" on public.messages for select to authenticated
  using (client_id = auth.uid() or public.is_coach());
create policy "messages: envoi" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and (client_id = auth.uid() or public.is_coach()));
create policy "messages: marquer lu" on public.messages for update to authenticated
  using (client_id = auth.uid() or public.is_coach()) with check (client_id = auth.uid() or public.is_coach());

-- Jetons de notification
create policy "push: les siens" on public.push_tokens for all to authenticated
  using (user_id = auth.uid() or public.is_coach()) with check (user_id = auth.uid());

-- Messages en temps réel
alter publication supabase_realtime add table public.messages;

-- ---------- Stockage des fichiers (privé) : un dossier par client, ex. <client_id>/bilan.pdf
insert into storage.buckets (id, name, public) values
  ('documents','documents', false),
  ('chat','chat', false),
  ('progress-photos','progress-photos', false)
on conflict (id) do nothing;

create policy "fichiers: lecture" on storage.objects for select to authenticated
  using (bucket_id in ('documents','chat','progress-photos')
         and (public.is_coach() or (storage.foldername(name))[1] = auth.uid()::text));
create policy "fichiers: envoi" on storage.objects for insert to authenticated
  with check (bucket_id in ('chat','progress-photos','documents')
         and (public.is_coach() or ((storage.foldername(name))[1] = auth.uid()::text and bucket_id <> 'documents')));
create policy "fichiers: suppression" on storage.objects for delete to authenticated
  using (bucket_id in ('documents','chat','progress-photos')
         and (public.is_coach() or ((storage.foldername(name))[1] = auth.uid()::text and bucket_id <> 'documents')));

-- ---------- Accès API (la sécurité reste assurée par les règles ci-dessus)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_coach() to authenticated;
