import { useSupabaseClient } from "@/composables/useSupabaseClient";
import type { AuthOptions } from "../types";
import type { UserProfile } from "@/types/User";

// Authentication methods
export const supabaseAuth = {
  // Sign in with Google SSO
  async signInWithGoogle(options: AuthOptions = { rememberMe: false }) {
    const supabase = useSupabaseClient();
    const { rememberMe } = options;

    // Must stay on the Supabase "Redirect URLs" allow-list as-is (no query
    // string); the post-login destination is kept in sessionStorage instead.
    const redirectTo = `${window.location.origin}/callback`;

    return supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
        queryParams: {
          remember_me: rememberMe ? "true" : "false",
        },
      },
    });
  },

  // Sign in with an email and password. Accounts are created by the owner
  // (Supabase dashboard or `scripts/seed-local.ts`); there's no sign-up form.
  async signInWithPassword(email: string, password: string) {
    const supabase = useSupabaseClient();
    return supabase.auth.signInWithPassword({ email, password });
  },

  // Sign out of this browser. The session cookie is shared by every
  // subdomain, so this signs out of rifqi.dev, auth.* and console.* at once.
  async signOut() {
    const supabase = useSupabaseClient();
    return supabase.auth.signOut({ scope: "local" });
  },

  // Get the current session
  async getSession() {
    const supabase = useSupabaseClient();
    return supabase.auth.getSession();
  },

  // Get the current user
  async getUserProfile(): Promise<UserProfile | null> {
    const supabase = useSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return null;

    // Get the extended profile from the profiles table
    const { data: profile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();

    if (!profile) return null;

    return {
      id: user.id,
      email: user.email || "",
      full_name: profile.full_name,
      avatar_url: profile.avatar_url,
      created_at: user.created_at || new Date().toISOString(),
      updated_at: profile.updated_at,
      role: profile.role,
    };
  },
};

// Whitelist methods
export const supabaseWhitelist = {
  /**
   * Whether the signed-in user is whitelisted. Asks the same function as the
   * row policies, so pages and data agree. Reading the `whitelist` table here
   * would not work: only superadmins can.
   */
  async isWhitelisted(): Promise<boolean> {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase.rpc("is_whitelisted_user");

    if (error) throw error;
    return data === true;
  },

  // Get all whitelist entries
  async getAllWhitelistEntries() {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("whitelist")
      .select("*, added_by:profiles(email)")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data;
  },

  // Check if a user is on the whitelist
  async checkEmail(email: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("whitelist")
      .select("id")
      .eq("email", email)
      .maybeSingle();

    if (error) throw error;
    return !!data; // Return true if data exists
  },
};
