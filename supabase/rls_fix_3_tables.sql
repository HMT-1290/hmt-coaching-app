-- Cloisonnement des 3 tables créées à la main dans le tableau de bord.
-- À NE LANCER QUE SI l'audit (rls_audit.sql) montre un trou. Lire les notes avant.
--
-- Motif repris à l'identique de supabase/measurements.sql : client_id = auth.uid() or public.is_coach().
-- Ne crée aucune table, ne touche à aucune donnée : seulement RLS, politiques et privilèges.
-- Idempotent : relançable sans effet de bord.

-- ---------------------------------------------------------------------------
-- 1. anamneses — le client remplit la sienne, le coach lit et écrit tout
-- ---------------------------------------------------------------------------
alter table public.anamneses enable row level security;

drop policy if exists anamneses_read on public.anamneses;
create policy anamneses_read on public.anamneses for select to authenticated
  using (client_id = auth.uid() or public.is_coach());

drop policy if exists anamneses_insert on public.anamneses;
create policy anamneses_insert on public.anamneses for insert to authenticated
  with check (client_id = auth.uid() or public.is_coach());

drop policy if exists anamneses_update on public.anamneses;
create policy anamneses_update on public.anamneses for update to authenticated
  using (client_id = auth.uid() or public.is_coach())
  with check (client_id = auth.uid() or public.is_coach());

-- Suppression réservée au coach : un client ne doit pas pouvoir effacer son anamnèse signée.
drop policy if exists anamneses_delete on public.anamneses;
create policy anamneses_delete on public.anamneses for delete to authenticated
  using (public.is_coach());

grant select, insert, update, delete on public.anamneses to authenticated;
grant all on public.anamneses to service_role;

-- ---------------------------------------------------------------------------
-- 2. anamnesis_coach_notes — COACH SEUL, en lecture comme en écriture
--    Ce sont tes notes sur le client. Il ne doit jamais les lire.
--    Dans l'app, le garde-fou est côté écran (if (isCoach)) : ça ne protège rien
--    au niveau de la base. C'est cette politique qui protège.
-- ---------------------------------------------------------------------------
alter table public.anamnesis_coach_notes enable row level security;

drop policy if exists acn_coach_only on public.anamnesis_coach_notes;
create policy acn_coach_only on public.anamnesis_coach_notes for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.anamnesis_coach_notes to authenticated;
grant all on public.anamnesis_coach_notes to service_role;

-- ---------------------------------------------------------------------------
-- 3. kinvent_tests — le client lit les siens, le coach saisit
-- ---------------------------------------------------------------------------
alter table public.kinvent_tests enable row level security;

drop policy if exists kinvent_read on public.kinvent_tests;
create policy kinvent_read on public.kinvent_tests for select to authenticated
  using (client_id = auth.uid() or public.is_coach());

-- Écriture réservée au coach : les tests de force sont mesurés au studio, pas saisis par le client.
drop policy if exists kinvent_write on public.kinvent_tests;
create policy kinvent_write on public.kinvent_tests for all to authenticated
  using (public.is_coach()) with check (public.is_coach());

grant select, insert, update, delete on public.kinvent_tests to authenticated;
grant all on public.kinvent_tests to service_role;

-- ---------------------------------------------------------------------------
-- Contrôle immédiat : doit rendre 3 lignes, rls_actif = true, nb_politiques > 0
-- ---------------------------------------------------------------------------
select c.relname as table_name, c.relrowsecurity as rls_actif, count(pol.polname) as nb_politiques
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy pol on pol.polrelid = c.oid
where n.nspname = 'public'
  and c.relname in ('anamneses', 'anamnesis_coach_notes', 'kinvent_tests')
group by 1, 2 order by 1;
