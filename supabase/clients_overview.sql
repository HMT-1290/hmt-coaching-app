-- Ce que la liste des clients doit dire d'un client, en UNE requete.
--
-- Demande par Eric le 11.12, en regardant une maquette : sa liste affichait le nom puis
-- l'EMAIL, qui ne lui apprend rien sur douze personnes qu'il connait toutes. A la place :
-- le programme en cours, la semaine ou en est le client, et la derniere fois qu'il s'est
-- servi de l'app.
--
-- Pourquoi une fonction et pas quatre requetes cote app : il y a douze clients et quatre
-- sources d'activite. En lisant client par client, la liste coute 48 allers-retours au
-- chargement. Ici c'est un seul appel, quel que soit le nombre de clients.
--
-- CE QUI COMPTE COMME ACTIVITE, et c'est un choix, pas une evidence : une seance faite,
-- un repas note, une ligne d'hydratation, ou un message ECRIT PAR LE CLIENT. Autrement
-- dit « il s'est servi de l'app ». Un message du coach ne compte pas : sinon ecrire a un
-- client inactif le ferait passer pour actif, ce qui est exactement l'inverse de ce que
-- cette colonne sert a voir.
--
-- Pas de pourcentage de progression ici. Eric en voulait un, vu sur la maquette. Aucune
-- donnee de l'app ne le definit : progression du poids, de la masse grasse Biody, de la
-- force au Kinvent, de l'assiduite ? Chacun des quatre objectifs la mesurerait autrement.
-- « Semaine 5 sur 12 » se calcule depuis `programs.start_date` et dit plus, sans inventer.
begin;

create or replace function public.clients_overview()
returns table (
  client_id uuid,
  program_title text,
  program_start date,
  program_weeks int,
  last_activity date
)
language plpgsql stable security definer set search_path = public as $$
begin
  -- Reservee au coach. Elle est security definer : sans cette garde, n'importe quel client
  -- connecte lirait le programme et l'activite de tous les autres.
  if not public.is_coach() then raise exception 'forbidden'; end if;

  return query
  select
    p.id,
    pr.title,
    pr.start_date,
    pr.weeks,
    -- `greatest` ignore les NULL sous PostgreSQL et ne rend NULL que si TOUT est NULL :
    -- un client qui n'a jamais rien fait ressort sans date, et la liste dira « jamais ».
    greatest(
      (select max(w.performed_on) from public.workout_logs w where w.client_id = p.id),
      (select max(d.day) from public.daily_logs d where d.client_id = p.id),
      (select max(f.eaten_on) from public.food_entries f where f.client_id = p.id),
      (select max((m.created_at at time zone 'Europe/Zurich')::date)
         from public.messages m where m.client_id = p.id and m.sender_id = p.id)
    )
  from public.profiles p
  -- `left join lateral` : un client SANS programme actif doit quand meme sortir de la
  -- liste. Avec une jointure normale il disparaissait, et le coach perdait de vue les
  -- clients qui n'ont pas encore de programme — ceux dont il doit justement s'occuper.
  left join lateral (
    select title, start_date, weeks
    from public.programs
    where client_id = p.id and active
    order by created_at desc
    limit 1
  ) pr on true
  where p.role = 'client';
end; $$;

revoke all on function public.clients_overview() from public, anon;
grant execute on function public.clients_overview() to authenticated;

commit;

---------------------------------------------------------------------------
-- Verification
---------------------------------------------------------------------------
select * from public.clients_overview();
