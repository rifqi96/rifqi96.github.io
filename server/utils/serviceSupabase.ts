import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for server routes that read or write what
 * no browser client may: secret settings (Vault) and the AI request log.
 * Bypasses row-level security, so callers must check who is asking first
 * (`requireSuperadmin`).
 */
let client: SupabaseClient | undefined;

export const useServiceSupabase = (): SupabaseClient => {
  if (client) return client;
  const config = useRuntimeConfig();
  if (!config.supabaseServiceKey) {
    throw createError({
      statusCode: 500,
      statusMessage: "NUXT_SUPABASE_SERVICE_KEY is not set",
    });
  }
  client = createClient(config.public.supabaseUrl, config.supabaseServiceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return client;
};
