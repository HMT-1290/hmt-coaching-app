-- Functional training (Studio Versoix, 6 places) : mercredi 8:00 et 18:30 et samedi 9:00 et 10:30 (45 min).
with tpl(dow, hhmm, dur) as (values (3,'08:00',45),(3,'18:30',45),(6,'09:00',45),(6,'10:30',45)),
weeks as (select generate_series(0, 5) as w)
insert into public.slots (starts_at, duration_min, location, title, capacity, activity)
select ((date '2026-11-23' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich', dur, 'Versoix', 'Functional training', 6, 'functional'
from tpl, weeks
where ((date '2026-11-23' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich' > now()
  and not exists (
    select 1 from public.slots s
    where s.starts_at = ((date '2026-11-23' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich'
      and s.activity = 'functional');
select to_char(starts_at at time zone 'Europe/Zurich', 'Dy DD Mon HH24:MI') as creneau, duration_min, location from public.slots where activity = 'functional' order by starts_at;
