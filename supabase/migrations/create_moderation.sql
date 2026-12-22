-- =====================================================
-- MODÉRATION : signalements, annonces masquées, comptes suspendus et journal
-- =====================================================
--
-- À exécuter après create_shops.sql et harden_access_control.sql.
-- Aucune annonce ni aucun compte n'est supprimé, masqué ou suspendu par ce script.
-- Le script peut être relancé sans danger.
--
-- Les décisions passent par des fonctions qui vérifient que la personne est admin
-- et écrivent dans le journal. Le site ne peut pas contourner ces règles.
-- =====================================================

BEGIN;

-- -----------------------------------------------------
-- 1. Tables et colonnes
-- -----------------------------------------------------
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS hidden_reason TEXT,
  -- Le vendeur a corrigé son annonce et demande une nouvelle vérification.
  ADD COLUMN IF NOT EXISTS review_requested_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.suspensions (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  -- Gardés même si le vendeur supprime l'annonce.
  product_title TEXT NOT NULL,
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  -- Vide quand la personne n'est pas connectée.
  reporter_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('scam', 'price', 'sold', 'forbidden', 'stolen', 'other')),
  details TEXT CHECK (char_length(details) <= 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  outcome TEXT CHECK (outcome IN ('hidden', 'suspended', 'dismissed'))
);
CREATE INDEX IF NOT EXISTS reports_open ON public.reports (created_at) WHERE closed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_actions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_id UUID,
  target_name TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------
-- 2. Qui est admin, qui est suspendu
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_site_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin) $$;

CREATE OR REPLACE FUNCTION public.is_suspended(p_user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.suspensions s WHERE s.user_id = p_user_id) $$;

-- Un acheteur garde l'accès au produit de sa commande, même masqué.
CREATE OR REPLACE FUNCTION public.has_order_for(p_product_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.orders o WHERE o.product_id = p_product_id AND o.buyer_id = auth.uid()) $$;

CREATE OR REPLACE FUNCTION public.require_admin()
RETURNS VOID LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NOT public.is_site_admin() THEN
    RAISE EXCEPTION 'Accès réservé aux administrateurs' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- -----------------------------------------------------
-- 3. Ce que chacun peut lire
-- -----------------------------------------------------
-- « RESTRICTIVE » : s'ajoute aux règles existantes, sans les remplacer.
DROP POLICY IF EXISTS "Hidden products stay private" ON public.products;
CREATE POLICY "Hidden products stay private" ON public.products
  AS RESTRICTIVE FOR SELECT USING (
    CASE
      WHEN hidden_at IS NULL AND NOT public.is_suspended(seller_id) THEN TRUE
      ELSE seller_id = auth.uid() OR public.is_site_admin() OR public.has_order_for(id)
    END
  );

DROP POLICY IF EXISTS "Suspended shops stay private" ON public.shops;
CREATE POLICY "Suspended shops stay private" ON public.shops
  AS RESTRICTIVE FOR SELECT USING (
    NOT public.is_suspended(owner_id) OR owner_id = auth.uid() OR public.is_site_admin()
  );

ALTER TABLE public.suspensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own suspension or admin" ON public.suspensions;
CREATE POLICY "Own suspension or admin" ON public.suspensions
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_site_admin());
DROP POLICY IF EXISTS "Admins read reports" ON public.reports;
CREATE POLICY "Admins read reports" ON public.reports
  FOR SELECT TO authenticated USING (public.is_site_admin());
DROP POLICY IF EXISTS "Admins read the journal" ON public.admin_actions;
CREATE POLICY "Admins read the journal" ON public.admin_actions
  FOR SELECT TO authenticated USING (public.is_site_admin());

-- Lecture seule : même un admin n'écrit que par les fonctions plus bas.
REVOKE ALL ON public.suspensions, public.reports, public.admin_actions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.suspensions, public.reports, public.admin_actions TO authenticated;

-- -----------------------------------------------------
-- 4. Ce qu'un vendeur ne peut pas changer
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_hidden_products()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  -- Les fonctions de modération s'exécutent avec un autre rôle : elles passent.
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.hidden_at := NULL;
      NEW.hidden_reason := NULL;
      NEW.review_requested_at := NULL;
    ELSE
      NEW.hidden_at := OLD.hidden_at;
      NEW.hidden_reason := OLD.hidden_reason;
      NEW.review_requested_at := OLD.review_requested_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_hidden_products ON public.products;
CREATE TRIGGER guard_hidden_products BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.guard_hidden_products();

CREATE OR REPLACE FUNCTION public.block_suspended()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF public.is_suspended(auth.uid()) THEN
    RAISE EXCEPTION 'Compte suspendu' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS block_suspended ON public.products;
CREATE TRIGGER block_suspended BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.block_suspended();
DROP TRIGGER IF EXISTS block_suspended ON public.shops;
CREATE TRIGGER block_suspended BEFORE INSERT ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.block_suspended();
DROP TRIGGER IF EXISTS block_suspended ON public.orders;
CREATE TRIGGER block_suspended BEFORE INSERT ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.block_suspended();

-- -----------------------------------------------------
-- 5. Signaler une annonce, avec ou sans compte
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.report_listing(p_product_id UUID, p_reason TEXT, p_details TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_product RECORD;
  v_user UUID := auth.uid();
BEGIN
  SELECT p.title, p.seller_id INTO v_product FROM public.products p WHERE p.id = p_product_id AND p.hidden_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'Annonce introuvable' USING ERRCODE = 'P0002'; END IF;
  IF v_user = v_product.seller_id THEN RETURN; END IF;

  IF v_user IS NOT NULL THEN
    -- Un seul signalement ouvert par personne et par annonce, et vingt par jour.
    IF EXISTS (SELECT 1 FROM public.reports r WHERE r.product_id = p_product_id AND r.reporter_id = v_user AND r.closed_at IS NULL)
       OR (SELECT COUNT(*) FROM public.reports r WHERE r.reporter_id = v_user AND r.created_at > NOW() - INTERVAL '1 day') >= 20
    THEN RETURN; END IF;
  ELSE
    -- Sans compte, des limites évitent qu'un plaisantin remplisse la liste.
    IF (SELECT COUNT(*) FROM public.reports r WHERE r.product_id = p_product_id AND r.reporter_id IS NULL AND r.closed_at IS NULL) >= 5
       OR (SELECT COUNT(*) FROM public.reports r WHERE r.reporter_id IS NULL AND r.created_at > NOW() - INTERVAL '1 hour') >= 60
    THEN RETURN; END IF;
  END IF;

  INSERT INTO public.reports (product_id, product_title, seller_id, reporter_id, reason, details)
  VALUES (p_product_id, v_product.title, v_product.seller_id, v_user, p_reason, NULLIF(btrim(p_details), ''));
END;
$$;

-- Le vendeur a corrigé : l'annonce reste masquée jusqu'à la réponse de l'admin.
CREATE OR REPLACE FUNCTION public.request_listing_review(p_product_id UUID)
RETURNS VOID LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
  UPDATE public.products SET review_requested_at = NOW()
  WHERE id = p_product_id AND seller_id = auth.uid() AND hidden_at IS NOT NULL
$$;

-- -----------------------------------------------------
-- 6. Décisions de l'admin
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_set_listing_hidden(p_product_id UUID, p_hidden BOOLEAN, p_reason TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_title TEXT;
  v_reason TEXT := NULLIF(btrim(p_reason), '');
BEGIN
  PERFORM public.require_admin();
  IF p_hidden AND (v_reason IS NULL OR char_length(v_reason) > 300) THEN
    RAISE EXCEPTION 'Une raison est nécessaire' USING ERRCODE = '22023';
  END IF;
  UPDATE public.products SET
    hidden_at = CASE WHEN p_hidden THEN NOW() END,
    hidden_reason = CASE WHEN p_hidden THEN v_reason END,
    review_requested_at = NULL
  WHERE id = p_product_id RETURNING title INTO v_title;
  IF NOT FOUND THEN RAISE EXCEPTION 'Annonce introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_hidden THEN
    UPDATE public.reports SET closed_at = NOW(), outcome = 'hidden' WHERE product_id = p_product_id AND closed_at IS NULL;
  END IF;
  INSERT INTO public.admin_actions (admin_id, action, target_id, target_name, reason)
  VALUES (auth.uid(), CASE WHEN p_hidden THEN 'listing_hidden' ELSE 'listing_shown' END, p_product_id, v_title, v_reason);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_suspended(p_user_id UUID, p_suspended BOOLEAN, p_reason TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_person RECORD;
  v_reason TEXT := NULLIF(btrim(p_reason), '');
BEGIN
  PERFORM public.require_admin();
  SELECT p.full_name, p.is_admin INTO v_person FROM public.profiles p WHERE p.id = p_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Compte introuvable' USING ERRCODE = 'P0002'; END IF;
  IF p_suspended THEN
    IF v_person.is_admin THEN RAISE EXCEPTION 'Un admin ne peut pas être suspendu' USING ERRCODE = '22023'; END IF;
    IF v_reason IS NULL OR char_length(v_reason) > 300 THEN RAISE EXCEPTION 'Une raison est nécessaire' USING ERRCODE = '22023'; END IF;
    INSERT INTO public.suspensions (user_id, reason) VALUES (p_user_id, v_reason)
      ON CONFLICT (user_id) DO UPDATE SET reason = EXCLUDED.reason;
    UPDATE public.reports SET closed_at = NOW(), outcome = 'suspended' WHERE seller_id = p_user_id AND closed_at IS NULL;
  ELSE
    DELETE FROM public.suspensions WHERE user_id = p_user_id;
  END IF;
  INSERT INTO public.admin_actions (admin_id, action, target_id, target_name, reason)
  VALUES (auth.uid(), CASE WHEN p_suspended THEN 'user_suspended' ELSE 'user_restored' END, p_user_id, v_person.full_name, v_reason);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_dismiss_reports(p_report_ids UUID[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  PERFORM public.require_admin();
  WITH closed AS (
    UPDATE public.reports SET closed_at = NOW(), outcome = 'dismissed'
    WHERE id = ANY (p_report_ids) AND closed_at IS NULL
    RETURNING product_id, product_title
  )
  INSERT INTO public.admin_actions (admin_id, action, target_id, target_name)
  SELECT DISTINCT auth.uid(), 'reports_dismissed', product_id, product_title FROM closed;
END;
$$;

-- Le badge « Boutique visitée » entre aussi dans le journal.
CREATE OR REPLACE FUNCTION public.log_shop_visit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF public.is_site_admin() THEN
    INSERT INTO public.admin_actions (admin_id, action, target_id, target_name)
    VALUES (auth.uid(), CASE WHEN NEW.visited_at IS NULL THEN 'shop_unvisited' ELSE 'shop_visited' END, NEW.id, NEW.name);
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS log_shop_visit ON public.shops;
CREATE TRIGGER log_shop_visit AFTER UPDATE ON public.shops
  FOR EACH ROW WHEN ((OLD.visited_at IS NULL) <> (NEW.visited_at IS NULL)) EXECUTE FUNCTION public.log_shop_visit();

-- -----------------------------------------------------
-- 7. Vue d'ensemble et liste des comptes, pour l'admin
-- -----------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_overview()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_week TIMESTAMPTZ := NOW() - INTERVAL '7 days';
BEGIN
  PERFORM public.require_admin();
  RETURN jsonb_build_object(
    'users', (SELECT COUNT(*) FROM public.profiles),
    'users_week', (SELECT COUNT(*) FROM public.profiles WHERE created_at > v_week),
    'listings', (SELECT COUNT(*) FROM public.products WHERE status = 'available' AND hidden_at IS NULL),
    'listings_week', (SELECT COUNT(*) FROM public.products WHERE created_at > v_week),
    'shops', (SELECT COUNT(*) FROM public.shops),
    'shops_to_visit', (SELECT COUNT(*) FROM public.shops WHERE visited_at IS NULL),
    'orders_week', (SELECT COUNT(*) FROM public.orders WHERE created_at > v_week),
    'open_reports', (SELECT COUNT(*) FROM public.reports WHERE closed_at IS NULL),
    'reviews', (SELECT COUNT(*) FROM public.products WHERE review_requested_at IS NOT NULL),
    'suspended', (SELECT COUNT(*) FROM public.suspensions)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_users(p_search TEXT DEFAULT '')
RETURNS TABLE (id UUID, full_name TEXT, email TEXT, created_at TIMESTAMPTZ, is_admin BOOLEAN,
               listings BIGINT, reports BIGINT, suspended_reason TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
#variable_conflict use_column
DECLARE
  v_search TEXT := lower(btrim(COALESCE(p_search, '')));
BEGIN
  PERFORM public.require_admin();
  RETURN QUERY
    SELECT p.id, p.full_name::TEXT, u.email::TEXT, p.created_at::TIMESTAMPTZ, COALESCE(p.is_admin, FALSE),
      (SELECT COUNT(*) FROM public.products x WHERE x.seller_id = p.id AND x.status = 'available' AND x.hidden_at IS NULL),
      (SELECT COUNT(*) FROM public.reports r WHERE r.seller_id = p.id AND r.outcome IS DISTINCT FROM 'dismissed'),
      s.reason
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.suspensions s ON s.user_id = p.id
    WHERE v_search = '' OR strpos(lower(COALESCE(p.full_name, '') || ' ' || COALESCE(u.email, '')), v_search) > 0
    ORDER BY (s.user_id IS NOT NULL) DESC, p.created_at DESC
    LIMIT 100;
END;
$$;

-- -----------------------------------------------------
-- 8. Qui peut appeler quoi
-- -----------------------------------------------------
REVOKE ALL ON FUNCTION
  public.require_admin(), public.request_listing_review(UUID),
  public.admin_set_listing_hidden(UUID, BOOLEAN, TEXT), public.admin_set_suspended(UUID, BOOLEAN, TEXT),
  public.admin_dismiss_reports(UUID[]), public.admin_overview(), public.admin_list_users(TEXT)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.request_listing_review(UUID),
  public.admin_set_listing_hidden(UUID, BOOLEAN, TEXT), public.admin_set_suspended(UUID, BOOLEAN, TEXT),
  public.admin_dismiss_reports(UUID[]), public.admin_overview(), public.admin_list_users(TEXT)
TO authenticated;
-- Appelées par les règles de lecture, donc aussi par les visiteurs.
GRANT EXECUTE ON FUNCTION
  public.is_site_admin(), public.is_suspended(UUID), public.has_order_for(UUID), public.report_listing(UUID, TEXT, TEXT)
TO anon, authenticated;

COMMIT;

-- Prévient l'API de Supabase des changements.
NOTIFY pgrst, 'reload schema';

-- Résultat attendu : une ligne avec le nombre d'admins (au moins 1) et « true ».
SELECT (SELECT COUNT(*) FROM public.profiles WHERE is_admin) AS admins,
       to_regprocedure('public.admin_overview()') IS NOT NULL AS moderation_prete;
