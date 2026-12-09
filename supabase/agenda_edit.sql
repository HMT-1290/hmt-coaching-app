-- Modifier et supprimer un créneau depuis l'agenda coach.
--
-- À exécuter dans l'éditeur SQL Supabase après agenda.sql, passes.sql et v2_features.sql.
--
-- Pourquoi deux RPC plutôt que des écritures directes sur la table. La politique
-- `slots_coach_write` autorise déjà le coach à modifier et supprimer une ligne de
-- `slots`, et c'est précisément le problème : `bookings.slot_id` est en
-- `on delete cascade`, donc supprimer un créneau détruisait les réservations des
-- clients inscrits. Sans les prévenir, et sans leur rendre la séance débitée de
-- leur carte. Le crédit disparaissait avec la ligne.
--
-- Ces deux fonctions sont le seul chemin propre : elles remboursent, elles
-- préviennent, et elles refusent de réduire la capacité sous le nombre d'inscrits.
--
-- Ce qu'elles ne refusent PAS, volontairement : modifier ou supprimer un créneau
-- déjà passé. Corriger après coup le lieu ou la durée d'une séance qui a eu lieu
-- est légitime, et effacer un vieux créneau créé par erreur aussi. Le garde-fou
-- utile est ailleurs : on ne retire pas une place à quelqu'un qui l'occupe.

---------------------------------------------------------------------------
-- 1. Modifier un créneau
---------------------------------------------------------------------------
create or replace function public.update_slot(
  p_slot uuid,
  p_starts_at timestamptz,
  p_duration int,
  p_location text,
  p_capacity int,
  p_activity text,
  p_title text
) returns int
language plpgsql security definer set search_path = public as $$
declare
  s record;
  pris int;
  bouge boolean;
  coach uuid := auth.uid();
  b record;
  prevenus int := 0;
  avant text;
  apres text;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;

  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'not_found'; end if;

  select count(*)::int into pris
  from public.bookings
  where slot_id = p_slot and status in ('pending', 'confirmed');

  -- Une place ne se retire pas sous les pieds de quelqu'un qui l'occupe.
  if p_capacity < pris then
    raise exception 'capacity_below_booked';
  end if;

  if p_duration < 10 or p_duration > 480 then raise exception 'bad_duration'; end if;
  if p_capacity < 1 or p_capacity > 50 then raise exception 'bad_capacity'; end if;
  if p_activity not in ('yoga', 'pilates', 'functional', 'pt') then raise exception 'bad_activity'; end if;

  -- Le lieu et l'heure sont ce que le client a noté quelque part : s'ils changent,
  -- il doit l'apprendre autrement qu'en rouvrant l'app par hasard.
  bouge := (s.starts_at is distinct from p_starts_at) or (s.location is distinct from p_location);

  avant := to_char(s.starts_at at time zone 'Europe/Zurich', 'DD.MM.YYYY à HH24:MI') || ' (' || s.location || ')';
  apres := to_char(p_starts_at at time zone 'Europe/Zurich', 'DD.MM.YYYY à HH24:MI') || ' (' || p_location || ')';

  update public.slots set
    starts_at = p_starts_at,
    duration_min = p_duration,
    location = p_location,
    capacity = p_capacity,
    activity = p_activity,
    title = nullif(btrim(coalesce(p_title, '')), '')
  where id = p_slot;

  if bouge then
    for b in
      select * from public.bookings
      where slot_id = p_slot and status in ('pending', 'confirmed')
    loop
      -- L'insertion dans `messages` est ce qui déclenche la notification, comme
      -- pour l'activation d'une carte ou le déblocage d'une fiche. On ne passe pas
      -- par call_push directement : ça ferait deux notifications pour un message.
      insert into public.messages (client_id, sender_id, kind, body)
      values (
        b.client_id,
        coach,
        'text',
        'Ta séance a été déplacée. Avant : ' || avant || '. Maintenant : ' || apres ||
        '. Ta réservation reste valable, tu n''as rien à refaire. Écris-moi si ça ne joue pas.'
      );
      prevenus := prevenus + 1;
    end loop;
  end if;

  return prevenus;
end; $$;
grant execute on function public.update_slot(uuid, timestamptz, int, text, int, text, text) to authenticated;

---------------------------------------------------------------------------
-- 2. Supprimer un créneau, en rendant les séances
---------------------------------------------------------------------------
create or replace function public.delete_slot(p_slot uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  s record;
  coach uuid := auth.uid();
  b record;
  rendus int := 0;
  quand text;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;

  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'not_found'; end if;

  quand := to_char(s.starts_at at time zone 'Europe/Zurich', 'DD.MM.YYYY à HH24:MI');

  -- La liste d'attente part EN PREMIER, avant d'annuler quoi que ce soit.
  -- Annuler une réservation fait avancer la liste d'attente (trigger bookings_freed,
  -- qui appelle promote_waitlist) : si on l'effaçait à la fin, on risquerait
  -- d'inscrire quelqu'un sur un créneau qu'on est en train de supprimer, et de lui
  -- débiter une séance au passage. Aujourd'hui le trigger ne se déclenche que sur
  -- le statut « declined » et cancel_booking pose « cancelled », donc le cas ne se
  -- produit pas — mais l'ordre ne doit pas dépendre de ce détail-là.
  delete from public.waitlist where slot_id = p_slot;

  for b in
    select * from public.bookings
    where slot_id = p_slot and status in ('pending', 'confirmed')
  loop
    -- cancel_booking rend la séance à la carte quand c'est le coach qui annule,
    -- quelle que soit l'heure. Elle déclenche aussi la notification d'annulation
    -- par le trigger bookings_push. On la réutilise plutôt que de rejouer sa
    -- logique de crédit ici : une seule règle de remboursement dans la base.
    perform public.cancel_booking(b.id);

    insert into public.messages (client_id, sender_id, kind, body)
    values (
      b.client_id,
      coach,
      'text',
      'La séance du ' || quand || ' est annulée. ' ||
      case when b.pass_id is not null
        then 'Ta séance a été remise sur ta carte, tu peux la réserver à un autre moment.'
        else 'Tu peux réserver un autre créneau dans l''agenda.'
      end || ' Désolé pour le changement.'
    );
    rendus := rendus + 1;
  end loop;

  delete from public.slots where id = p_slot;

  return rendus;
end; $$;
grant execute on function public.delete_slot(uuid) to authenticated;

---------------------------------------------------------------------------
-- 3. Vérification
---------------------------------------------------------------------------
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('update_slot', 'delete_slot')
order by p.proname;
