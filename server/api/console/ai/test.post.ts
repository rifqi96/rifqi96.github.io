import { AI_KEYS } from "~/server/utils/ai/config";
import {
  OpenRouterError,
  streamOpenRouterJson,
} from "~/server/utils/ai/openrouter";
import { assertAiRateLimit, logAiRequest } from "~/server/utils/ai/requestLog";

/** One tiny structured request to check the key and the chosen model */
export default defineEventHandler(async (event) => {
  const { userId } = await requireSuperadmin(event);
  await assertAiRateLimit(userId);

  const [apiKey, model] = await Promise.all([
    getSecretSetting(AI_KEYS.openRouterApiKey),
    getSetting(AI_KEYS.openRouterModel),
  ]);
  if (!apiKey || !model) {
    throw createError({
      statusCode: 400,
      statusMessage: "Save an API key and choose a model first",
    });
  }

  const started = Date.now();
  let text = "";
  let usage: { inputTokens?: number; outputTokens?: number } = {};
  try {
    for await (const chunk of streamOpenRouterJson({
      apiKey,
      model,
      maxTokens: 50,
      signal: AbortSignal.timeout(30_000),
      messages: [{ role: "user", content: 'Reply with {"ok": true}.' }],
      format: {
        name: "ping",
        schema: {
          type: "object",
          properties: { ok: { type: "boolean" } },
          required: ["ok"],
          additionalProperties: false,
        },
      },
    })) {
      if (chunk.type === "text") text += chunk.text;
      else usage = chunk;
    }
    JSON.parse(text);
  } catch (error) {
    const code = error instanceof OpenRouterError ? error.code : "bad_response";
    await logAiRequest({
      userId,
      kind: "test",
      provider: "openrouter",
      model,
      status: "error",
      errorCode: code,
      latencyMs: Date.now() - started,
    });
    const message =
      error instanceof OpenRouterError
        ? error.message
        : "The model didn't return valid JSON";
    throw createError({ statusCode: 502, statusMessage: message });
  }

  const latencyMs = Date.now() - started;
  await logAiRequest({
    userId,
    kind: "test",
    provider: "openrouter",
    model,
    status: "ok",
    latencyMs,
    ...usage,
  });
  return { ok: true, model, latencyMs };
});
