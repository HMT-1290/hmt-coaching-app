-- Créneaux PT « orange » de Resadmin : ouverts, en visio ou au studio (Nations ou Versoix) au choix du client.
with tpl(dow, hhmm, dur) as (values
  (1,'14:15',60),(1,'16:00',45),
  (2,'12:00',45),(2,'16:00',45),
  (3,'08:00',45),(3,'12:00',45),(3,'16:00',45),
  (4,'12:00',45),(4,'16:00',45),
  (5,'12:00',45)
),
weeks as (select generate_series(0, 4) as w)
insert into public.slots (starts_at, duration_min, location, title, capacity, activity)
select ((date '2026-11-30' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich', dur,
       'Visio, Nations ou Versoix', 'Personal training', 1, 'pt'
from tpl, weeks
where not exists (
  select 1 from public.slots s
  where s.starts_at = ((date '2026-11-30' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich'
    and s.location = 'Visio, Nations ou Versoix');
select to_char(starts_at at time zone 'Europe/Zurich', 'Dy HH24:MI') as creneau, count(*) from public.slots
where location = 'Visio, Nations ou Versoix' group by 1 order by min(starts_at);
