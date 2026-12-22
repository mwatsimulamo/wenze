import { supabase } from '../lib/supabase';
import { useCached } from '../utils/liveData';

const fetchIsAdmin = async (userId: string | undefined): Promise<boolean> => {
  if (!userId) return false;
  const { data, error } = await supabase.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
  // Une panne n'est pas un refus : elle ne doit pas dire « vous n'êtes pas admin ».
  if (error) throw error;
  return data?.is_admin === true;
};

/** `admin` est indéfini pendant la vérification. Ne protège rien : la base vérifie chaque décision. */
export const useAdminRight = (userId: string | undefined): { admin: boolean | undefined; failed: boolean } => {
  const { data, failed } = useCached(`admin-${userId ?? 'personne'}`, () => fetchIsAdmin(userId));
  return { admin: data, failed };
};
export const useIsAdmin = (userId: string | undefined): boolean | undefined => useAdminRight(userId).admin;
