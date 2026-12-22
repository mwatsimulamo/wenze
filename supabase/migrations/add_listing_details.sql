-- =====================================================
-- QUESTIONS PROPRES À CHAQUE CATÉGORIE
-- =====================================================
--
-- N'ajoute qu'une colonne vide. Aucune annonce existante n'est modifiée ni supprimée.
-- Le script peut être relancé sans danger.
--
-- details  réponses du vendeur, par exemple {"rayon": "telephones", "marque": "Tecno", "stockage": "128 Go"}
-- =====================================================

BEGIN;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS details JSONB;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_details_valid;
ALTER TABLE public.products ADD CONSTRAINT products_details_valid
  CHECK (details IS NULL OR (jsonb_typeof(details) = 'object' AND char_length(details::text) <= 4000));

COMMIT;

-- Prévient l'API de Supabase qu'une colonne existe.
NOTIFY pgrst, 'reload schema';
