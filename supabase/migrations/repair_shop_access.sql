-- =====================================================
-- RÉPARER L'OUVERTURE DES BOUTIQUES
-- =====================================================
--
-- 1. Crée les profils manquants : sans profil, la base refuse une boutique ou une annonce.
-- 2. Redonne les droits sur shops, perdus si create_shops.sql a été relancé après les autres scripts.
-- Aucune donnée existante n'est modifiée ni supprimée. Le script peut être relancé sans danger.
-- Il affiche à la fin ce qui manquait.
-- =====================================================

DROP TABLE IF EXISTS pg_temp.bilan;
CREATE TEMP TABLE bilan AS SELECT
  (SELECT COUNT(*) FROM auth.users u WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)) AS profils_manquants,
  has_column_privilege('authenticated', 'public.shops', 'payments', 'INSERT')
    AND has_column_privilege('authenticated', 'public.shops', 'market', 'INSERT') AS droits_deja_bons;

INSERT INTO public.profiles (id, full_name)
SELECT u.id, COALESCE(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', '')
FROM auth.users u
ON CONFLICT (id) DO NOTHING;

GRANT INSERT (payments, delivery, delivery_fee_fc, delivery_area, market, lat, lng),
      UPDATE (payments, delivery, delivery_fee_fc, delivery_area, market, lat, lng)
  ON public.shops TO authenticated;

NOTIFY pgrst, 'reload schema';

SELECT * FROM bilan;
