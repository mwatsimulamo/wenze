/** Message clair pour une erreur de connexion, renvoyée en anglais par Supabase. */
export const authError = (error: { message?: string; code?: string; status?: number }): string => {
  const text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  if (/invalid.?(login|credentials)/.test(text)) return 'Email ou mot de passe incorrect.';
  if (/not.?confirmed/.test(text)) return 'Confirmez d’abord votre adresse : ouvrez l’email que nous vous avons envoyé.';
  if (/already|user_exists|email_exists/.test(text)) return 'Un compte existe déjà avec cet email. Connectez-vous.';
  if (/rate.?limit|429|security purposes/.test(text) || error.status === 429) return 'Trop d’essais. Attendez quelques minutes, puis réessayez.';
  if (/same.?password|different from the old/.test(text)) return 'Choisissez un mot de passe différent de l’ancien.';
  if (/weak|password/.test(text)) return 'Ce mot de passe est trop simple. Mettez au moins 6 caractères.';
  if (/invalid.*email|email.*invalid/.test(text)) return 'Cette adresse email n’est pas valide.';
  if (/fetch|network|timeout/.test(text)) return 'Pas de connexion. Vérifiez votre réseau, puis réessayez.';
  return 'Cela n’a pas marché. Réessayez dans un instant.';
};

/** Google refuse la connexion dans le navigateur intégré de Facebook, Instagram ou TikTok. */
export const isInAppBrowser = (agent = navigator.userAgent): boolean => /FBAN|FBAV|FB_IAB|Instagram|TikTok|musical_ly|BytedanceWebview/i.test(agent);
