-- Planning type repris de Resadmin (semaine du 30 novembre 2026), répété jusqu'à fin décembre.
-- PT U.N = Studio Nations, PT VRSX = Studio Versoix ; cours collectifs à Versoix (6 places).
with tpl(dow, hhmm, activity, location, title, dur, cap) as (values
  -- Lundi
  (1,'07:00','pt','Versoix','Personal training',45,1),(1,'08:00','pt','Nations','Personal training',45,1),
  (1,'08:00','yoga','Versoix','Yoga',45,6),(1,'09:15','pt','Nations','Personal training',45,1),
  (1,'10:15','pt','Versoix','Personal training',45,1),(1,'11:00','pt','Versoix','Personal training',45,1),
  (1,'17:00','pt','Nations','Personal training',45,1),(1,'18:30','yoga','Versoix','Yoga',45,6),
  (1,'19:30','pt','Versoix','Personal training',45,1),(1,'20:15','pt','Versoix','Personal training',45,1),
  -- Mardi
  (2,'07:00','pt','Nations','Personal training',45,1),(2,'08:00','pilates','Versoix','Pilates',45,6),
  (2,'09:00','pt','Nations','Personal training',45,1),(2,'10:00','pt','Nations','Personal training',45,1),
  (2,'11:00','pt','Nations','Personal training',45,1),(2,'17:00','pt','Nations','Personal training',45,1),
  (2,'18:30','pilates','Versoix','Pilates',45,6),(2,'19:30','pt','Versoix','Personal training',45,1),
  (2,'20:15','pt','Versoix','Personal training',45,1),
  -- Mercredi
  (3,'07:00','pt','Versoix','Personal training',45,1),(3,'08:00','pt','Nations','Personal training',45,1),
  (3,'09:15','pt','Nations','Personal training',45,1),(3,'10:15','pt','Versoix','Personal training',45,1),
  (3,'11:00','pt','Versoix','Personal training',45,1),(3,'17:00','pt','Versoix','Personal training',45,1),
  (3,'19:15','pt','Versoix','Personal training',45,1),(3,'20:00','pt','Versoix','Personal training',45,1),
  (3,'20:45','pt','Versoix','Personal training',45,1),
  -- Jeudi
  (4,'08:00','pt','Nations','Personal training',45,1),(4,'08:00','yoga','Versoix','Yoga',45,6),
  (4,'09:00','pt','Nations','Personal training',45,1),(4,'10:00','pt','Nations','Personal training',45,1),
  (4,'11:00','pt','Nations','Personal training',45,1),(4,'17:00','pt','Versoix','Personal training',45,1),
  (4,'18:30','yoga','Versoix','Yoga',45,6),(4,'19:30','pt','Versoix','Personal training',45,1),
  (4,'20:15','pt','Versoix','Personal training',45,1),
  -- Vendredi
  (5,'07:00','pt','Versoix','Personal training',45,1),(5,'08:00','pt','Nations','Personal training',45,1),
  (5,'08:00','pilates','Versoix','Pilates',45,6),(5,'09:15','pt','Nations','Personal training',45,1),
  (5,'10:15','pt','Versoix','Personal training',45,1),(5,'11:00','pt','Versoix','Personal training',45,1),
  (5,'18:30','pilates','Versoix','Pilates',45,6)
),
weeks as (select generate_series(0, 4) as w)
insert into public.slots (starts_at, duration_min, location, title, capacity, activity)
select ((date '2026-11-30' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich', dur, location, title, cap, activity
from tpl, weeks
where ((date '2026-11-30' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich' > now()
  and not exists (
    select 1 from public.slots s
    where s.starts_at = ((date '2026-11-30' + (w * 7) + (dow - 1)) + hhmm::time) at time zone 'Europe/Zurich'
      and s.location = tpl.location and s.activity = tpl.activity);
delete from public.slots where title = 'TEST' and not exists (select 1 from public.bookings b where b.slot_id = slots.id);
select activity, location, count(*) from public.slots group by 1, 2 order by 1, 2;
