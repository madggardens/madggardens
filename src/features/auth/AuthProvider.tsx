import { useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';
import type { Session } from '@supabase/supabase-js';

import {
  isTestAccount,
  supportsDirectTestLogin,
  testAccountPassword,
} from '../../../shared/test-accounts';
import { supabase } from '../../lib/supabase';
import { AuthContext } from './auth-context';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (active) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (active) {
        setSession(nextSession);
        setIsLoading(false);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      isLoading,
      async requestEmailLink(email: string, shouldCreateUser: boolean) {
        if (!shouldCreateUser && isTestAccount(email) && supportsDirectTestLogin(supabaseUrl)) {
          const { error } = await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password: testAccountPassword,
          });
          if (error) throw error;
          return 'signed-in' as const;
        }

        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: {
            emailRedirectTo: new URL('/cuenta', window.location.origin).toString(),
            shouldCreateUser,
          },
        });
        if (error) throw error;
        return 'email-sent' as const;
      },
      async signInWithGoogle() {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: new URL('/cuenta', window.location.origin).toString() },
        });
        if (error) throw error;
      },
      async signOut() {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      },
    }),
    [isLoading, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
