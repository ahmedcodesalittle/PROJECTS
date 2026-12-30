import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { PUBLISHABLE_KEY, SUPABASE_URL } from './configured';

/** Acts as whoever sent the request, with only their rights. For route handlers, which may set cookies. */
export async function visitorClient() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL, PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (changed) => changed.forEach(({ name, value, options }) => jar.set(name, value, options)),
    },
  });
}

/** Can do anything. Only for deleting a login and for the daily visit. */
export function adminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('SUPABASE_SECRET_KEY is not set');
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
