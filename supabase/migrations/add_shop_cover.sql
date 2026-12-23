-- =====================================================
-- IMAGE DE COUVERTURE DES BOUTIQUES
-- =====================================================
--
-- À exécuter après create_shops.sql.
-- N'ajoute qu'une colonne vide. Aucune boutique existante n'est modifiée ni supprimée.
-- Le script peut être relancé sans danger.
-- =====================================================

BEGIN;

ALTER TABLE public.shops ADD COLUMN IF NOT EXISTS cover_url TEXT;

ALTER TABLE public.shops DROP CONSTRAINT IF EXISTS shops_cover_valid;
ALTER TABLE public.shops ADD CONSTRAINT shops_cover_valid
  CHECK (cover_url IS NULL OR (cover_url ~ '^https://' AND char_length(cover_url) <= 500));

-- Les règles existantes limitent déjà chaque personne à sa propre boutique.
GRANT INSERT (cover_url), UPDATE (cover_url) ON public.shops TO authenticated;

COMMIT;

-- Prévient l'API de Supabase qu'une colonne existe.
NOTIFY pgrst, 'reload schema';
