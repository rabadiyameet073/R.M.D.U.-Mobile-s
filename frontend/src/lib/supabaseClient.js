/**
 * Supabase browser client (Google sign-in).
 *
 * No literal project URL or key lives in this file any more. A build that was
 * missing `VITE_SUPABASE_URL` used to fall back to the live project silently,
 * which is the one failure mode you cannot see from the outside: the app works,
 * and it works against production.
 *
 * The client is created lazily, on first use, so an unconfigured environment
 * still renders the whole storefront (nothing else imports this module) and only
 * the sign-in call reports the misconfiguration.
 */

import { createClient } from '@supabase/supabase-js';

let client = null;

function readConfig() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error(
      'Supabase sign-in is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in frontend/.env.',
    );
  }
  return { url, key };
}

/** The shared browser client. Throws a readable error when unconfigured. */
export function getSupabase() {
  if (!client) {
    const { url, key } = readConfig();
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

/**
 * Triggers Google OAuth sign-in flow
 * Redirects back to current page on localhost:5100
 */
export async function signInWithGoogle() {
  const { data, error } = await getSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin, // Automatically uses http://localhost:5100
    },
  });
  if (error) {
    console.error('Error signing in with Google:', error.message);
    throw error;
  }
  return data;
}

/**
 * Signs out current user
 */
export async function signOut() {
  const { error } = await getSupabase().auth.signOut();
  if (error) {
    console.error('Error signing out:', error.message);
    throw error;
  }
}

/**
 * Get current logged in user
 */
export async function getCurrentUser() {
  if (!import.meta.env.VITE_SUPABASE_URL) return null;
  const {
    data: { user },
    error,
  } = await getSupabase().auth.getUser();
  if (error) return null;
  return user;
}
