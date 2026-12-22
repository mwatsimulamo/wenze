-- =====================================================
-- PAIEMENT ET LIVRAISON : ce que le vendeur accepte, par boutique et par annonce
-- =====================================================
--
-- À exécuter après create_shops.sql.
-- N'ajoute que des colonnes vides. Aucune donnée existante n'est modifiée ni supprimée.
-- Le script peut être relancé sans danger.
--
-- payments         moyens acceptés. Vide sur une annonce : elle suit sa boutique.
-- delivery         le vendeur livre lui-même ou envoie quelqu'un
-- delivery_fee_fc  0 = gratuit, vide = prix à convenir
-- delivery_area    quartiers livrés
-- =====================================================

BEGIN;

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS payments TEXT[],
  ADD COLUMN IF NOT EXISTS delivery BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS delivery_fee_fc INTEGER,
  ADD COLUMN IF NOT EXISTS delivery_area TEXT;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS payments TEXT[],
  ADD COLUMN IF NOT EXISTS delivery BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS delivery_fee_fc INTEGER,
  ADD COLUMN IF NOT EXISTS delivery_area TEXT;

ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS shops_terms_valid;
ALTER TABLE public.shops ADD CONSTRAINT shops_terms_valid CHECK (
  (payments IS NULL OR (cardinality(payments) BETWEEN 1 AND 3 AND payments <@ ARRAY['cash', 'mobile_money', 'crypto']))
  AND (delivery_fee_fc IS NULL OR delivery_fee_fc BETWEEN 0 AND 10000000)
  AND (delivery_area IS NULL OR char_length(delivery_area) <= 120)
);

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_terms_valid;
ALTER TABLE public.products ADD CONSTRAINT products_terms_valid CHECK (
  (payments IS NULL OR (cardinality(payments) BETWEEN 1 AND 3 AND payments <@ ARRAY['cash', 'mobile_money', 'crypto']))
  AND (delivery_fee_fc IS NULL OR delivery_fee_fc BETWEEN 0 AND 10000000)
  AND (delivery_area IS NULL OR char_length(delivery_area) <= 120)
);

-- shops a des droits par colonne : sans cette ligne, le propriétaire ne pourrait pas remplir les nouvelles.
GRANT INSERT (payments, delivery, delivery_fee_fc, delivery_area),
      UPDATE (payments, delivery, delivery_fee_fc, delivery_area)
  ON public.shops TO authenticated;

COMMIT;

-- Prévient l'API de Supabase que des colonnes existent.
NOTIFY pgrst, 'reload schema';
