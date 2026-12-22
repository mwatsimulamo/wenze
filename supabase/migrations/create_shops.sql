-- =====================================================
-- BOUTIQUES : une page par commerçant, avec adresses, contacts et groupes WhatsApp
-- =====================================================
--
-- À exécuter après harden_access_control.sql.
-- N'ajoute qu'une table. Aucune donnée existante n'est modifiée ni supprimée.
-- Le script peut être relancé sans danger.
-- =====================================================

BEGIN;

-- Seuls de vrais liens d'invitation WhatsApp sont acceptés : une boutique ne doit pas
-- pouvoir envoyer ses visiteurs vers un faux site.
CREATE OR REPLACE FUNCTION public.valid_whatsapp_groups(p_groups JSONB)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_group JSONB;
BEGIN
  IF p_groups IS NULL OR jsonb_typeof(p_groups) <> 'array' THEN RETURN FALSE; END IF;
  IF jsonb_array_length(p_groups) > 5 THEN RETURN FALSE; END IF;
  FOR v_group IN SELECT * FROM jsonb_array_elements(p_groups) LOOP
    IF jsonb_typeof(v_group) <> 'object'
       OR char_length(COALESCE(v_group->>'name', '')) NOT BETWEEN 1 AND 60
       OR COALESCE(v_group->>'url', '') !~ '^https://(chat\.whatsapp\.com/[A-Za-z0-9]+|whatsapp\.com/channel/[A-Za-z0-9]+)$'
    THEN
      RETURN FALSE;
    END IF;
  END LOOP;
  RETURN TRUE;
END;
$$;

CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Une boutique par personne. Ses produits sont les annonces de cette personne.
  owner_id UUID NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 50),
  name TEXT NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 60),
  description TEXT CHECK (char_length(description) <= 500),
  logo_url TEXT CHECK (logo_url ~ '^https://' AND char_length(logo_url) <= 500),
  addresses TEXT[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(addresses) <= 5 AND char_length(array_to_string(addresses, '')) <= 800),
  phones TEXT[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(phones) <= 4 AND array_to_string(phones, '') ~ '^[0-9+ ]{0,80}$'),
  whatsapp TEXT CHECK (whatsapp ~ '^[0-9+ ]{9,20}$'),
  email TEXT CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+$' AND char_length(email) <= 120),
  whatsapp_groups JSONB NOT NULL DEFAULT '[]' CHECK (public.valid_whatsapp_groups(whatsapp_groups)),
  hours TEXT CHECK (char_length(hours) <= 120),
  -- Date de la visite sur place. Seul un administrateur peut la remplir.
  visited_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Shops are public" ON public.shops;
CREATE POLICY "Shops are public" ON public.shops FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Owners open their shop" ON public.shops;
CREATE POLICY "Owners open their shop" ON public.shops
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners edit their shop" ON public.shops;
CREATE POLICY "Owners edit their shop" ON public.shops
  FOR UPDATE TO authenticated USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "Owners close their shop" ON public.shops;
CREATE POLICY "Owners close their shop" ON public.shops
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

-- La RLS filtre les lignes, pas les colonnes : visited_at n'est jamais modifiable par le
-- propriétaire, et slug ne change plus, car le lien est déjà partagé.
REVOKE ALL ON public.shops FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shops TO anon, authenticated;
GRANT INSERT (slug, name, description, logo_url, addresses, phones, whatsapp, email, whatsapp_groups, hours)
  ON public.shops TO authenticated;
GRANT UPDATE (name, description, logo_url, addresses, phones, whatsapp, email, whatsapp_groups, hours)
  ON public.shops TO authenticated;
GRANT DELETE ON public.shops TO authenticated;

-- La visite vaut pour un nom et des adresses : si l'un change, il faut revenir voir.
CREATE OR REPLACE FUNCTION public.reset_shop_visit()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.name IS DISTINCT FROM OLD.name OR NEW.addresses IS DISTINCT FROM OLD.addresses THEN
    NEW.visited_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reset_shop_visit ON public.shops;
CREATE TRIGGER reset_shop_visit
  BEFORE UPDATE ON public.shops
  FOR EACH ROW EXECUTE FUNCTION public.reset_shop_visit();

CREATE OR REPLACE FUNCTION public.set_shop_visited(p_shop_id UUID, p_visited BOOLEAN)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.is_admin) THEN
    RAISE EXCEPTION 'Accès réservé aux administrateurs' USING ERRCODE = '42501';
  END IF;
  UPDATE public.shops SET visited_at = CASE WHEN p_visited THEN NOW() END WHERE id = p_shop_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_shop_visited(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_shop_visited(UUID, BOOLEAN) TO authenticated;

COMMIT;

-- Prévient l'API de Supabase qu'une nouvelle table existe.
NOTIFY pgrst, 'reload schema';
