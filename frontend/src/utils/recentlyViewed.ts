const KEY = 'uhakika-vus';

/** Annonces ouvertes récemment, gardées seulement dans ce navigateur. */
export const getRecentlyViewed = (): string[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
};

export const rememberViewed = (id: string): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...getRecentlyViewed().filter((other) => other !== id)].slice(0, 8)));
  } catch {
    // Navigation privée ou stockage plein : cette aide n'est pas indispensable.
  }
};
