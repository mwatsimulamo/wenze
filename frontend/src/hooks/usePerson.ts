import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { forget, useCached } from '../utils/liveData';

export interface Person { full_name: string | null; avatar_url: string | null }
const CHANGED = 'uhakika-profil';
const keyOf = (userId: string) => `personne-${userId}`;

const fetchPerson = async (userId: string): Promise<Person | null> => {
  const { data, error } = await supabase.from('profiles').select('full_name, avatar_url').eq('id', userId).maybeSingle();
  if (error) throw error;
  return data;
};

/** À appeler quand la personne change son nom ou sa photo : son espace se met à jour tout de suite. */
export const personChanged = (userId: string, person: Person) => {
  forget(keyOf(userId));
  window.dispatchEvent(new CustomEvent<Person>(CHANGED, { detail: person }));
};

export const usePerson = (userId: string): Person | null | undefined => {
  const { data } = useCached(keyOf(userId), () => fetchPerson(userId));
  const [changed, setChanged] = useState<Person | null>(null);
  useEffect(() => {
    const update = (event: Event) => setChanged((event as CustomEvent<Person>).detail);
    window.addEventListener(CHANGED, update);
    return () => window.removeEventListener(CHANGED, update);
  }, []);
  return changed ?? data;
};
