-- Validation de l'anamnèse par le coach : débloque toutes les fonctions de l'app pour le client.
alter table public.profiles add column if not exists approved boolean not null default false;
alter table public.profiles add column if not exists approved_at timestamptz;
-- Les comptes existants restent débloqués ; seuls les nouveaux clients passent par la validation.
update public.profiles set approved = true, approved_at = coalesce(approved_at, now()) where approved = false;

-- Seul le coach peut modifier la validation (un client ne peut pas se débloquer lui-même).
create or replace function public.protect_approved() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.approved is distinct from old.approved or new.approved_at is distinct from old.approved_at)
     and auth.uid() is not null and not public.is_coach() then
    new.approved := old.approved;
    new.approved_at := old.approved_at;
  end if;
  return new;
end; $$;
drop trigger if exists profiles_protect_approved on public.profiles;
create trigger profiles_protect_approved before update on public.profiles
  for each row execute function public.protect_approved();
select role, approved, count(*) from public.profiles group by 1, 2;
