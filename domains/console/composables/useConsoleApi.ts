/**
 * Calls to the console's server routes (`/api/console/**`). They need the
 * signed-in user's access token as a Bearer header, never just the cookie,
 * so other sites can't trigger them.
 */
export function useConsoleApi() {
  const supabase = useSupabaseClient();

  async function authHeader(): Promise<Record<string, string>> {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error("You're signed out. Sign in again.");
    return { Authorization: `Bearer ${token}` };
  }

  /** JSON request; errors carry the server's message */
  async function request<T>(
    path: string,
    options: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {},
  ): Promise<T> {
    try {
      // Typed by the caller: Nitro's route typing can't follow a string path
      const response: unknown = await $fetch(path, {
        method: options.method ?? "GET",
        body: options.body as Record<string, unknown> | undefined,
        headers: await authHeader(),
      });
      return response as T;
    } catch (error) {
      const data = (error as { data?: { statusMessage?: string } }).data;
      throw new Error(
        data?.statusMessage || (error as Error).message || "Request failed",
      );
    }
  }

  return { authHeader, request };
}
