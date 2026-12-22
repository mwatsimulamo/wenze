import { isAdmin } from '../utils/checkAdmin';
import { useCached } from '../utils/liveData';

/** Vrai pour un admin, indéfini pendant la vérification. Ne protège rien : la base vérifie chaque décision. */
export const useIsAdmin = (userId: string | undefined): boolean | undefined =>
  useCached(`admin-${userId ?? 'personne'}`, async () => Boolean(userId) && isAdmin(userId)).data;
