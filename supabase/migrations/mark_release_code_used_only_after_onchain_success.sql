-- Le code secret ne doit être consommé qu'après succès on-chain.
-- 1) verify_release_code: vérifie seulement (et incrémente attempts si faux)
-- 2) consume_release_code_after_release: consomme après tx réussie

CREATE OR REPLACE FUNCTION verify_release_code(p_order_id UUID, p_code TEXT, p_user_id UUID)
RETURNS BOOLEAN AS $$
DECLARE
  v_code_record RECORD;
  v_order_record RECORD;
  v_max_attempts INTEGER := 5;
BEGIN
  -- Vérifier que l'utilisateur est bien l'acheteur
  SELECT * INTO v_order_record
  FROM orders
  WHERE id = p_order_id;

  IF v_order_record IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_order_record.buyer_id != p_user_id THEN
    RETURN FALSE;
  END IF;

  -- Récupérer le code
  SELECT * INTO v_code_record
  FROM order_release_codes
  WHERE order_id = p_order_id;

  IF v_code_record IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.is_used THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.expires_at < NOW() THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.attempts >= v_max_attempts THEN
    RETURN FALSE;
  END IF;

  -- IMPORTANT: ne pas consommer ici
  IF v_code_record.release_code = p_code THEN
    RETURN TRUE;
  ELSE
    UPDATE order_release_codes
    SET attempts = attempts + 1
    WHERE order_id = p_order_id;
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION consume_release_code_after_release(
  p_order_id UUID,
  p_code TEXT,
  p_user_id UUID,
  p_tx_hash TEXT DEFAULT NULL
)
RETURNS BOOLEAN AS $$
DECLARE
  v_code_record RECORD;
  v_order_record RECORD;
BEGIN
  -- Vérifier que l'utilisateur est bien l'acheteur
  SELECT * INTO v_order_record
  FROM orders
  WHERE id = p_order_id;

  IF v_order_record IS NULL OR v_order_record.buyer_id != p_user_id THEN
    RETURN FALSE;
  END IF;

  -- Verrouille la ligne pour éviter une double consommation concurrente
  SELECT * INTO v_code_record
  FROM order_release_codes
  WHERE order_id = p_order_id
  FOR UPDATE;

  IF v_code_record IS NULL THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.is_used THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.expires_at < NOW() THEN
    RETURN FALSE;
  END IF;

  IF v_code_record.release_code != p_code THEN
    RETURN FALSE;
  END IF;

  UPDATE order_release_codes
  SET is_used = TRUE,
      used_at = NOW(),
      used_by = p_user_id
  WHERE order_id = p_order_id
    AND is_used = FALSE;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

GRANT EXECUTE ON FUNCTION verify_release_code(UUID, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION consume_release_code_after_release(UUID, TEXT, UUID, TEXT) TO authenticated;

COMMENT ON FUNCTION verify_release_code(UUID, TEXT, UUID) IS
  'Vérifie le code secret sans le consommer; incrémente attempts si code incorrect.';

COMMENT ON FUNCTION consume_release_code_after_release(UUID, TEXT, UUID, TEXT) IS
  'Consomme le code secret uniquement après succès on-chain de la libération.';
