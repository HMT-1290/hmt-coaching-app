-- HMT Coaching — modèles de programme assignables
--
-- Problème résolu : la table `programs` exige un `client_id`, donc un programme
-- existe toujours pour quelqu'un. Il n'y avait aucun moyen de garder un programme
-- type réutilisable. Ces trois tables portent le modèle, et `assign_template()`
-- le déplie en `programs` + `workouts` + `workout_exercises` pour un client.
--
-- Un modèle décrit 3 blocs de séances, pas 12 semaines. L'assignation répète
-- chaque bloc sur 4 semaines et réduit le volume sur la 4e semaine de chaque bloc
-- (semaine de contrôle), conformément à la méthode HMT.
--
-- À exécuter une fois dans le SQL Editor de Supabase, après
-- `exercises_seed_programmes.sql`.

create extension if not exists pgcrypto;

-- ---------- Modèles

create table if not exists public.program_templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  goal text not null,
  audience text not null check (audience in ('homme', 'femme')),
  weeks int not null default 12 check (weeks between 1 and 52),
  block_weeks int not null default 4 check (block_weeks between 1 and 12),
  sessions_per_week int not null check (sessions_per_week between 1 and 7),
  summary text,
  vault_note text,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.template_sessions (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.program_templates(id) on delete cascade,
  block int not null check (block between 1 and 6),
  day int not null check (day between 1 and 7),
  title text not null,
  phase text,
  duration_min int,
  notes text,
  position int not null default 0,
  unique (template_id, block, day)
);

create table if not exists public.template_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.template_sessions(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id),
  position int not null default 0,
  sets int not null default 3 check (sets between 1 and 20),
  reps text not null default '10',
  rest_sec int check (rest_sec between 0 and 600),
  notes text
);

create index if not exists template_sessions_template_idx on public.template_sessions (template_id, block, position);
create index if not exists template_items_session_idx on public.template_items (session_id, position);

-- ---------- Sécurité au niveau des lignes
-- Les modèles sont un outil du coach. Un client ne les lit jamais : il lit les
-- `workouts` produits par l'assignation, couverts par leurs propres politiques.

alter table public.program_templates enable row level security;
alter table public.template_sessions enable row level security;
alter table public.template_items enable row level security;

-- Rejouable : la politique est retirée puis recréée.
do $$
declare t text;
begin
  foreach t in array array['program_templates', 'template_sessions', 'template_items'] loop
    execute format('drop policy if exists "%1$s: coach seul" on public.%1$I', t);
    execute format(
      'create policy "%1$s: coach seul" on public.%1$I for all to authenticated using (public.is_coach()) with check (public.is_coach())',
      t
    );
  end loop;
end $$;

-- ---------- Assignation

-- Déplie un modèle pour un client. Renvoie l'identifiant du programme créé.
-- Le coach seul peut l'appeler : la fonction est `security definer`, le contrôle
-- est donc explicite en première ligne.
create or replace function public.assign_template(
  p_template_id uuid,
  p_client_id uuid,
  p_start_date date default current_date,
  p_deactivate_others boolean default true
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tpl public.program_templates;
  v_program_id uuid;
  v_max_block int;
  v_week int;
  v_block int;
  v_is_control boolean;
  v_session record;
  v_workout_id uuid;
  v_title text;
  v_notes text;
begin
  if not public.is_coach() then
    raise exception 'Seul le coach peut assigner un programme type';
  end if;

  select * into v_tpl from public.program_templates where id = p_template_id;
  if not found then
    raise exception 'Modèle introuvable : %', p_template_id;
  end if;
  if not v_tpl.active then
    raise exception 'Modèle désactivé : %', v_tpl.code;
  end if;

  if not exists (select 1 from public.profiles where id = p_client_id and role = 'client') then
    raise exception 'Client introuvable : %', p_client_id;
  end if;

  select max(block) into v_max_block from public.template_sessions where template_id = v_tpl.id;
  if v_max_block is null then
    raise exception 'Le modèle % ne contient aucune séance', v_tpl.code;
  end if;

  if p_deactivate_others then
    update public.programs set active = false where client_id = p_client_id and active;
  end if;

  insert into public.programs (client_id, title, start_date, weeks, active)
  values (p_client_id, v_tpl.title, p_start_date, v_tpl.weeks, true)
  returning id into v_program_id;

  for v_week in 1 .. v_tpl.weeks loop
    -- Bloc courant, borné au dernier bloc du modèle si le programme est plus long
    v_block := least(ceil(v_week::numeric / v_tpl.block_weeks)::int, v_max_block);
    -- Dernière semaine d'un bloc : semaine de contrôle
    v_is_control := (v_week % v_tpl.block_weeks = 0);

    for v_session in
      select * from public.template_sessions
      where template_id = v_tpl.id and block = v_block
      order by position, day
    loop
      v_title := case when v_is_control then 'Contrôle · ' || v_session.title else v_session.title end;
      v_notes := case
        when v_is_control then trim(coalesce(v_session.notes || E'\n\n', '') ||
          'Semaine de contrôle : volume réduit d''environ 40 %, charges maintenues. Mesures refaites cette semaine.')
        else v_session.notes
      end;

      insert into public.workouts (program_id, week, day, title, phase, duration_min, notes, position)
      values (v_program_id, v_week, v_session.day, v_title, v_session.phase, v_session.duration_min, v_notes, v_session.position)
      returning id into v_workout_id;

      insert into public.workout_exercises (workout_id, exercise_id, position, sets, reps, rest_sec, notes)
      select
        v_workout_id,
        i.exercise_id,
        i.position,
        case when v_is_control then greatest(1, round(i.sets * 0.6)::int) else i.sets end,
        i.reps,
        i.rest_sec,
        i.notes
      from public.template_items i
      where i.session_id = v_session.id
      order by i.position;
    end loop;
  end loop;

  return v_program_id;
end;
$$;

revoke all on function public.assign_template(uuid, uuid, date, boolean) from public;
grant execute on function public.assign_template(uuid, uuid, date, boolean) to authenticated;

-- ---------- Contrôle rapide après exécution
-- select code, title, sessions_per_week,
--        (select count(*) from template_sessions s where s.template_id = t.id) as seances,
--        (select count(*) from template_items i
--           join template_sessions s on s.id = i.session_id where s.template_id = t.id) as lignes
-- from program_templates t order by position, code;
