import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import { clearCache } from '../utils/liveData';
import { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const userId = useRef<string | null>(null);

  // Le profil se prépare à côté : la page n'a pas besoin de l'attendre.
  const applySession = (session: Session | null) => {
    const next = session?.user ?? null;
    const changed = (next?.id ?? null) !== userId.current;
    if (changed) {
      clearCache();
      userId.current = next?.id ?? null;
    }
    setSession(session);
    // Garder le même objet évite de tout recharger au simple renouvellement de la session.
    setUser((current) => (current && next && current.id === next.id && current.updated_at === next.updated_at ? current : next));
    setLoading(false);
    if (next && changed) void ensureUserProfile(next);
  };

  // S'assurer que chaque utilisateur auth a un profil dans la table "profiles"
  const ensureUserProfile = async (authUser: User) => {
    try {
      const fullName =
        (authUser.user_metadata as any)?.full_name ||
        (authUser.user_metadata as any)?.name ||
        '';

      const { error } = await supabase
        .from('profiles')
        .upsert(
          {
            id: authUser.id,
            full_name: fullName,
          },
          // Ne pas écraser le nom que l'utilisateur a pu changer dans son profil
          { onConflict: 'id', ignoreDuplicates: true }
        );

      if (error) {
        console.warn('⚠️ Erreur lors de la création/mise à jour du profil:', error);
      }
    } catch (err) {
      console.warn('⚠️ Exception lors de ensureUserProfile:', err);
    }
  };

  useEffect(() => {
    supabase.auth.getSession()
      .then(({ data: { session } }) => applySession(session))
      .catch((error) => {
        console.error('Session illisible :', error);
        setLoading(false);
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => applySession(session));

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ session, user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};



