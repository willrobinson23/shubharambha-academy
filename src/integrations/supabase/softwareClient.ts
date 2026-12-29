import { createClient } from "@supabase/supabase-js";

const SOFTWARE_SUPABASE_URL =
  (import.meta.env.VITE_SOFTWARE_SUPABASE_URL as string | undefined)?.trim() ||
  "https://uzdvrpkzntoubcpbmmmt.supabase.co";

// Read-only publishable key only. NEVER place a secret/service_role key here.
const SOFTWARE_SUPABASE_PUBLISHABLE_KEY =
  (import.meta.env.VITE_SOFTWARE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ||
  "sb_publishable_SNhZ9Rpc_GTwJENeD4-CsQ_0oq19OCW";

export const softwareSupabase = createClient(
  SOFTWARE_SUPABASE_URL,
  SOFTWARE_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }
);
