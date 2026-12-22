import { useEffect, useState } from 'react';

// Garde les données déjà vues : la page s'affiche tout de suite, puis se met à jour sans bruit.
const store = new Map<string, unknown>();
const pending = new Map<string, Promise<unknown>>();

export const peek = <T,>(key: string): T | undefined => store.get(key) as T | undefined;

export const load = <T,>(key: string, fetcher: () => Promise<T>): Promise<T> => {
  const running = pending.get(key) as Promise<T> | undefined;
  if (running) return running;
  const request = fetcher()
    .then((data) => {
      if (pending.get(key) === request) store.set(key, data);
      return data;
    })
    .finally(() => { if (pending.get(key) === request) pending.delete(key); });
  pending.set(key, request);
  return request;
};

export const forget = (key: string) => {
  store.delete(key);
  pending.delete(key);
};

/** À appeler quand la personne change, pour ne jamais montrer les données d'un autre compte. */
export const clearCache = () => {
  store.clear();
  pending.clear();
};

export const useCached = <T,>(key: string, fetcher: () => Promise<T>): { data: T | undefined; failed: boolean } => {
  const [state, setState] = useState({ key, data: peek<T>(key), failed: false });

  useEffect(() => {
    let current = true;
    load(key, fetcher)
      .then((data) => current && setState({ key, data, failed: false }))
      .catch((error) => {
        console.error('Chargement impossible :', error);
        if (current) setState({ key, data: peek<T>(key), failed: true });
      });
    return () => { current = false; };
    // La clé identifie la demande : une nouvelle fonction seule ne doit pas relancer le chargement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const data = state.key === key ? state.data : peek<T>(key);
  return { data, failed: state.key === key && state.failed && data === undefined };
};
