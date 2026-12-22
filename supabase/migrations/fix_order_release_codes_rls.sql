-- Fix RLS: le trigger create_release_code_on_shipment INSERT sous le rôle du vendeur
-- sans policy INSERT → "new row violates row-level security policy".
-- Solution: SECURITY DEFINER sur le trigger + SELECT réservé au vendeur.

CREATE OR REPLACE FUNCTION create_release_code_on_shipment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_release_code TEXT;
BEGIN
  IF NEW.status = 'shipped' AND (OLD.status IS NULL OR OLD.status != 'shipped') THEN
    v_release_code := generate_release_code();

    INSERT INTO order_release_codes (order_id, release_code, generated_by, expires_at)
    VALUES (NEW.id, v_release_code, NEW.seller_id, NOW() + INTERVAL '7 days')
    ON CONFLICT (order_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- Le code secret ne doit être lisible que par le vendeur (l'acheteur le reçoit hors bande)
DROP POLICY IF EXISTS "Release codes viewable by order participants" ON order_release_codes;

CREATE POLICY "Sellers can view own order release codes" ON order_release_codes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM orders
      WHERE orders.id = order_release_codes.order_id
        AND orders.seller_id = auth.uid()
    )
  );

COMMENT ON FUNCTION create_release_code_on_shipment() IS
  'Génère le code secret à la confirmation vendeur (shipped). SECURITY DEFINER pour contourner RLS INSERT.';
