import { AI_REQUESTS_PER_HOUR } from "./config";

/** AI request log: per-user rate limit and usage records */

export async function countAiRequestsLastHour(userId: string): Promise<number> {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await useServiceSupabase()
    .from("ai_requests")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("created_at", since);
  if (error) throw error;
  return count ?? 0;
}

export async function assertAiRateLimit(userId: string): Promise<void> {
  const used = await countAiRequestsLastHour(userId);
  if (used >= AI_REQUESTS_PER_HOUR) {
    throw createError({
      statusCode: 429,
      statusMessage: `Limit of ${AI_REQUESTS_PER_HOUR} AI requests an hour reached. Try again later.`,
    });
  }
}

export async function logAiRequest(entry: {
  userId: string;
  kind: "draft" | "rewrite" | "test";
  provider: string;
  model?: string;
  status: "ok" | "error" | "aborted";
  errorCode?: string;
  latencyMs?: number;
  inputTokens?: number;
  outputTokens?: number;
}): Promise<void> {
  // Never let logging break the response
  const { error } = await useServiceSupabase()
    .from("ai_requests")
    .insert({
      user_id: entry.userId,
      kind: entry.kind,
      provider: entry.provider,
      model: entry.model ?? null,
      status: entry.status,
      error_code: entry.errorCode ?? null,
      latency_ms: entry.latencyMs ?? null,
      input_tokens: entry.inputTokens ?? null,
      output_tokens: entry.outputTokens ?? null,
    });
  if (error) console.error("AI request log failed:", error.message);
}
