import { z } from "zod";
import type { DraftResult, WriterEvent, WriterRequest } from "@/types/Ai";
import { AI_KEYS, aiTimeLimitMs } from "~/server/utils/ai/config";
import {
  OpenRouterError,
  streamOpenRouterJson,
} from "~/server/utils/ai/openrouter";
import { readPartialJsonString } from "~/server/utils/ai/partialJson";
import {
  draftFormat,
  draftMessages,
  DRAFT_MAX_TOKENS,
  rewriteFormat,
  rewriteMessages,
} from "~/server/utils/ai/prompts";
import { assertAiRateLimit, logAiRequest } from "~/server/utils/ai/requestLog";
import {
  cleanDescription,
  sanitizeContentHtml,
} from "~/server/utils/ai/sanitize";

const text = (max: number) => z.string().max(max).optional();

const ProjectFacts = z.object({
  title: text(300),
  technologies: z.array(z.string().max(100)).max(50).optional(),
  link: text(500),
  repoUrl: text(500),
  startDate: text(40),
  endDate: text(40),
  role: text(300),
  outcome: text(500),
});

const PostFacts = z.object({
  title: text(300),
  tags: z.array(z.string().max(100)).max(50).optional(),
  description: text(2000),
});

const ProjectBrief = z.object({
  summary: text(4000),
  problem: text(4000),
  role: text(4000),
  decisions: text(4000),
  results: text(4000),
  notes: text(4000),
});

const PostBrief = z.object({
  topic: text(4000),
  audience: text(4000),
  points: text(8000),
  experience: text(8000),
  takeaway: text(4000),
  notes: text(4000),
});

const Draft = z.object({
  kind: z.literal("draft"),
  target: z.enum(["description", "content", "both"]),
  mode: z.enum(["fill", "rewrite"]),
  existing: z
    .object({ description: text(2000), content: text(60_000) })
    .optional(),
});

const Rewrite = z.object({
  kind: z.literal("rewrite"),
  field: z.enum(["description", "content"]),
  text: z.string().min(1).max(20_000),
  before: text(2000),
  after: text(2000),
  instruction: text(500),
});

const project = { subject: z.literal("project"), facts: ProjectFacts };
const post = { subject: z.literal("post"), facts: PostFacts };

const Request = z.union([
  Draft.extend({ ...project, brief: ProjectBrief }),
  Draft.extend({ ...post, brief: PostBrief }),
  Rewrite.extend(project),
  Rewrite.extend(post),
]);

/** What the model returns, before cleaning */
const Answer = z.object({
  description: z.string().optional(),
  content: z.string().optional(),
  replacement: z.string().optional(),
});

/** How often the live preview is updated */
const PROGRESS_INTERVAL_MS = 120;

/**
 * Write or rewrite the description and content of a project or blog post with
 * OpenRouter, streamed to the console as server-sent events: `start`, then
 * `progress` (the text of a field so far), then `done` with the validated
 * and sanitised result, or `error`. Nothing is saved here.
 */
export default defineEventHandler(async (event) => {
  const { userId } = await requireSuperadmin(event);

  const parsed = Request.safeParse(await readBody(event));
  if (!parsed.success) {
    throw createError({ statusCode: 400, statusMessage: "Invalid request" });
  }
  const request = parsed.data as WriterRequest;

  await assertAiRateLimit(userId);
  const [apiKey, model] = await Promise.all([
    getSecretSetting(AI_KEYS.openRouterApiKey),
    getSetting(AI_KEYS.openRouterModel),
  ]);
  if (!apiKey || !model) {
    throw createError({
      statusCode: 400,
      statusMessage: "Set up OpenRouter in Console → Settings → AI first",
    });
  }

  const stream = createEventStream(event);
  const abort = new AbortController();
  stream.onClosed(() => abort.abort());
  const send = (message: WriterEvent) =>
    stream.push(JSON.stringify(message)).catch(() => abort.abort());

  const fields: Array<keyof DraftResult> =
    request.kind === "rewrite"
      ? ["replacement"]
      : request.target === "both"
        ? ["description", "content"]
        : [request.target];

  const run = async () => {
    const started = Date.now();
    let buffer = "";
    let usage: { inputTokens?: number; outputTokens?: number } = {};
    let lastProgress = 0;
    const sent = new Map<string, string>();
    // Stop before the hosting platform kills the function mid-stream
    let timedOut = false;
    const deadline = setTimeout(() => {
      timedOut = true;
      abort.abort();
    }, aiTimeLimitMs());

    const sendProgress = async (force = false) => {
      if (!force && Date.now() - lastProgress < PROGRESS_INTERVAL_MS) return;
      lastProgress = Date.now();
      for (const field of fields) {
        const value = readPartialJsonString(buffer, field);
        if (value !== null && value !== sent.get(field)) {
          sent.set(field, value);
          await send({ type: "progress", field, text: value });
        }
      }
    };

    const log = (status: "ok" | "error" | "aborted", errorCode?: string) =>
      logAiRequest({
        userId,
        kind: request.kind,
        provider: "openrouter",
        model,
        status,
        errorCode,
        latencyMs: Date.now() - started,
        ...usage,
      });

    try {
      await send({ type: "start", provider: "openrouter", model });
      const chunks = streamOpenRouterJson({
        apiKey,
        model,
        signal: abort.signal,
        maxTokens:
          request.kind === "rewrite" ? 1500 : DRAFT_MAX_TOKENS[request.subject],
        ...(request.kind === "draft"
          ? { messages: draftMessages(request), format: draftFormat(request) }
          : { messages: rewriteMessages(request), format: rewriteFormat }),
      });
      for await (const chunk of chunks) {
        if (chunk.type === "text") {
          buffer += chunk.text;
          await sendProgress();
        } else {
          usage = chunk;
        }
      }
      if (timedOut) throw new Error("timeout");
      await sendProgress(true);

      let answer: z.infer<typeof Answer>;
      try {
        answer = Answer.parse(JSON.parse(buffer));
      } catch {
        await log("error", "bad_response");
        await send({
          type: "error",
          code: "bad_response",
          message: "The model's answer was cut off or malformed. Try again.",
        });
        return;
      }

      const result: DraftResult = {};
      if (answer.description !== undefined && fields.includes("description")) {
        result.description = cleanDescription(answer.description);
      }
      if (answer.content !== undefined && fields.includes("content")) {
        result.content = sanitizeContentHtml(answer.content, {
          subject: request.subject,
          // A rewrite keeps the images that are already in the text
          imagesFrom:
            request.kind === "draft" ? request.existing?.content : undefined,
        });
      }
      if (answer.replacement !== undefined) {
        result.replacement =
          request.kind === "rewrite" && request.field === "content"
            ? sanitizeContentHtml(answer.replacement, {
                subject: request.subject,
              })
            : cleanDescription(answer.replacement);
      }

      await log("ok");
      await send({ type: "done", result });
    } catch (error) {
      if (timedOut) {
        await log("error", "timeout");
        await send({
          type: "error",
          code: "timeout",
          message: `Stopped after ${Math.round(
            aiTimeLimitMs() / 1000,
          )} seconds, the longest the server allows. Try a faster model, or write the description and the long text one at a time.`,
        });
        return;
      }
      if (abort.signal.aborted) {
        await log("aborted");
        return;
      }
      const code = error instanceof OpenRouterError ? error.code : "failed";
      const message =
        error instanceof OpenRouterError
          ? error.message
          : "Writing failed. Try again.";
      console.error("AI writer failed:", code, message);
      await log("error", code);
      await send({ type: "error", code, message });
    } finally {
      clearTimeout(deadline);
      await stream.close().catch(() => {});
    }
  };

  // Start after the stream is returned to the client
  setTimeout(run, 0);
  return stream.send();
});
