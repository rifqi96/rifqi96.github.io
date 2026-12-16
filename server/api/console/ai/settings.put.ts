import { z } from "zod";
import { AI_KEYS } from "~/server/utils/ai/config";

const Body = z.object({
  model: z.string().trim().max(200).optional(),
  /** New API key; omitted keeps the current one */
  apiKey: z.string().trim().min(10).max(500).optional(),
  /** Remove the stored key */
  clearApiKey: z.boolean().optional(),
});

/** Save AI settings. The key goes to Vault and is never echoed back. */
export default defineEventHandler(async (event) => {
  await requireSuperadmin(event);
  const body = Body.safeParse(await readBody(event));
  if (!body.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid settings" });
  }

  const { model, apiKey, clearApiKey } = body.data;
  if (model !== undefined) {
    await setSetting(
      AI_KEYS.openRouterModel,
      model,
      "OpenRouter model used by the AI writer",
    );
  }
  if (clearApiKey) {
    await deleteSecretSetting(AI_KEYS.openRouterApiKey);
  } else if (apiKey) {
    await setSecretSetting(
      AI_KEYS.openRouterApiKey,
      apiKey,
      "OpenRouter API key (AI writer)",
    );
  }
  return { ok: true };
});
