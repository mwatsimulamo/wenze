import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

/** Crée le profil s'il manque. Sans profil, la base refuse les annonces et les boutiques. Ne remplace jamais un profil existant. */
export const ensureProfile = async (user: User) => {
  const known = user.user_metadata as { full_name?: string; name?: string } | undefined;
  const { error } = await supabase.from('profiles')
    .upsert({ id: user.id, full_name: known?.full_name || known?.name || '' }, { onConflict: 'id', ignoreDuplicates: true });
  if (error) throw error;
};

/** Enregistre et, si le profil manquait, le crée puis recommence une fois. */
export const withProfile = async <T,>(user: User, save: () => Promise<T>): Promise<T> => {
  try {
    return await save();
  } catch (error) {
    if ((error as { code?: string }).code !== '23503') throw error;
    await ensureProfile(user);
    return save();
  }
};
