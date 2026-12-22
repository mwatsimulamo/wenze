import { supabase } from '../lib/supabase';

/**
 * Colonnes de `profiles` lisibles par le site. L'email n'en fait pas partie :
 * `select('*')` sur profiles est refusé par la base (voir harden_access_control.sql).
 */
export const PUBLIC_PROFILE_COLUMNS =
  'id, username, full_name, avatar_url, wallet_address, reputation_score, is_verified, created_at';

/**
 * Emails des utilisateurs, réservés aux administrateurs.
 * Retourne une Map vide si la lecture échoue, pour ne pas bloquer la page.
 */
export const getUserEmailsAsAdmin = async (
  userIds: string[]
): Promise<Map<string, string>> => {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();

  const { data, error } = await supabase.rpc('admin_get_user_emails', {
    p_user_ids: ids,
  });

  if (error) {
    console.error('Impossible de lire les emails des utilisateurs:', error);
    return new Map();
  }

  return new Map(
    (data || []).map((row: { user_id: string; email: string }) => [row.user_id, row.email])
  );
};
