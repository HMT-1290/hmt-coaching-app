-- ============================================================================
--  Annulation automatique des cours collectifs sous-remplis
--  Demandé par Eric le 15.12. À exécuter dans l'éditeur SQL Supabase.
-- ============================================================================
--
--  LA RÈGLE
--  Vingt-quatre heures avant un cours COLLECTIF, s'il compte moins de 4 inscrits, le
--  cours est annulé, ses inscrits sont remboursés et prévenus. À 4 inscrits ou
--  plus, rien ne bouge.
--
--  CE QUI N'EST PAS CONCERNÉ
--  Le personal training. Un créneau PT a UNE place : lui appliquer un seuil de
--  4 l'annulerait toujours, sans exception. La règle ne regarde donc que les
--  créneaux à plus d'une place, c'est-à-dire les cours collectifs.
--
--  LE PIÈGE QUI A FAILLI PASSER
--  `cancel_booking` ne rend le crédit que si la séance est à plus de 24 heures,
--  ou si c'est le coach qui annule. La fenêtre s'ouvre JUSTE SOUS les 24 heures,
--  donc cette condition y est FAUSSE d'une poignée de minutes :
--  réutiliser cette fonction aurait fait perdre leur séance à des clients qui
--  n'avaient rien annulé, et leur aurait en plus posé un `late_cancel`. Le
--  remboursement est donc écrit ici, inconditionnel. Ce n'est pas le client qui
--  annule, c'est le studio.
--
--  POURQUOI UNE SEULE VÉRIFICATION, À LA 24e HEURE
--  Vingt-quatre heures : c'est DÉJÀ le délai d'annulation des clients dans l'app
--  (`cancel_booking`). Un seul chiffre des deux côtés, choisi par Eric le 15.12.
--  Le revers est connu et assumé : un cours du matin se decide donc la VEILLE à la
--  même heure. C'est le prix d'un préavis d'une journée pleine.
--  La fenêtre va de 23 h à 24 h avant le cours, et le cron passe toutes les
--  heures : chaque créneau la traverse une fois et une seule. Vérifier en
--  continu jusqu'au dernier moment aurait permis d'annuler un cours à 2 heures
--  du début parce qu'un inscrit s'est désisté — trop tard pour tout le monde.
--  Passé la 24e heure, un cours maintenu est maintenu.
--
--  CE QUI ARRIVE SI LE CRON NE PASSE PAS
--  Rien. Le créneau sort de la fenêtre et garde son cours. Une panne ne peut
--  donc pas annuler les cours d'Eric : elle peut seulement en laisser passer un
--  sous-rempli, ce qu'il voit dans son agenda. C'est le sens où il faut se
--  tromper.
-- ============================================================================

-- Marque qu'un créneau est déjà passé par la règle. Sans elle, une relance
-- manuelle de la fonction rejouerait les remboursements sur des réservations
-- déjà annulées.
alter table public.slots add column if not exists auto_cancelled_at timestamptz;

-- ----------------------------------------------------------------------------
--  1. CE QUI SERAIT ANNULÉ — à lire AVANT d'activer quoi que ce soit
-- ----------------------------------------------------------------------------
-- Ne touche à rien. Donne la liste des cours que la règle annulerait si elle
-- tournait maintenant, avec leur nombre d'inscrits.
create or replace function public.auto_cancel_apercu(p_min int default 4)
returns table (slot_id uuid, starts_at timestamptz, activity text, location text, capacity int, inscrits int)
language sql stable security definer set search_path = public as $$
  select s.id, s.starts_at, s.activity, s.location, s.capacity,
         (select count(*)::int from public.bookings b
           where b.slot_id = s.id and b.status in ('pending', 'confirmed'))
  from public.slots s
  where s.capacity > 1
    and s.auto_cancelled_at is null
    and s.starts_at >= now() + interval '23 hours'
    and s.starts_at <  now() + interval '24 hours'
    and (select count(*) from public.bookings b
          where b.slot_id = s.id and b.status in ('pending', 'confirmed')) < p_min
  order by s.starts_at;
$$;
revoke all on function public.auto_cancel_apercu(int) from public;
grant execute on function public.auto_cancel_apercu(int) to authenticated;

-- ----------------------------------------------------------------------------
--  2. L'ANNULATION
-- ----------------------------------------------------------------------------
create or replace function public.auto_cancel_underbooked(p_min int default 4)
returns int
language plpgsql security definer set search_path = public as $$
declare s record; b record; annules int := 0;
begin
  for s in
    select sl.id, sl.starts_at
    from public.slots sl
    where sl.capacity > 1
      and sl.auto_cancelled_at is null
      and sl.starts_at >= now() + interval '23 hours'
      and sl.starts_at <  now() + interval '24 hours'
      and (select count(*) from public.bookings bb
            where bb.slot_id = sl.id and bb.status in ('pending', 'confirmed')) < p_min
    for update of sl
  loop
    -- Chaque inscrit est remboursé, SANS condition de délai et sans late_cancel.
    for b in
      select id, pass_id, client_id from public.bookings
      where slot_id = s.id and status in ('pending', 'confirmed')
      for update
    loop
      if b.pass_id is not null then
        update public.passes set remaining = least(total, remaining + 1) where id = b.pass_id;
      end if;
      update public.bookings set status = 'cancelled', late_cancel = false where id = b.id;
      -- Prévenir le client. Le trigger `bookings_push` ne prévient que le COACH
      -- sur un passage à « cancelled » ; sans cet appel, le client découvrirait
      -- l'annulation en se présentant au studio.
      perform public.call_push(jsonb_build_object('type', 'slot_cancelled', 'booking_id', b.id));
    end loop;

    -- La liste d'attente de ce créneau n'a plus d'objet : il n'y a plus de cours
    -- dans lequel promouvoir qui que ce soit. Sans ce delete, `promote_waitlist`
    -- aurait pu réinscrire quelqu'un dans un cours annulé.
    delete from public.waitlist where slot_id = s.id;

    -- Le créneau disparaît de l'offre mais RESTE dans l'agenda du coach : Eric
    -- doit voir ce que la règle a annulé pour lui, sinon elle travaille dans son
    -- dos. C'est la même colonne `hidden` que son bouton « Retirer ».
    update public.slots set hidden = true, auto_cancelled_at = now() where id = s.id;
    annules := annules + 1;
  end loop;

  if annules > 0 then
    perform public.call_push(jsonb_build_object('type', 'auto_cancel_report', 'count', annules));
  end if;
  return annules;
end; $$;

-- Personne ne l'appelle à la main : ni un client, ni même le coach depuis l'app.
-- Seul le cron, qui tourne en postgres, y a accès.
revoke all on function public.auto_cancel_underbooked(int) from public, authenticated, anon;

-- ----------------------------------------------------------------------------
--  3. LE CRON — à n'activer QU'APRÈS avoir lu l'aperçu du point 1
-- ----------------------------------------------------------------------------
-- Toutes les heures à la minute 5. La minute 5 et non 0 : les crons de rappel
-- d'Eric partent à l'heure ronde, et deux appels simultanés à `call_push` se
-- disputent la même fonction Edge.
select cron.unschedule('hmt-auto-cancel') where exists (select 1 from cron.job where jobname = 'hmt-auto-cancel');
select cron.schedule('hmt-auto-cancel', '5 * * * *', $$select public.auto_cancel_underbooked(4)$$);

-- ----------------------------------------------------------------------------
--  POUR ARRÊTER LA RÈGLE
--    select cron.unschedule('hmt-auto-cancel');
--  Les cours déjà annulés ne reviennent pas : il faut les republier à la main
--  dans l'agenda (bouton « Remettre dans l'offre »).
-- ----------------------------------------------------------------------------
