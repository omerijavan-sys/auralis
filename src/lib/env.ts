export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? '').replace(/\/$/, '');
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '/auralis').replace(/\/$/, '');
/** Where Google/email sign-in comes back to. Must be on Supabase's allowed redirect list. */
export const AUTH_RETURN_URL = (process.env.NEXT_PUBLIC_AUTH_RETURN_URL ?? '').replace(/\/$/, '');
/** Demo mode: sample songs instead of Audius (for design previews only). */
export const DEMO = process.env.NEXT_PUBLIC_AURALIS_DEMO === '1';
export const hasSupabase = () => Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
