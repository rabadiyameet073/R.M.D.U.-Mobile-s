/**
 * Storefront Supabase Auth hook.
 *
 * Wraps `supabaseClient.js` lazily: when `VITE_SUPABASE_URL` / anon key are not
 * configured, the storefront stays completely functional in guest mode and
 * `configured` is `false`.
 */

import { useEffect, useState } from 'react';

import {
  getSupabase,
  isSupabaseConfigured,
  signInWithGoogle,
  signOut,
} from './supabaseClient';

export function useAuth() {
  const configured = isSupabaseConfigured();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return undefined;
    }

    let alive = true;
    let subscription = null;

    getSupabase()
      .then((supabase) => {
        if (!alive) return undefined;
        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!alive) return;
          setUser(session?.user || null);
          setLoading(false);
        });
        subscription = listener?.subscription || null;
        return supabase.auth.getSession();
      })
      .then((result) => {
        if (!alive || !result) return;
        if (result.error) setError(result.error);
        setUser(result.data?.session?.user || null);
      })
      .catch((err) => alive && setError(err))
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
      subscription?.unsubscribe();
    };
  }, [configured]);

  return {
    configured,
    user,
    loading,
    error,
    signInWithGoogle,
    signOut,
  };
}
