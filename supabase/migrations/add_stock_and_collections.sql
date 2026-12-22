-- =====================================================
-- STOCK, ANNONCES À CONFIRMER ET COLLECTIONS
-- =====================================================
--
-- À exécuter après create_shops.sql.
-- N'ajoute que des colonnes et une table. Aucune annonce n'est supprimée ni masquée :
-- toutes celles en ligne aujourd'hui y restent au moins 30 jours.
-- Le script peut être relancé sans danger.
--
-- quantity      pièces restantes
-- online_until  au-delà, l'annonce quitte les listes jusqu'à ce que le vendeur la confirme
-- =====================================================

BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS online_until TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '30 days';

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_quantity_valid;
ALTER TABLE public.products ADD CONSTRAINT products_quantity_valid CHECK (quantity BETWEEN 0 AND 9999);

-- L'heure est toujours celle de la base : un téléphone mal réglé ne masque rien,
-- et personne ne peut se donner plus de 30 jours.
CREATE OR REPLACE FUNCTION public.renew_listing()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR NEW.online_until IS DISTINCT FROM OLD.online_until THEN
    NEW.online_until := NOW() + INTERVAL '30 days';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS renew_listing ON public.products;
CREATE TRIGGER renew_listing
  BEFORE INSERT OR UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.renew_listing();

-- Une collection est une liste de produits choisis par la boutique, avec son propre lien.
-- Le site n'affiche que les produits de cette boutique encore en vente.
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) <= 50),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 50),
  product_ids UUID[] NOT NULL DEFAULT '{}' CHECK (cardinality(product_ids) <= 200),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (shop_id, slug)
);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Collections are public" ON public.collections;
CREATE POLICY "Collections are public" ON public.collections FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Owners manage their collections" ON public.collections;
CREATE POLICY "Owners manage their collections" ON public.collections
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.shops s WHERE s.id = shop_id AND s.owner_id = auth.uid()));

-- Le lien (slug) ne change plus après la création, car il est déjà partagé.
REVOKE ALL ON public.collections FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.collections TO anon, authenticated;
GRANT INSERT (shop_id, slug, name, product_ids) ON public.collections TO authenticated;
GRANT UPDATE (name, product_ids) ON public.collections TO authenticated;
GRANT DELETE ON public.collections TO authenticated;

COMMIT;

-- Prévient l'API de Supabase des changements.
NOTIFY pgrst, 'reload schema';
