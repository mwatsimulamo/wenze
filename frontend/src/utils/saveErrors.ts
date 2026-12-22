/** Raison d'un enregistrement refusé. « Vérifiez votre connexion » n'est dit que si c'est bien elle. */
export const saveError = (cause: unknown): string => {
  const { code = '', message = '' } = (cause ?? {}) as { code?: string; message?: string };
  if (/failed to fetch|networkerror|load failed|timeout/i.test(message)) return 'Pas de connexion. Vérifiez votre réseau, puis réessayez.';
  if (/^PGRST30[1-3]$/.test(code) || /jwt|not authenticated/i.test(message)) return 'Votre session a expiré. Reconnectez-vous, puis réessayez.';
  if (/compte suspendu/i.test(message)) return 'Votre compte est suspendu. La raison est dans « Mon compte ».';
  if (/place_valid/.test(message)) return 'Le point sur la carte est hors du Congo. Retirez-le, ou touchez le bon endroit.';
  if (code === '23505' && /owner_id/.test(message)) return 'Vous avez déjà une boutique. Rechargez cette page pour la modifier.';
  if (/mime type|maximum allowed size|payload too large/i.test(message)) return 'Cette photo n’est pas acceptée. Choisissez une image JPG ou PNG plus légère.';
  if (code === '23514') return `Une réponse n’est pas acceptée. Vérifiez vos réponses, puis réessayez. (${message.match(/constraint "(\w+)"/)?.[1] ?? code})`;
  if (code === '23503') return 'Votre compte n’est pas complet. Déconnectez-vous, reconnectez-vous, puis réessayez.';
  return `Le site a refusé l’enregistrement. Votre connexion n’est pas en cause. Envoyez-nous ce code : ${code || 'inconnu'}.`;
};
