-- =====================================================
-- SÉCURITÉ : points WZP, réclamations de récompenses et messages
-- =====================================================
--
-- Corrige trois failles :
--   1. les points WZP étaient écrits par le navigateur de l'utilisateur
--   2. l'utilisateur choisissait lui-même le montant d'ADA qu'il réclamait
--   3. on pouvait envoyer un message au nom de l'autre participant
--
-- ORDRE DE DÉPLOIEMENT : exécuter harden_access_control.sql, mettre en ligne le
-- frontend de la même PR, puis exécuter ce fichier.
--
-- Aucune donnée n'est supprimée. Le script peut être relancé sans danger.
-- =====================================================

BEGIN;

-- -----------------------------------------------------
-- 1. POINTS WZP : attribués par la base, une fois, à la fin de la commande
-- -----------------------------------------------------

REVOKE INSERT, UPDATE, DELETE ON public.wzp_transactions FROM PUBLIC, anon, authenticated;

-- Règle existante : 1 ADA = 0,25 WZP pour l'acheteur et pour le vendeur.
CREATE OR REPLACE FUNCTION public.award_wzp_on_completion()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_points NUMERIC := ROUND(COALESCE(NEW.final_price, NEW.amount_ada) * 0.25, 2);
BEGIN
  -- Une commande déjà récompensée par l'ancien site ne l'est pas une seconde fois
  IF v_points > 0 AND NOT EXISTS (
    SELECT 1 FROM public.wzp_transactions t WHERE t.reference_id = NEW.id
  ) THEN
    INSERT INTO public.wzp_transactions (user_id, amount, type, reference_id)
    VALUES
      (NEW.buyer_id, v_points, 'earn_buy', NEW.id),
      (NEW.seller_id, v_points, 'earn_sell', NEW.id);
  END IF;

  RETURN NEW;
END;
$$;

-- Les triggers s'exécutent par ordre alphabétique : celui-ci passe avant
-- update_seller_verification_on_order_complete, qui additionne les points.
DROP TRIGGER IF EXISTS award_wzp_on_completion ON public.orders;
CREATE TRIGGER award_wzp_on_completion
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed')
  EXECUTE FUNCTION public.award_wzp_on_completion();

-- -----------------------------------------------------
-- 2. RÉCLAMATIONS : montant calculé par la base, suivi réservé aux admins
-- -----------------------------------------------------

REVOKE INSERT, UPDATE, DELETE ON public.wzp_rewards_claims FROM PUBLIC, anon, authenticated;

-- Même un admin ne change que le suivi, jamais le montant ni l'adresse
GRANT UPDATE (status, tx_hash) ON public.wzp_rewards_claims TO authenticated;

DROP POLICY IF EXISTS "Users can create own reward claims" ON public.wzp_rewards_claims;
DROP POLICY IF EXISTS "Users can update own pending reward claims" ON public.wzp_rewards_claims;

-- RESTRICTIVE : s'applique même si une autre politique UPDATE existe déjà
DROP POLICY IF EXISTS "Only admins can update reward claims" ON public.wzp_rewards_claims;
CREATE POLICY "Only admins can update reward claims" ON public.wzp_rewards_claims
  AS RESTRICTIVE
  FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin)
  );

CREATE OR REPLACE FUNCTION public.claim_wzp_reward(p_cardano_address TEXT)
RETURNS public.wzp_rewards_claims
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_address TEXT := TRIM(p_cardano_address);
  v_today DATE := (NOW() AT TIME ZONE 'utc')::DATE;
  v_rank INTEGER;
  v_points NUMERIC;
  v_claim public.wzp_rewards_claims;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Connexion requise' USING ERRCODE = '42501';
  END IF;

  IF v_address IS NULL OR v_address !~ '^addr(_test)?1[0-9a-z]+$' THEN
    RAISE EXCEPTION 'Adresse Cardano invalide' USING ERRCODE = '22023';
  END IF;

  SELECT ranked.position, ranked.total INTO v_rank, v_points
  FROM (
    SELECT
      t.user_id,
      SUM(t.amount) AS total,
      ROW_NUMBER() OVER (ORDER BY SUM(t.amount) DESC, t.user_id)::INTEGER AS position
    FROM public.wzp_transactions t
    GROUP BY t.user_id
    HAVING SUM(t.amount) > 0
  ) ranked
  WHERE ranked.user_id = v_uid;

  IF v_rank IS NULL OR v_rank > 50 THEN
    RAISE EXCEPTION 'Vous devez être dans le Top 50 pour réclamer une récompense' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.wzp_rewards_claims (
    user_id, month, year, rank_position, wzp_points, reward_ada, cardano_address
  )
  VALUES (
    v_uid, EXTRACT(MONTH FROM v_today), EXTRACT(YEAR FROM v_today),
    v_rank, v_points, public.calculate_wzp_reward(v_rank, v_points), v_address
  )
  ON CONFLICT (user_id, month, year) DO NOTHING
  RETURNING * INTO v_claim;

  IF v_claim.id IS NULL THEN
    RAISE EXCEPTION 'Vous avez déjà réclamé votre récompense ce mois-ci' USING ERRCODE = '23505';
  END IF;

  RETURN v_claim;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_wzp_reward(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_wzp_reward(TEXT) TO authenticated;

-- -----------------------------------------------------
-- 3. MESSAGES : on écrit seulement en son nom, sans modifier l'historique
-- -----------------------------------------------------

REVOKE INSERT, UPDATE ON public.messages FROM PUBLIC, anon, authenticated;
GRANT INSERT (order_id, sender_id, content) ON public.messages TO authenticated;

DROP POLICY IF EXISTS "Senders can only write as themselves" ON public.messages;
CREATE POLICY "Senders can only write as themselves" ON public.messages
  AS RESTRICTIVE
  FOR INSERT
  WITH CHECK (auth.uid() = sender_id);

COMMIT;

-- Recharge le schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';

-- =====================================================
-- À VÉRIFIER À LA MAIN AVANT DE PAYER UNE RÉCOMPENSE
-- =====================================================
-- Les points et réclamations créés avant ce correctif ne sont pas fiables.
--
-- a) Points sans commande terminée correspondante :
--
--   SELECT p.full_name, COUNT(*) AS lignes, SUM(t.amount) AS points_a_verifier
--   FROM wzp_transactions t
--   JOIN profiles p ON p.id = t.user_id
--   LEFT JOIN orders o ON o.id = t.reference_id AND o.status = 'completed'
--   WHERE o.id IS NULL
--   GROUP BY p.full_name
--   ORDER BY points_a_verifier DESC;
--
-- b) Réclamations non payées, avec le montant attendu selon la formule :
--
--   SELECT c.id, p.full_name, c.rank_position, c.wzp_points, c.reward_ada,
--          calculate_wzp_reward(c.rank_position, c.wzp_points) AS montant_attendu
--   FROM wzp_rewards_claims c
--   JOIN profiles p ON p.id = c.user_id
--   WHERE c.status <> 'sent';
