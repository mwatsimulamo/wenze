-- Retire aux clients le droit d'exécuter expire_stale_escrows_testnet().
-- La fonction est SECURITY DEFINER et ne vérifie pas l'appelant : tout utilisateur
-- pouvait annuler les commandes en escrow des autres (ex. p_timeout_minutes = 0).
-- Elle reste exécutable par service_role (tâche planifiée ou backend).
-- A exécuter après expire_stale_escrows_testnet.sql. Sans effet si la fonction
-- n'est pas installée.

DO $$
BEGIN
  IF to_regprocedure('public.expire_stale_escrows_testnet(integer)') IS NOT NULL THEN
    -- PUBLIC inclus : PostgreSQL lui accorde EXECUTE par défaut.
    REVOKE ALL ON FUNCTION public.expire_stale_escrows_testnet(INTEGER)
      FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.expire_stale_escrows_testnet(INTEGER)
      TO service_role;
    ALTER FUNCTION public.expire_stale_escrows_testnet(INTEGER)
      SET search_path = public;
  END IF;
END
$$;
