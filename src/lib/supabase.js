import { createClient } from '@supabase/supabase-js';

const url = import.meta.env?.VITE_SUPABASE_URL;
const key = import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY;

export const isSupabaseReady = Boolean(url && key);
export const supabase = isSupabaseReady ? createClient(url, key) : null;

let session = null;

/**
 * Give each visitor a private, anonymous account, with no sign-up form.
 * The database uses it to keep one visitor's passages away from another's.
 */
export function ensureSession() {
  session ??= (async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) return;
    const { error } = await supabase.auth.signInAnonymously();
    if (!error) return;
    if (/anonymous/i.test(error.message))
      throw new Error('Turn on anonymous sign-ins in Supabase: Authentication > Sign In / Providers.');
    throw new Error(`Could not connect to the database. ${error.message}`);
  })().catch((error) => {
    session = null; // try again next time
    throw error;
  });
  return session;
}
