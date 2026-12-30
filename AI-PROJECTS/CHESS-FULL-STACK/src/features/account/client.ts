import { createBrowserClient } from '@supabase/ssr';
import { PUBLISHABLE_KEY, SUPABASE_URL } from './configured';

/** One shared client. Only ever imported on demand, so that guests never download it. */
export const accountClient = () => createBrowserClient(SUPABASE_URL, PUBLISHABLE_KEY);
