import type { AiSettings } from "@/types/Ai";
import { AI_KEYS, AI_REQUESTS_PER_HOUR } from "~/server/utils/ai/config";
import { countAiRequestsLastHour } from "~/server/utils/ai/requestLog";

/** AI settings for the console. The API key only as a status, never its value. */
export default defineEventHandler(async (event): Promise<AiSettings> => {
  const { userId } = await requireSuperadmin(event);
  const [model, key, used] = await Promise.all([
    getSetting(AI_KEYS.openRouterModel),
    secretSettingStatus(AI_KEYS.openRouterApiKey),
    countAiRequestsLastHour(userId),
  ]);
  return {
    openRouter: { model: model ?? "", key },
    limit: { perHour: AI_REQUESTS_PER_HOUR, usedLastHour: used },
  };
});
