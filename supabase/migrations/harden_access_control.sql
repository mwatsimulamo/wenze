-- =====================================================
-- SÉCURITÉ : contrôle d'accès aux profils, commandes et notes
-- =====================================================
--
-- Corrige quatre failles :
--   1. un utilisateur pouvait se donner is_admin, is_verified ou reputation_score
--   2. les emails de tous les profils étaient lisibles publiquement
--   3. un participant pouvait modifier toute la commande (prix, vendeur, statut...)
--   4. on pouvait noter quelqu'un sans commande terminée
--
-- ORDRE DE DÉPLOIEMENT : mettre d'abord en ligne le frontend de la même PR,
-- puis exécuter ce fichier. L'ancien frontend fait des select('*') sur profiles,
-- qui sont refusés une fois l'email protégé.
--
-- Aucune donnée n'est supprimée. Le script peut être relancé sans danger.
-- =====================================================

BEGIN;

-- -----------------------------------------------------
-- 1 et 2. PROFILS : droits par colonne
-- -----------------------------------------------------
-- La RLS filtre les lignes, pas les colonnes : il faut des GRANT par colonne.
-- Un nouveau champ de profiles reste donc privé tant qu'il n'est pas ajouté ici.

REVOKE SELECT, INSERT, UPDATE ON public.profiles FROM PUBLIC, anon, authenticated;

-- is_admin reste lisible : les politiques RLS admin et l'interface en ont besoin.
GRANT SELECT (
  id, username, full_name, avatar_url, wallet_address,
  reputation_score, is_verified, is_admin, created_at
) ON public.profiles TO anon, authenticated;

GRANT INSERT (id, username, full_name, avatar_url, wallet_address)
  ON public.profiles TO authenticated;

GRANT UPDATE (username, full_name, avatar_url, wallet_address)
  ON public.profiles TO authenticated;

-- Les pages d'administration obtiennent les emails ici.
-- La source est auth.users, car profiles.email a pu être modifié par l'utilisateur.
CREATE OR REPLACE FUNCTION public.admin_get_user_emails(p_user_ids UUID[])
RETURNS TABLE (user_id UUID, email TEXT)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.is_admin
  ) THEN
    RAISE EXCEPTION 'Accès réservé aux administrateurs' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
    SELECT u.id, u.email::TEXT
    FROM auth.users u
    WHERE u.id = ANY (p_user_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_emails(UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_user_emails(UUID[]) TO authenticated;

-- -----------------------------------------------------
-- 3. COMMANDES : seules les étapes prévues sont permises
-- -----------------------------------------------------
-- Ne concerne que les requêtes venant du site. Le backend (service_role) et les
-- fonctions SECURITY DEFINER ne sont pas limités.
-- La base ne peut pas vérifier la blockchain : escrow_hash reste déclaratif.

CREATE OR REPLACE FUNCTION public.guard_order_changes()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_buyer BOOLEAN;
  v_is_seller BOOLEAN;
  v_product_seller UUID;
  v_agreed NUMERIC;
  -- Commande telle qu'elle doit être après une étape autorisée
  v_expected public.orders%ROWTYPE;
BEGIN
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT p.seller_id INTO v_product_seller
    FROM public.products p
    WHERE p.id = NEW.product_id;

    IF NEW.buyer_id IS DISTINCT FROM v_uid
       OR NEW.seller_id IS DISTINCT FROM v_product_seller
       OR NEW.buyer_id = NEW.seller_id
       OR NEW.status IS DISTINCT FROM 'pending'
       OR NEW.escrow_status IS NOT NULL
       OR NEW.escrow_hash IS NOT NULL
       OR NEW.final_price IS NOT NULL
       OR NOT (NEW.amount_ada > 0)
       OR NOT COALESCE(
            (NEW.order_mode = 'direct' AND NEW.proposed_price IS NULL)
            OR (NEW.order_mode = 'negotiation' AND NEW.proposed_price = NEW.amount_ada),
            FALSE)
    THEN
      RAISE EXCEPTION 'Commande invalide' USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
  END IF;

  -- Mise à jour sans changement
  IF NEW IS NOT DISTINCT FROM OLD THEN
    RETURN NEW;
  END IF;

  v_is_buyer := COALESCE(v_uid = OLD.buyer_id, FALSE);
  v_is_seller := COALESCE(v_uid = OLD.seller_id, FALSE);

  -- Acheteur : paiement. Une négociation doit d'abord être acceptée.
  IF v_is_buyer AND OLD.status = 'pending' AND NEW.status = 'escrow_web2' THEN
    v_expected := OLD;
    v_expected.status := 'escrow_web2';
    v_expected.escrow_hash := NEW.escrow_hash;
    v_expected.escrow_status := NEW.escrow_status;

    IF NEW IS NOT DISTINCT FROM v_expected
       AND COALESCE(NEW.escrow_hash, '') <> ''
       AND OLD.escrow_status IS NULL
       AND (NEW.escrow_status IS NULL OR NEW.escrow_status = 'open')
       AND (OLD.order_mode = 'direct' OR OLD.final_price IS NOT NULL)
    THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Acheteur : nouvelle proposition après un refus ou une annulation
  IF v_is_buyer AND OLD.order_mode = 'negotiation'
     AND OLD.status = 'pending' AND OLD.escrow_status = 'cancelled' THEN
    v_expected := OLD;
    v_expected.proposed_price := NEW.proposed_price;
    v_expected.amount_ada := NEW.proposed_price;
    v_expected.final_price := NULL;
    v_expected.escrow_status := NULL;

    IF NEW IS NOT DISTINCT FROM v_expected AND NEW.proposed_price > 0 THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Acheteur : réception confirmée
  IF v_is_buyer AND OLD.status = 'shipped' THEN
    v_expected := OLD;
    v_expected.status := 'completed';

    IF NEW IS NOT DISTINCT FROM v_expected THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Vendeur : accepte exactement le prix proposé, ou refuse
  IF v_is_seller AND OLD.order_mode = 'negotiation' AND OLD.status = 'pending'
     AND OLD.final_price IS NULL AND OLD.escrow_status IS NULL THEN
    v_agreed := COALESCE(OLD.proposed_price, OLD.amount_ada);
    v_expected := OLD;
    v_expected.final_price := v_agreed;
    v_expected.amount_ada := v_agreed;

    IF NEW IS NOT DISTINCT FROM v_expected THEN
      RETURN NEW;
    END IF;

    v_expected := OLD;
    v_expected.escrow_status := 'cancelled';

    IF NEW IS NOT DISTINCT FROM v_expected THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Vendeur : confirme une commande payée
  IF v_is_seller AND OLD.status = 'escrow_web2' THEN
    v_expected := OLD;
    v_expected.status := 'shipped';

    IF NEW IS NOT DISTINCT FROM v_expected THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Acheteur ou vendeur : escrow remboursé avant la confirmation du vendeur
  IF (v_is_buyer OR v_is_seller) AND OLD.status = 'escrow_web2' THEN
    v_expected := OLD;
    v_expected.status := 'pending';
    v_expected.escrow_status := 'cancelled';

    IF NEW IS NOT DISTINCT FROM v_expected THEN
      RETURN NEW;
    END IF;
  END IF;

  RAISE EXCEPTION 'Modification de commande non autorisée' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS guard_order_changes ON public.orders;
CREATE TRIGGER guard_order_changes
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_order_changes();

-- La version précédente empêchait toute commande de passer à « completed » :
-- elle lisait des colonnes absentes de wzp_transactions (transaction_type, role)
-- et écrivait dans seller_verification sans en avoir le droit.
CREATE OR REPLACE FUNCTION public.update_seller_verification_level()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_completed_count INTEGER;
  v_total_wzp NUMERIC;
  v_avg_rating NUMERIC;
  v_new_level TEXT;
  v_max_amount NUMERIC;
  v_max_products INTEGER;
  v_release_delay INTEGER;
BEGIN
  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'completed') THEN
    SELECT COUNT(*) INTO v_completed_count
    FROM orders
    WHERE seller_id = NEW.seller_id AND status = 'completed';

    SELECT COALESCE(SUM(amount), 0) INTO v_total_wzp
    FROM wzp_transactions
    WHERE user_id = NEW.seller_id AND type = 'earn_sell';

    SELECT COALESCE(AVG(stars), 0) INTO v_avg_rating
    FROM ratings
    WHERE rated_id = NEW.seller_id;

    IF v_completed_count >= 10 AND v_avg_rating >= 4.0 THEN
      v_new_level := 'verified';
      v_max_amount := 999999;
      v_max_products := 999;
      v_release_delay := 0;
    ELSIF v_completed_count >= 3 THEN
      v_new_level := 'basic';
      v_max_amount := 200;
      v_max_products := 10;
      v_release_delay := 6;
    ELSE
      v_new_level := 'none';
      v_max_amount := 50;
      v_max_products := 3;
      v_release_delay := 12;
    END IF;

    INSERT INTO seller_verification (
      user_id, verification_level, completed_orders_count, total_wzp_earned,
      average_rating, max_transaction_amount, max_active_products,
      release_delay_hours, verified_at, last_updated
    )
    VALUES (
      NEW.seller_id, v_new_level, v_completed_count, v_total_wzp,
      v_avg_rating, v_max_amount, v_max_products,
      v_release_delay, CASE WHEN v_new_level = 'verified' THEN NOW() END, NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      verification_level = EXCLUDED.verification_level,
      completed_orders_count = EXCLUDED.completed_orders_count,
      total_wzp_earned = EXCLUDED.total_wzp_earned,
      average_rating = EXCLUDED.average_rating,
      max_transaction_amount = EXCLUDED.max_transaction_amount,
      max_active_products = EXCLUDED.max_active_products,
      release_delay_hours = EXCLUDED.release_delay_hours,
      verified_at = COALESCE(seller_verification.verified_at, EXCLUDED.verified_at),
      last_updated = EXCLUDED.last_updated;
  END IF;

  RETURN NEW;
END;
$$;

-- -----------------------------------------------------
-- 4. NOTES : une note par personne et par commande terminée
-- -----------------------------------------------------
-- RESTRICTIVE : s'applique même si une autre politique INSERT existe déjà.

DROP POLICY IF EXISTS "Only completed order participants can rate each other" ON public.ratings;
CREATE POLICY "Only completed order participants can rate each other" ON public.ratings
  AS RESTRICTIVE
  FOR INSERT
  WITH CHECK (
    auth.uid() = rater_id
    AND EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = ratings.order_id
        AND o.status = 'completed'
        AND (
          (o.buyer_id = ratings.rater_id AND o.seller_id = ratings.rated_id)
          OR (o.seller_id = ratings.rater_id AND o.buyer_id = ratings.rated_id)
        )
    )
  );

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.ratings GROUP BY order_id, rater_id HAVING COUNT(*) > 1
  ) THEN
    RAISE WARNING 'Notes en double trouvées : supprimez-les puis relancez ce script pour garantir une seule note par commande.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS ratings_one_per_order_and_rater
      ON public.ratings (order_id, rater_id);
  END IF;
END
$$;

COMMIT;

-- Recharge le schéma de l'API Supabase
NOTIFY pgrst, 'reload schema';

-- =====================================================
-- À VÉRIFIER À LA MAIN APRÈS L'EXÉCUTION
-- =====================================================
-- La faille 1 a pu être utilisée avant ce correctif. Lancez cette requête et
-- retirez les droits de toute personne que vous ne reconnaissez pas :
--
--   SELECT id, full_name, email, is_admin, is_verified, reputation_score
--   FROM profiles
--   WHERE is_admin OR is_verified OR reputation_score <> 0;
