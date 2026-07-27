import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import type { Profile } from '@/lib/types';
import { ensureProfile, getProfile } from '@/lib/data';

interface AuthState {
  session: import('@supabase/supabase-js').Session | null;
  profile: Profile | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, profile: null, loading: true });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setState((s) => ({ ...s, session: data.session, loading: false }));
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        setState((s) => ({ ...s, session, loading: false }));
      })();
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (state.session?.user) {
      (async () => {
        try {
          let profile = await getProfile(state.session!.user.id);
          if (!profile) {
            profile = await ensureProfile(
              state.session!.user.id,
              state.session!.user.email ?? '',
              (state.session!.user.user_metadata?.full_name as string) ?? 'Owner',
              'admin',
            );
          }
          setState((s) => ({ ...s, profile }));
        } catch {
          setState((s) => ({ ...s, profile: null }));
        }
      })();
    } else {
      setState((s) => ({ ...s, profile: null }));
    }
  }, [state.session?.user?.id]);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (error) throw error;
    if (data.user) {
      await ensureProfile(data.user.id, email, fullName, 'admin');
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setState({ session: null, profile: null, loading: false });
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) throw error;
  };

  const refreshProfile = async () => {
    if (state.session?.user) {
      const p = await getProfile(state.session.user.id);
      setState((s) => ({ ...s, profile: p }));
    }
  };

  return (
    <AuthContext.Provider value={{ ...state, signIn, signUp, signOut, resetPassword, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
