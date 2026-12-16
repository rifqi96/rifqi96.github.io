import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Session-less Supabase client (anon key) for public reads in server routes.
 * It never stores auth state, so one instance is shared between requests;
 * row-level security limits it to what any visitor can see.
 */
let client: SupabaseClient | undefined;

export const usePublicSupabase = (): SupabaseClient => {
  if (client) return client;
  const { supabaseUrl, supabaseKey } = useRuntimeConfig().public;
  client = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return client;
};
