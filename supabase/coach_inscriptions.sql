-- Le coach inscrit et retire un client lui-même.
--
-- Demandé par Eric le 11.12 : « ajouter ou supprimer des inscriptions de clients sur des
-- créneaux ». Ce fichier ajoute les deux gestes qui manquaient. Les trois autres existaient
-- déjà et n'ont pas été retouchés :
--   - supprimer un créneau entier -> delete_slot (agenda_edit.sql)
--   - supprimer une carte attribuée par erreur -> aucune fonction nécessaire, la politique
--     `passes_coach_write ... for all` autorise déjà le coach à effacer une ligne de
--     `passes`. La clé étrangère `bookings.pass_id` est `on delete set null` : les séances
--     déjà réservées avec cette carte RESTENT, le client garde sa place, et plus aucun
--     remboursement ne peut partir vers une carte qui n'existe plus. C'est ce qu'Eric a
--     choisi parmi trois lectures possibles.
--   - retirer un abonnement de coaching en ligne -> ce n'est pas une carte, c'est la case
--     `coaching_modes` du profil, déjà décochable depuis la fiche du client.
--
-- Tout s'exécute dans UNE transaction : soit les deux fonctions passent, soit rien ne bouge.
begin;

---------------------------------------------------------------------------
-- 1. Inscrire un client à sa place
---------------------------------------------------------------------------
-- `book_slot` travaille sur `auth.uid()` : appelée par le coach, elle l'inscrirait LUI.
-- D'où cette jumelle, qui prend le client en paramètre. Elle garde la règle de crédit de
-- `book_slot` sans la dupliquer dans l'esprit : une séance part de la carte du client,
-- choisie comme pour une réservation normale (celle qui expire le plus tôt), et sans carte
-- valable l'inscription est REFUSÉE. Eric l'a tranché le 11.12 : il ne veut pas d'une porte
-- qui inscrit sans décompter, sinon les séances payées cessent d'être comptées dès qu'il
-- s'en mêle.
--
-- Deux garde-fous ne sont PAS écrits ici parce qu'ils sont déjà dans le trigger
-- `bookings_guard`, qui s'applique au coach comme à tout le monde : un créneau complet et
-- un créneau passé font échouer l'insert (`slot_full`, `slot_past`). La carte est décrémentée
-- AVANT l'insert, et c'est sans danger : l'exception remonte, la transaction est annulée,
-- le crédit revient. Même ordre que `book_slot`.
--
-- Une différence volontaire avec `book_slot` : un créneau RETIRÉ DE L'OFFRE (`hidden`) reste
-- inscriptible par le coach. « Retiré de l'offre » veut dire « je ne le propose plus à mes
-- clients », pas « je ne peux plus y mettre personne ».
create or replace function public.coach_book_slot(p_slot uuid, p_client uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  s record;
  p record;
  bid uuid;
  quand text;
  coach uuid := auth.uid();
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;

  select * into s from public.slots where id = p_slot for update;
  if not found then raise exception 'slot_not_found'; end if;

  if not exists (select 1 from public.profiles where id = p_client) then
    raise exception 'client_not_found';
  end if;

  if exists (
    select 1 from public.bookings
    where slot_id = p_slot and client_id = p_client and status in ('pending', 'confirmed')
  ) then raise exception 'already_booked'; end if;

  select * into p from public.passes
    where client_id = p_client and status = 'active' and remaining > 0
      and kind = public.credit_kind(s.activity)
      and (valid_until is null or valid_until >= (s.starts_at at time zone 'Europe/Zurich')::date)
    order by valid_until nulls last, created_at
    limit 1 for update;
  if not found then raise exception 'no_credit'; end if;

  update public.passes set remaining = remaining - 1 where id = p.id;

  insert into public.bookings (slot_id, client_id, status, pass_id)
    values (p_slot, p_client, 'confirmed', p.id)
    returning id into bid;

  -- Le client attendait peut-être une place sur ce créneau : il l'a, il sort de la file.
  delete from public.waitlist where slot_id = p_slot and client_id = p_client;

  -- Le trigger `bookings_push` envoie déjà une notification sur l'insert, mais 8 clients
  -- sur 12 n'ont pas activé les notifications (vérifié en base le 11.12). Le message laisse
  -- une trace durable dans la conversation, que le client finira par voir. Même choix que
  -- `delete_slot`, qui annule ET écrit.
  quand := to_char(s.starts_at at time zone 'Europe/Zurich', 'DD.MM.YYYY à HH24:MI');
  insert into public.messages (client_id, sender_id, kind, body)
  values (
    p_client, coach, 'text',
    'Je t''ai inscrit à la séance du ' || quand || ' (' || s.location || '). ' ||
    'Une séance a été décomptée de ta carte « ' || p.label || ' », il t''en reste ' ||
    (p.remaining - 1) || '.'
  );

  return bid;
end; $$;
revoke all on function public.coach_book_slot(uuid, uuid) from public, anon;
grant execute on function public.coach_book_slot(uuid, uuid) to authenticated;

---------------------------------------------------------------------------
-- 2. Retirer un client, en choisissant ce que ça lui coûte
---------------------------------------------------------------------------
-- `cancel_booking` existe et accepte déjà le coach sur n'importe quelle réservation, mais
-- elle rend TOUJOURS la séance quand c'est lui qui annule, même à moins de 24 h. Eric veut
-- pouvoir ne pas rembourser (un client qui ne vient pas) et retirer quelqu'un sans lui
-- écrire (il vient de l'avoir au téléphone). D'où les deux paramètres.
--
-- `cancel_booking` n'est pas touchée : c'est elle que les clients appellent et que
-- `delete_slot` réutilise. Deux chemins, deux responsabilités.
--
-- `late_cancel` reste posé quand la séance n'est PAS rendue : c'est exactement ce que la
-- colonne dit, le client a perdu une séance. Les statistiques continuent de compter juste.
create or replace function public.coach_cancel_booking(
  p_booking uuid,
  p_refund boolean default true,
  p_notify boolean default true
) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  b record;
  st timestamptz;
  quand text;
  coach uuid := auth.uid();
  rendu boolean := false;
begin
  if not public.is_coach() then raise exception 'forbidden'; end if;

  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'not_found'; end if;
  if b.status not in ('pending', 'confirmed') then return false; end if;

  select starts_at into st from public.slots where id = b.slot_id;

  if p_refund and b.pass_id is not null then
    update public.passes set remaining = least(total, remaining + 1) where id = b.pass_id;
    rendu := true;
  end if;

  update public.bookings
    set status = 'cancelled', late_cancel = (b.pass_id is not null and not rendu)
    where id = p_booking;

  -- La place libérée revient à la file d'attente, comme pour toute annulation.
  perform public.promote_waitlist(b.slot_id);

  if p_notify then
    quand := to_char(st at time zone 'Europe/Zurich', 'DD.MM.YYYY à HH24:MI');
    insert into public.messages (client_id, sender_id, kind, body)
    values (
      b.client_id, coach, 'text',
      'Je t''ai retiré de la séance du ' || quand || '. ' ||
      case when rendu
        then 'Ta séance a été remise sur ta carte, tu peux la réserver à un autre moment.'
        else 'Écris-moi si tu veux en replacer une autre.'
      end
    );
  end if;

  return rendu;
end; $$;
revoke all on function public.coach_cancel_booking(uuid, boolean, boolean) from public, anon;
grant execute on function public.coach_cancel_booking(uuid, boolean, boolean) to authenticated;

commit;

---------------------------------------------------------------------------
-- 3. Vérification
---------------------------------------------------------------------------
select p.proname, pg_get_function_identity_arguments(p.oid) as args
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('coach_book_slot', 'coach_cancel_booking')
order by p.proname;
