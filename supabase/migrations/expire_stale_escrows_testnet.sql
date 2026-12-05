-- Expire automatiquement les escrows "ouverts" trop anciens (usage testnet).
-- Objectif:
-- - laisser le produit visible "en cours d'escrow"
-- - si aucun accord dans le délai, remettre le produit sur le marché
-- NOTE: ceci met à jour l'état applicatif; le remboursement on-chain reste géré
-- par le flux blockchain côté acheteur si nécessaire.

CREATE OR REPLACE FUNCTION expire_stale_escrows_testnet(
  p_timeout_minutes INTEGER DEFAULT 5
)
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  WITH stale_orders AS (
    SELECT id, product_id
    FROM orders
    WHERE status = 'escrow_web2'
      AND escrow_status = 'open'
      AND updated_at < NOW() - (p_timeout_minutes || ' minutes')::INTERVAL
  ),
  updated_orders AS (
    UPDATE orders o
    SET status = 'pending',
        escrow_status = 'cancelled',
        updated_at = NOW()
    FROM stale_orders s
    WHERE o.id = s.id
    RETURNING o.id, o.product_id
  )
  UPDATE products p
  SET status = 'available',
      updated_at = NOW()
  FROM updated_orders uo
  WHERE p.id = uo.product_id;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION expire_stale_escrows_testnet(INTEGER) TO authenticated;

COMMENT ON FUNCTION expire_stale_escrows_testnet(INTEGER) IS
  'Annule les escrows applicatifs ouverts trop anciens (testnet) et remet les produits en available.';
