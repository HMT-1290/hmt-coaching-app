-- Dupliquer un mois de créneaux vers le mois suivant.
--
-- Pourquoi une RPC et pas une boucle côté app : la copie doit être atomique et vérifier
-- l'existant, et surtout elle ne doit jamais toucher aux réservations. Seuls les
-- créneaux sont recopiés. Les inscrits du mois source restent inscrits au mois source :
-- recopier une réservation reviendrait à inscrire quelqu'un à son insu.
--
-- Le report se fait par JOUR DE LA SEMAINE, pas par quantième, décidé par Eric le 10.12.
-- Un cours du 2e lundi de décembre devient le 2e lundi de janvier. C'est ce qui colle à
-- un planning hebdomadaire : reporter par quantième ferait tomber un cours du lundi un
-- jeudi le mois suivant.
--
-- Tout se calcule en heure locale de Genève, et ce n'est pas un détail : les créneaux
-- sont des timestamptz, et un report de mars à avril traverse le changement d'heure.
-- Calculer en UTC décalerait tous les cours d'une heure, sans que personne le remarque
-- avant le jour même.

create or replace function public.duplicate_month(p_source date, p_target date)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz constant text := 'Europe/Zurich';
  r record;
  v_dow int;
  v_rang int;
  v_premier date;
  v_jour date;
  v_debut timestamptz;
  v_cree int := 0;
  v_existant int := 0;
  v_hors_mois int := 0;
  v_passe int := 0;
begin
  if not public.is_coach() then
    raise exception 'not_coach';
  end if;
  -- On se cale sur le premier du mois quoi qu'il arrive : l'appelant peut envoyer
  -- n'importe quelle date du mois sans que le résultat change.
  p_source := date_trunc('month', p_source)::date;
  p_target := date_trunc('month', p_target)::date;
  if p_source = p_target then
    raise exception 'same_month';
  end if;

  for r in
    select s.id, s.duration_min, s.location, s.title, s.capacity, s.activity,
           (s.starts_at at time zone v_tz) as local
    from public.slots s
    where (s.starts_at at time zone v_tz) >= p_source
      and (s.starts_at at time zone v_tz) < (p_source + interval '1 month')
    order by s.starts_at
  loop
    v_dow := extract(isodow from r.local)::int;
    -- Quantième occurrence de ce jour de semaine dans le mois source : le 1er au 7 du
    -- mois donne 1, le 8 au 14 donne 2, et ainsi de suite.
    v_rang := ((extract(day from r.local)::int - 1) / 7) + 1;
    -- Première occurrence du même jour de semaine dans le mois cible.
    v_premier := p_target + ((v_dow - extract(isodow from p_target)::int + 7) % 7);
    v_jour := v_premier + (v_rang - 1) * 7;

    -- Un 5e lundi n'existe pas tous les mois. On ne le déplace pas sur une autre
    -- semaine : on le signale, et le coach décide.
    if v_jour >= (p_target + interval '1 month')::date then
      v_hors_mois := v_hors_mois + 1;
      continue;
    end if;

    v_debut := (v_jour + r.local::time) at time zone v_tz;

    if v_debut < now() then
      v_passe := v_passe + 1;
      continue;
    end if;

    -- Même date, même heure, même lieu, même activité : c'est le même créneau. On ne le
    -- recrée pas, pour qu'une duplication relancée deux fois ne fasse pas de doublons.
    if exists (
      select 1 from public.slots x
      where x.starts_at = v_debut
        and x.location = r.location
        and coalesce(x.activity, '') = coalesce(r.activity, '')
    ) then
      v_existant := v_existant + 1;
      continue;
    end if;

    insert into public.slots (starts_at, duration_min, location, title, capacity, activity)
    values (v_debut, r.duration_min, r.location, r.title, r.capacity, r.activity);
    v_cree := v_cree + 1;
  end loop;

  return jsonb_build_object(
    'cree', v_cree,
    'existant', v_existant,
    'hors_mois', v_hors_mois,
    'passe', v_passe
  );
end;
$$;

revoke all on function public.duplicate_month(date, date) from public, anon;
grant execute on function public.duplicate_month(date, date) to authenticated;
