-- Formats de coaching choisis par le client (plusieurs possibles) : online, nations, versoix.
alter table public.profiles add column if not exists coaching_modes text[] not null default '{}';

create or replace function public.set_coaching_modes(modes text[], target uuid default null)
returns text[] language plpgsql security definer set search_path = public as $$
declare who uuid := coalesce(target, auth.uid()); clean text[];
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if who <> auth.uid() and not public.is_coach() then raise exception 'forbidden'; end if;
  select coalesce(array_agg(distinct m order by m), '{}') into clean
    from unnest(modes) m where m in ('online', 'nations', 'versoix');
  update public.profiles set coaching_modes = clean where id = who;
  return clean;
end; $$;
grant execute on function public.set_coaching_modes(text[], uuid) to authenticated;
