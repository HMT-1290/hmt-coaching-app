-- Dix secondes pour savoir où ça coince.
-- À coller TEL QUEL dans l'éditeur SQL Supabase, projet mspohtleqhhgfscosobf,
-- SANS rien sélectionner dans la zone de texte avant de cliquer sur Run.
-- (Si une partie du texte est surlignée, l'éditeur n'exécute QUE ce qui est surligné.
--  C'est la cause la plus fréquente d'un « je l'ai exécuté » qui ne crée rien.)

-- ── 1. Les fonctions existent-elles vraiment ? ──────────────────────────────
-- Résultat attendu : DEUX lignes, coach_book_slot et coach_cancel_booking.
-- Zéro ligne = le fichier n'est pas passé, la transaction a été annulée.
select p.proname as fonction, pg_get_function_identity_arguments(p.oid) as parametres
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('coach_book_slot', 'coach_cancel_booking', 'clients_overview')
order by p.proname;

-- ── 2. Si l'étape 1 montre bien les fonctions, c'est le cache de l'API ──────
-- PostgREST garde en mémoire la liste des fonctions. Cette ligne lui dit de la
-- relire. Sans danger, elle ne modifie aucune donnée.
notify pgrst, 'reload schema';

-- ── 3. Si l'étape 1 ne montre RIEN ─────────────────────────────────────────
-- Alors coach_inscriptions.sql n'a jamais abouti. Relance-le en entier, et
-- regarde le panneau de résultat EN BAS : s'il affiche une erreur en rouge,
-- envoie-la moi telle quelle. Tout le fichier est dans une seule transaction,
-- donc la moindre erreur annule la totalité : il n'y a pas de demi-exécution,
-- c'est tout ou rien.
--
-- Deux pièges classiques :
--   · du texte surligné dans l'éditeur -> seule la sélection part
--   · le mauvais projet ouvert -> vérifie mspohtleqhhgfscosobf en haut à gauche
