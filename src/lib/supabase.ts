import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** Real sign-in is on only when both values are set. Without them the app runs as the offline demo. */
export const authEnabled = !!(url && key);
export const allowSignup = import.meta.env.VITE_ALLOW_SIGNUP === "true";

/** The key here is the publishable one. It is safe in the browser because row level security guards every table. */
export const supabase = authEnabled
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })
  : null;
