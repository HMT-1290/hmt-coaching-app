-- Deux rappels d'habitudes, demandés par Eric le 15.12.
--   · eau : 08:00, 12:00, 16:00 et 20:00 à Genève → « où en es-tu de tes 2,5 L ? »
--   · sommeil : 19:00 et 21:00 à Genève → la nuit d'hier si elle manque, sinon « vise 7 h »
--
-- À exécuter dans l'éditeur SQL Supabase, mais SEULEMENT une fois que les deux
-- handlers `water` et `sleep` sont en ligne dans la fonction `push` (voir
-- supabase/functions/push/A_AJOUTER_rappels_habitudes.md). Sans eux, `call_push`
-- appelle un type que la fonction ne connaît pas : elle répond 400 et personne ne
-- reçoit rien. Aucun dégât, mais le cron tourne pour rien.

-- ─────────────────────────────────────────────────────────────────────────────
-- POURQUOI CES HEURES-LÀ, ET PAS 19:00 ET 11:00
--
-- pg_cron tourne en UTC. Genève est à UTC+1 l'hiver et UTC+2 l'été : une heure
-- fixe en UTC DÉRIVE d'une heure deux fois par an. Il faut donc choisir une heure
-- qui respecte la consigne d'Eric dans les DEUX régimes, pas seulement en
-- décembre, sinon le rappel « avant 20:00 » part à 20:30 dès le mois de mars et
-- personne ne s'en aperçoit avant qu'un client le signale.
--
--   17:30 UTC  →  18:30 en hiver,  19:30 en été.   Les deux avant 20:00.  ✓
--   09:00 UTC  →  10:00 en hiver,  11:00 en été.   Les deux avant midi.   ✓
--
-- Les crons existants (`hmt-daily-reminders` 6:30, `hmt-eve-reminders` 17:00)
-- ont la même dérive. Elle ne les gêne pas, leurs consignes sont larges.
--
-- Les minutes sont décalées de l'heure ronde pour la même raison que
-- `hmt-auto-cancel` : deux appels simultanés à `call_push` se marchent dessus.
-- ─────────────────────────────────────────────────────────────────────────────

select cron.unschedule('hmt-water-reminders') where exists (select 1 from cron.job where jobname = 'hmt-water-reminders');
select cron.unschedule('hmt-sleep-reminders') where exists (select 1 from cron.job where jobname = 'hmt-sleep-reminders');

-- QUATRE PASSAGES, demandes par Eric le 16.12 : 08:00, 12:00, 16:00 et 20:00 a Geneve.
--
-- Le cron tourne TOUTES LES HEURES et c'est la requete qui decide, au lieu de quatre
-- horaires fixes en UTC. Ce n'est pas de la coquetterie : `pg_cron` ne connait que l'UTC,
-- et quatre heures gravees pour l'hiver deviendraient 09:00, 13:00, 17:00 et 21:00 des le
-- passage a l'heure d'ete. Un rappel d'eau a 21:00 ne sert plus a rien, et personne ne
-- s'en apercevrait avant qu'un client le signale. Ici `now() at time zone 'Europe/Zurich'`
-- suit le changement d'heure tout seul, pour toujours.
--
-- Les 20 autres passages de la journee ne font RIEN : le `where` est faux, aucune ligne
-- n'est produite, `call_push` n'est jamais appele. Le cout est nul.
--
-- Minute 0 : verifie libre. `hmt-daily-reminders` est a la minute 30, `hmt-auto-cancel` a
-- la minute 5, et `hmt-eve-reminders` tombe a 17:00 UTC, heure a laquelle Geneve est a 18
-- ou 19 h — hors de la liste, donc sans appel concurrent a `call_push`.
select cron.schedule('hmt-water-reminders', '0 * * * *',
  $$select public.call_push('{"type":"water"}'::jsonb)
    where extract(hour from (now() at time zone 'Europe/Zurich')) in (8, 12, 16, 20)$$);
-- DEUX PASSAGES LE SOIR, 19:00 et 21:00 a Geneve, demandes par Eric le 16.12. Le rappel
-- du matin est supprime : il ne part plus a 10 h.
--
-- Le deplacement n'est pas qu'un changement d'heure, il change le SENS du rappel. A 10 h
-- « note ta nuit » parlait de la nuit qu'on venait de passer. A 19 h, cette nuit-la n'a
-- pas encore eu lieu. Le handler `sleep` envoie donc desormais l'un ou l'autre de deux
-- textes selon l'etat du client : la nuit d'hier si elle manque, la consigne des 7 h pour
-- la nuit qui vient si elle est deja notee.
--
-- Meme mecanique d'heure que l'eau, et pour la meme raison : 19:00 et 21:00 graves en UTC
-- deviendraient 20:00 et 22:00 en ete.
select cron.schedule('hmt-sleep-reminders', '0 * * * *',
  $$select public.call_push('{"type":"sleep"}'::jsonb)
    where extract(hour from (now() at time zone 'Europe/Zurich')) in (19, 21)$$);

-- Vérification : les quatre crons doivent apparaître, actifs.
select jobname, schedule, active from cron.job order by jobname;
