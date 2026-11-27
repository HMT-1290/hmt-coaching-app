-- Offres payantes (liens de paiement externes) affichées dans l'onglet Paiement.
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  price_chf numeric(10,2),
  period text,
  url text,
  active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.offers enable row level security;
drop policy if exists offers_read on public.offers;
create policy offers_read on public.offers for select to authenticated using (active or public.is_coach());
drop policy if exists offers_coach_write on public.offers;
create policy offers_coach_write on public.offers for all to authenticated using (public.is_coach()) with check (public.is_coach());
grant select, insert, update, delete on public.offers to authenticated;
grant all on public.offers to service_role;
insert into public.offers (title, description, period, url, position)
select 'Online coaching · 1 mois',
'- Programme d''entraînement personnalisé dans l''app
- Suivi des séances, charges et effort ressenti
- Plan alimentaire calculé depuis ton bilan et ton objectif
- Messagerie avec ton coach (texte, photos, vidéos, vocaux)
- Appels de suivi WhatsApp
- Accès aux ressources HMT', '1 mois', 'https://pay.sumup.com/b2c/Q4KJY6QK', 1
where not exists (select 1 from public.offers);
update public.offers set url = 'https://pay.sumup.com/b2c/Q4KJY6QK' where title = 'Online coaching · 1 mois';
select id, title, url from public.offers;
