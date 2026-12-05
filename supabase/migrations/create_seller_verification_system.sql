-- =====================================================
-- SYSTÈME DE VÉRIFICATION PROGRESSIVE DES VENDEURS
-- =====================================================
-- 
-- Niveau 1 (non vérifié) : limites de base
-- Niveau 2 (en cours) : après 3 ventes réussies → moins de restrictions
-- Niveau 3 (vérifié) : après 10 ventes réussies + bonne réputation → badge "Vendeur vérifié"
-- Prend en compte les WZP gagnés
-- =====================================================

-- Table pour stocker les niveaux de vérification des vendeurs
CREATE TABLE IF NOT EXISTS seller_verification (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
  verification_level TEXT DEFAULT 'none' CHECK (verification_level IN ('none', 'basic', 'verified')),
  -- Statistiques pour calculer le niveau
  completed_orders_count INTEGER DEFAULT 0,
  total_wzp_earned NUMERIC DEFAULT 0,
  average_rating NUMERIC DEFAULT 0,
  -- Restrictions basées sur le niveau
  max_transaction_amount NUMERIC DEFAULT 50, -- ADA (Niveau 1: 50, Niveau 2: 200, Niveau 3: unlimited)
  max_active_products INTEGER DEFAULT 3, -- Niveau 1: 3, Niveau 2: 10, Niveau 3: unlimited
  release_delay_hours INTEGER DEFAULT 12, -- Délai avant libération (Niveau 1: 12h, Niveau 2: 6h, Niveau 3: 0h)
  -- Métadonnées
  verified_at TIMESTAMP WITH TIME ZONE,
  last_updated TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_seller_verification_user_id ON seller_verification(user_id);
CREATE INDEX IF NOT EXISTS idx_seller_verification_level ON seller_verification(verification_level);

-- Table pour stocker les codes secrets de libération des fonds
CREATE TABLE IF NOT EXISTS order_release_codes (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE UNIQUE NOT NULL,
  release_code TEXT NOT NULL, -- Code secret (6 chiffres)
  generated_by UUID REFERENCES profiles(id) NOT NULL, -- Vendeur qui a généré le code
  generated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  used_at TIMESTAMP WITH TIME ZONE, -- Quand le code a été utilisé
  used_by UUID REFERENCES profiles(id), -- Acheteur qui a utilisé le code
  attempts INTEGER DEFAULT 0, -- Nombre de tentatives incorrectes
  is_used BOOLEAN DEFAULT FALSE,
  expires_at TIMESTAMP WITH TIME ZONE -- Expiration après 7 jours
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_order_release_codes_order_id ON order_release_codes(order_id);
CREATE INDEX IF NOT EXISTS idx_order_release_codes_code ON order_release_codes(release_code);
CREATE INDEX IF NOT EXISTS idx_order_release_codes_used ON order_release_codes(is_used);

-- Enable RLS
ALTER TABLE seller_verification ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_release_codes ENABLE ROW LEVEL SECURITY;

-- Policies pour seller_verification
CREATE POLICY "Seller verification is viewable by everyone" ON seller_verification
  FOR SELECT USING (true);

CREATE POLICY "Users can view their own verification" ON seller_verification
  FOR SELECT USING (auth.uid() = user_id);

-- Policies pour order_release_codes (lecture vendeur uniquement — l'acheteur reçoit le code hors bande)
CREATE POLICY "Sellers can view own order release codes" ON order_release_codes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM orders 
      WHERE orders.id = order_release_codes.order_id 
      AND orders.seller_id = auth.uid()
    )
  );

-- Fonction pour calculer et mettre à jour le niveau de vérification
CREATE OR REPLACE FUNCTION update_seller_verification_level()
RETURNS TRIGGER AS $$
DECLARE
  v_seller_id UUID;
  v_completed_count INTEGER;
  v_total_wzp NUMERIC;
  v_avg_rating NUMERIC;
  v_new_level TEXT;
  v_max_amount NUMERIC;
  v_max_products INTEGER;
  v_release_delay INTEGER;
BEGIN
  -- Déterminer si c'est une commande complétée
  IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
    v_seller_id := NEW.seller_id;
    
    -- Compter les commandes complétées du vendeur
    SELECT COUNT(*) INTO v_completed_count
    FROM orders
    WHERE seller_id = v_seller_id
    AND status = 'completed';
    
    -- Calculer le total WZP gagné (depuis la table wzp_transactions si elle existe)
    SELECT COALESCE(SUM(amount), 0) INTO v_total_wzp
    FROM wzp_transactions
    WHERE user_id = v_seller_id
    AND transaction_type = 'reward'
    AND role = 'seller';
    
    -- Calculer la note moyenne
    SELECT COALESCE(AVG(stars), 0) INTO v_avg_rating
    FROM ratings
    WHERE rated_id = v_seller_id;
    
    -- Déterminer le nouveau niveau
    IF v_completed_count >= 10 AND v_avg_rating >= 4.0 THEN
      v_new_level := 'verified';
      v_max_amount := 999999; -- Pratiquement illimité
      v_max_products := 999; -- Pratiquement illimité
      v_release_delay := 0; -- Pas de délai
    ELSIF v_completed_count >= 3 THEN
      v_new_level := 'basic';
      v_max_amount := 200; -- 200 ADA
      v_max_products := 10;
      v_release_delay := 6; -- 6 heures
    ELSE
      v_new_level := 'none';
      v_max_amount := 50; -- 50 ADA
      v_max_products := 3;
      v_release_delay := 12; -- 12 heures
    END IF;
    
    -- Mettre à jour ou insérer le niveau de vérification
    INSERT INTO seller_verification (user_id, verification_level, completed_orders_count, total_wzp_earned, average_rating, max_transaction_amount, max_active_products, release_delay_hours, last_updated)
    VALUES (v_seller_id, v_new_level, v_completed_count, v_total_wzp, v_avg_rating, v_max_amount, v_max_products, v_release_delay, NOW())
    ON CONFLICT (user_id) 
    DO UPDATE SET
      verification_level = v_new_level,
      completed_orders_count = v_completed_count,
      total_wzp_earned = v_total_wzp,
      average_rating = v_avg_rating,
      max_transaction_amount = v_max_amount,
      max_active_products = v_max_products,
      release_delay_hours = v_release_delay,
      last_updated = NOW(),
      verified_at = CASE WHEN v_new_level = 'verified' AND seller_verification.verification_level != 'verified' THEN NOW() ELSE seller_verification.verified_at END;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger pour mettre à jour automatiquement le niveau de vérification
CREATE TRIGGER update_seller_verification_on_order_complete
AFTER INSERT OR UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION update_seller_verification_level();

-- Fonction pour générer un code secret de libération (6 chiffres)
CREATE OR REPLACE FUNCTION generate_release_code()
RETURNS TEXT AS $$
BEGIN
  -- Générer un code à 6 chiffres
  RETURN LPAD(FLOOR(RANDOM() * 1000000)::TEXT, 6, '0');
END;
$$ LANGUAGE plpgsql;

-- Fonction pour créer un code de libération quand le vendeur confirme l'envoi
-- SECURITY DEFINER : l'INSERT doit passer RLS (pas de policy INSERT côté client)
CREATE OR REPLACE FUNCTION create_release_code_on_shipment()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_release_code TEXT;
BEGIN
  -- Quand le statut passe à 'shipped', générer un code secret
  IF NEW.status = 'shipped' AND (OLD.status IS NULL OR OLD.status != 'shipped') THEN
    v_release_code := generate_release_code();
    
    -- Créer le code de libération
    INSERT INTO order_release_codes (order_id, release_code, generated_by, expires_at)
    VALUES (NEW.id, v_release_code, NEW.seller_id, NOW() + INTERVAL '7 days')
    ON CONFLICT (order_id) DO NOTHING;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger pour générer automatiquement le code quand le vendeur confirme l'envoi
CREATE TRIGGER generate_release_code_on_shipment
AFTER INSERT OR UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION create_release_code_on_shipment();

-- Fonction pour vérifier le code de libération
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
  
  -- Vérifier que le code existe
  IF v_code_record IS NULL THEN
    RETURN FALSE;
  END IF;
  
  -- Vérifier que le code n'est pas déjà utilisé
  IF v_code_record.is_used THEN
    RETURN FALSE;
  END IF;
  
  -- Vérifier que le code n'est pas expiré
  IF v_code_record.expires_at < NOW() THEN
    RETURN FALSE;
  END IF;
  
  -- Vérifier le nombre de tentatives
  IF v_code_record.attempts >= v_max_attempts THEN
    RETURN FALSE;
  END IF;
  
  -- Vérifier le code
  IF v_code_record.release_code = p_code THEN
    -- Marquer le code comme utilisé
    UPDATE order_release_codes
    SET is_used = TRUE,
        used_at = NOW(),
        used_by = p_user_id
    WHERE order_id = p_order_id;
    
    RETURN TRUE;
  ELSE
    -- Incrémenter le nombre de tentatives
    UPDATE order_release_codes
    SET attempts = attempts + 1
    WHERE order_id = p_order_id;
    
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Commentaires
COMMENT ON TABLE seller_verification IS 'Système de vérification progressive des vendeurs (Niveau 1, 2, 3)';
COMMENT ON TABLE order_release_codes IS 'Codes secrets pour libérer les fonds de l''escrow';
COMMENT ON FUNCTION update_seller_verification_level() IS 'Met à jour automatiquement le niveau de vérification basé sur les ventes, réputation et WZP';
COMMENT ON FUNCTION verify_release_code(UUID, TEXT, UUID) IS 'Vérifie le code secret avant de libérer les fonds';

