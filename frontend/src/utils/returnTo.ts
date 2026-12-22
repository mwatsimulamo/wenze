import { useLocation } from 'react-router-dom';

const KEY = 'uhakika-retour';
const TEN_MINUTES = 10 * 60 * 1000;

// Seulement un chemin du site : « //autre-site » mènerait ailleurs.
const isInternal = (path: unknown): path is string => typeof path === 'string' && /^\/(?![/\\])/.test(path);

/** État à donner au lien « Se connecter » pour revenir ici ensuite. */
export const useReturnState = () => {
  const { pathname, search } = useLocation();
  return { from: pathname + search };
};

/** Page à rouvrir après la connexion. */
export const useReturnPath = (): string => {
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  return isInternal(from) ? from : '/';
};

/** La connexion Google quitte le site : on note la page avant de partir. */
export const rememberReturn = (path: string) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch { /* Stockage refusé : on reviendra simplement à l'accueil. */ }
};

export const takeReturn = (): string | null => {
  try {
    const { path, at } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
    sessionStorage.removeItem(KEY);
    return isInternal(path) && Date.now() - at < TEN_MINUTES ? path : null;
  } catch {
    return null;
  }
};
