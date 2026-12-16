import type { AiModelOption } from "@/types/Ai";
import { openRouterBaseUrl } from "./config";

/** An error from OpenRouter, with a code the console can explain */
export class OpenRouterError extends Error {
  constructor(
    public code: string,
    message: string,
    public status?: number,
  ) {
    super(message);
  }
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface JsonSchemaFormat {
  name: string;
  schema: Record<string, unknown>;
}

export type StreamChunk =
  | { type: "text"; text: string }
  | { type: "usage"; inputTokens?: number; outputTokens?: number };

const headers = (apiKey: string) => {
  const site = useRuntimeConfig().public.mainDomain;
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    // Optional attribution shown on openrouter.ai
    "HTTP-Referer": `https://${site}`,
    "X-Title": "rifqi.dev console",
  };
};

/** Turn an HTTP error response into a readable error */
async function toError(response: Response): Promise<OpenRouterError> {
  let message = response.statusText;
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    message = body.error?.message || message;
  } catch {
    // not JSON
  }
  const code =
    response.status === 401
      ? "invalid_key"
      : response.status === 402
        ? "no_credits"
        : response.status === 429
          ? "rate_limited"
          : response.status === 404
            ? "model_unavailable"
            : "provider_error";
  return new OpenRouterError(code, message, response.status);
}

/** Models that can return JSON matching a schema, cheapest first */
export async function listOpenRouterModels(
  apiKey: string,
): Promise<AiModelOption[]> {
  const response = await fetch(`${openRouterBaseUrl()}/models`, {
    headers: headers(apiKey),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw await toError(response);
  const body = (await response.json()) as {
    data: Array<{
      id: string;
      name?: string;
      context_length?: number;
      supported_parameters?: string[];
      pricing?: { prompt?: string; completion?: string };
      architecture?: { output_modalities?: string[] };
    }>;
  };
  const perMillion = (value?: string) =>
    value === undefined || Number.isNaN(Number(value))
      ? undefined
      : Number(value) * 1_000_000;

  return body.data
    .filter(
      (model) =>
        (model.supported_parameters ?? []).includes("structured_outputs") &&
        (model.architecture?.output_modalities ?? ["text"]).includes("text"),
    )
    .map((model) => ({
      id: model.id,
      name: model.name ?? model.id,
      contextLength: model.context_length,
      promptPrice: perMillion(model.pricing?.prompt),
      completionPrice: perMillion(model.pricing?.completion),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Stream a chat completion whose answer is JSON matching `format.schema`.
 * Yields text deltas, then token usage when OpenRouter reports it.
 */
export async function* streamOpenRouterJson(options: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  format: JsonSchemaFormat;
  maxTokens?: number;
  signal: AbortSignal;
}): AsyncGenerator<StreamChunk> {
  const response = await fetch(`${openRouterBaseUrl()}/chat/completions`, {
    method: "POST",
    headers: headers(options.apiKey),
    signal: options.signal,
    body: JSON.stringify({
      model: options.model,
      messages: options.messages,
      stream: true,
      max_tokens: options.maxTokens ?? 4000,
      response_format: {
        type: "json_schema",
        json_schema: {
          name: options.format.name,
          strict: true,
          schema: options.format.schema,
        },
      },
      // Only route to endpoints that honour the JSON schema
      provider: { require_parameters: true },
      usage: { include: true },
    }),
  });
  if (!response.ok || !response.body) throw await toError(response);

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;

    // SSE: events are separated by blank lines; ": …" lines are keep-alives
    let boundary = buffer.indexOf("\n");
    while (boundary !== -1) {
      const line = buffer.slice(0, boundary).trim();
      buffer = buffer.slice(boundary + 1);
      boundary = buffer.indexOf("\n");
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") return;

      let chunk: {
        error?: { message?: string; code?: string | number };
        choices?: Array<{
          delta?: { content?: string | null };
          finish_reason?: string | null;
        }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      try {
        chunk = JSON.parse(data);
      } catch {
        continue;
      }

      if (chunk.error) {
        throw new OpenRouterError(
          "provider_error",
          chunk.error.message ?? "The model stopped with an error",
        );
      }
      const text = chunk.choices?.[0]?.delta?.content;
      if (text) yield { type: "text", text };
      if (chunk.usage) {
        yield {
          type: "usage",
          inputTokens: chunk.usage.prompt_tokens,
          outputTokens: chunk.usage.completion_tokens,
        };
      }
    }
  }
}
