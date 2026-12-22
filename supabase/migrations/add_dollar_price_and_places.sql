-- =====================================================
-- PRIX EN DOLLARS, MARCHÉ ET POSITION SUR LA CARTE
-- =====================================================
--
-- À exécuter après create_shops.sql.
-- N'ajoute que des colonnes vides. Aucune donnée existante n'est modifiée ni supprimée.
-- Le script peut être relancé sans danger.
--
-- price_usd  prix fixé en dollars. Vide : le prix est en francs (price_fc)
-- market     marché ou lieu connu, par exemple « Marché Virunga »
-- lat, lng   position choisie par le vendeur sur la carte
-- =====================================================

BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS price_usd NUMERIC(12, 2),
  ADD COLUMN IF NOT EXISTS market TEXT,
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

ALTER TABLE public.shops
  ADD COLUMN IF NOT EXISTS market TEXT,
  ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_price_usd_valid;
ALTER TABLE public.products ADD CONSTRAINT products_price_usd_valid
  CHECK (price_usd IS NULL OR (price_usd > 0 AND price_usd <= 10000000));

-- La position est complète ou absente, et reste en RDC ou tout près.
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_place_valid;
ALTER TABLE public.products ADD CONSTRAINT products_place_valid CHECK (
  (market IS NULL OR char_length(btrim(market)) BETWEEN 2 AND 60)
  AND (lat IS NULL) = (lng IS NULL)
  AND (lat IS NULL OR (lat BETWEEN -14 AND 6 AND lng BETWEEN 11 AND 32))
);

ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS shops_place_valid;
ALTER TABLE public.shops ADD CONSTRAINT shops_place_valid CHECK (
  (market IS NULL OR char_length(btrim(market)) BETWEEN 2 AND 60)
  AND (lat IS NULL) = (lng IS NULL)
  AND (lat IS NULL OR (lat BETWEEN -14 AND 6 AND lng BETWEEN 11 AND 32))
);

GRANT INSERT (market, lat, lng), UPDATE (market, lat, lng) ON public.shops TO authenticated;

-- La visite vaut pour un nom, des adresses et un endroit : si l'un change, il faut revenir voir.
-- Ajouter une position qui manquait ne retire pas le badge.
CREATE OR REPLACE FUNCTION public.reset_shop_visit()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name
     OR NEW.addresses IS DISTINCT FROM OLD.addresses
     OR (OLD.market IS NOT NULL AND NEW.market IS DISTINCT FROM OLD.market)
     OR (OLD.lat IS NOT NULL AND (NEW.lat IS DISTINCT FROM OLD.lat OR NEW.lng IS DISTINCT FROM OLD.lng))
  THEN
    NEW.visited_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;

-- Prévient l'API de Supabase que des colonnes existent.
NOTIFY pgrst, 'reload schema';
