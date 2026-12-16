/** Settings keys and limits of the AI writer */
export const AI_KEYS = {
  openRouterApiKey: "AI_OPENROUTER_API_KEY",
  openRouterModel: "AI_OPENROUTER_MODEL",
} as const;

/** Requests per user per rolling hour (drafts, rewrites and tests) */
export const AI_REQUESTS_PER_HOUR = 30;

/** OpenRouter API base; overridable to test against a local mock */
export const openRouterBaseUrl = () =>
  (useRuntimeConfig().aiOpenrouterBaseUrl as string | undefined) ||
  "https://openrouter.ai/api/v1";
