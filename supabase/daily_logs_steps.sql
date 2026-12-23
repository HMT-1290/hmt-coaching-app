-- Les pas du jour, dans la ligne qui porte deja l'eau et le sommeil.
--
-- UNE SEULE instruction, et c'est voulu. Pas de SELECT de verification a la suite :
-- dans l'editeur SQL de Supabase `auth.uid()` est NULL, une verification qui s'appuie
-- dessus echoue, et comme l'editeur enveloppe le tout dans une transaction, son echec
-- ANNULE la migration qu'elle etait censee controler. La colonne se verifie apres coup,
-- dans le Table Editor.
--
-- `steps` est volontairement NULLABLE, a la difference de `water_ml` qui vaut 0 par
-- defaut. Zero pas et « pas encore saisi » ne sont pas la meme chose : un zero par
-- defaut ferait descendre la moyenne hebdomadaire de tous les jours non renseignes.
-- Le plafond de 200 000 n'est pas decoratif, c'est un garde-fou de saisie : le record
-- du monde sur 24 h tourne autour de 120 000.
alter table public.daily_logs
  add column if not exists steps int check (steps between 0 and 200000);

-- Sans apostrophe a l'interieur de la chaine, et c'est delibere : l'editeur SQL de
-- Supabase est un Monaco qui ferme les guillemets tout seul, et un '' tape a la main
-- en ressort double une seconde fois.
comment on column public.daily_logs.steps is 'Pas du jour, saisis a la main par le client. Destines a la synchro Sante quand app sera native.';

-- Passe en production le 23.12.2026, les deux instructions, « Success. No rows returned ».
