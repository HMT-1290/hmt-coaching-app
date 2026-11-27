-- Ressources payantes : chaque dossier peut avoir un prix et un lien de paiement.
-- Le contenu (texte + PDF) n'est lisible qu'après déblocage par le coach.
alter table public.resources add column if not exists price_chf numeric(10,2);
alter table public.resources add column if not exists pay_url text;

create table if not exists public.resource_access (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources (id) on delete cascade,
  client_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'requested' check (status in ('requested', 'granted', 'declined')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (resource_id, client_id)
);
alter table public.resource_access enable row level security;
drop policy if exists ra_read on public.resource_access;
create policy ra_read on public.resource_access for select to authenticated using (client_id = auth.uid() or public.is_coach());
drop policy if exists ra_insert on public.resource_access;
create policy ra_insert on public.resource_access for insert to authenticated with check ((client_id = auth.uid() and status = 'requested') or public.is_coach());
drop policy if exists ra_update on public.resource_access;
create policy ra_update on public.resource_access for update to authenticated using (public.is_coach()) with check (public.is_coach());
drop policy if exists ra_delete on public.resource_access;
create policy ra_delete on public.resource_access for delete to authenticated using (public.is_coach());
grant select, insert, update, delete on public.resource_access to authenticated;
grant all on public.resource_access to service_role;

-- Le contenu n'est plus lisible directement : seules les colonnes de présentation le sont.
revoke select on public.resources from authenticated;
grant select (id, title, category, summary, url, lang, published, position, created_at, updated_at, price_chf, pay_url) on public.resources to authenticated;

create or replace function public.has_resource_access(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_coach()
    or exists (select 1 from public.resources r where r.id = rid and r.published and r.pay_url is null and r.price_chf is null)
    or exists (select 1 from public.resource_access a where a.resource_id = rid and a.client_id = auth.uid() and a.status = 'granted');
$$;

create or replace function public.get_resource_content(rid uuid)
returns table (body text, storage_path text, unlocked boolean)
language sql stable security definer set search_path = public as $$
  select case when public.has_resource_access(rid) then r.body end,
         case when public.has_resource_access(rid) then r.storage_path end,
         public.has_resource_access(rid)
  from public.resources r where r.id = rid and (r.published or public.is_coach());
$$;
grant execute on function public.has_resource_access(uuid) to authenticated;
grant execute on function public.get_resource_content(uuid) to authenticated;

-- PDF des ressources : lisibles seulement si le dossier est débloqué.
create or replace function public.can_read_resource_file(path text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_coach() or exists (
    select 1 from public.resources r where r.storage_path = path and public.has_resource_access(r.id));
$$;
grant execute on function public.can_read_resource_file(text) to authenticated;
drop policy if exists "ressources: lecture" on storage.objects;
create policy "ressources: lecture" on storage.objects for select to authenticated
  using (bucket_id = 'resources' and public.can_read_resource_file(name));

-- Toutes les ressources deviennent payantes avec le lien fourni.
update public.resources set pay_url = 'https://pay.sumup.com/b2c/QNMVSTY0', updated_at = now() where pay_url is null;
select title, pay_url from public.resources order by category, position;
