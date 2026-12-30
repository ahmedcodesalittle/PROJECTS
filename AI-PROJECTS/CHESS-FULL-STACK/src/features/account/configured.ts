/** Next.js writes these into the page when it is built, which only works if they are spelled out in full. */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

/** Without a database the game still works. Everything about accounts then stays out of sight. */
export const ACCOUNTS_ON = Boolean(SUPABASE_URL && PUBLISHABLE_KEY);

export const EMAIL_ON = process.env.NEXT_PUBLIC_EMAIL_AUTH === 'true';
