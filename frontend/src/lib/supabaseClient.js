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

let clientPromise = null;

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

/** The shared browser client (loaded dynamically only when needed). */
export async function getSupabase() {
  if (!clientPromise) {
    clientPromise = (async () => {
      const { url, key } = readConfig();
      const { createClient } = await import('@supabase/supabase-js');
      return createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    })();
  }
  return clientPromise;
}

/**
 * Triggers Google OAuth sign-in flow
 * Redirects back to current page on localhost:5100
 */
export async function signInWithGoogle() {
  const supabase = await getSupabase();
  const { data, error } = await supabase.auth.signInWithOAuth({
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
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error('Error signing out:', error.message);
    throw error;
  }
}

/**
 * Get current logged in user
 */
export async function getCurrentUser() {
  if (!isSupabaseConfigured()) return null;
  const supabase = await getSupabase();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error) return null;
  return user;
}

export function isSupabaseConfigured() {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL &&
      (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY),
  );
}

/**
 * Fast synchronous check for an existing Supabase Auth session in localStorage.
 * Prevents anonymous storefront visitors from downloading the ~228 KB
 * `@supabase/supabase-js` SDK just to discover there is no active session.
 */
function hasStoredSupabaseSession() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && /^sb-.*-auth-token$/.test(key)) {
        const raw = window.localStorage.getItem(key);
        if (raw && raw !== 'null' && raw !== '{}') return true;
      }
    }
  } catch {
    return false;
  }
  return false;
}

/** Current Supabase access token, or null when unconfigured / signed out. */
export async function getAccessToken() {
  if (!isSupabaseConfigured() || !hasStoredSupabaseSession()) return null;
  try {
    const supabase = await getSupabase();
    const {
      data: { session },
    } = await supabase.auth.getSession();
    return session?.access_token || null;
  } catch {
    return null;
  }
}
