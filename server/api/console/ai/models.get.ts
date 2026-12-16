import { AI_KEYS } from "~/server/utils/ai/config";
import {
  listOpenRouterModels,
  OpenRouterError,
} from "~/server/utils/ai/openrouter";

/** OpenRouter models that support structured outputs (for the picker) */
export default defineEventHandler(async (event) => {
  await requireSuperadmin(event);
  const apiKey = await getSecretSetting(AI_KEYS.openRouterApiKey);
  if (!apiKey) {
    throw createError({
      statusCode: 400,
      statusMessage: "Save an OpenRouter API key first",
    });
  }
  try {
    return await listOpenRouterModels(apiKey);
  } catch (error) {
    const message =
      error instanceof OpenRouterError
        ? error.message
        : "OpenRouter is unreachable";
    throw createError({ statusCode: 502, statusMessage: message });
  }
});
