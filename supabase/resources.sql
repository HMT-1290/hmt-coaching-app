-- Ressources : dossiers d'information publiés par le coach, lus par les clients.
create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Général',
  summary text,
  body text,
  url text,
  storage_path text,
  lang text not null default 'all' check (lang in ('fr', 'en', 'all')),
  published boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.resources enable row level security;
drop policy if exists resources_read on public.resources;
create policy resources_read on public.resources for select to authenticated using (published or public.is_coach());
drop policy if exists resources_coach_write on public.resources;
create policy resources_coach_write on public.resources for all to authenticated using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.resources to authenticated;
grant all on public.resources to service_role;

insert into storage.buckets (id, name, public) values ('resources', 'resources', false) on conflict (id) do nothing;
drop policy if exists "ressources: lecture" on storage.objects;
create policy "ressources: lecture" on storage.objects for select to authenticated using (bucket_id = 'resources');
drop policy if exists "ressources: coach envoi" on storage.objects;
create policy "ressources: coach envoi" on storage.objects for insert to authenticated with check (bucket_id = 'resources' and public.is_coach());
drop policy if exists "ressources: coach modif" on storage.objects;
create policy "ressources: coach modif" on storage.objects for update to authenticated using (bucket_id = 'resources' and public.is_coach());
drop policy if exists "ressources: coach suppression" on storage.objects;
create policy "ressources: coach suppression" on storage.objects for delete to authenticated using (bucket_id = 'resources' and public.is_coach());
select count(*) as ok from public.resources;
