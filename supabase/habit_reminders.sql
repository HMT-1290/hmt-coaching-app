-- Deux rappels d'habitudes, demandés par Eric le 15.12.
--   · le soir AVANT 20:00  → « note ce que tu as bu »
--   · le lendemain AVANT midi → « note ta nuit »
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

select cron.schedule('hmt-water-reminders', '30 17 * * *', $$select public.call_push('{"type":"water"}'::jsonb)$$);
select cron.schedule('hmt-sleep-reminders', '0 9 * * *',   $$select public.call_push('{"type":"sleep"}'::jsonb)$$);

-- Vérification : les quatre crons doivent apparaître, actifs.
select jobname, schedule, active from cron.job order by jobname;
