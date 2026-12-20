import type {
  DraftRequest,
  PostBrief,
  ProjectBrief,
  RewriteRequest,
  WriterContext,
  WriterSubject,
} from "@/types/Ai";
import type { ChatMessage, JsonSchemaFormat } from "./openrouter";

const BASE_TAGS = [
  "p",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "strong",
  "em",
  "a",
  "code",
  "blockquote",
];

/** Allowed in generated HTML (also what the console editor supports) */
export const CONTENT_TAGS: Record<WriterSubject, string[]> = {
  project: BASE_TAGS,
  post: [...BASE_TAGS, "pre"],
};

export const DESCRIPTION_MAX = 280;

/** Longest answer to a draft request; a post runs longer than a project */
export const DRAFT_MAX_TOKENS: Record<WriterSubject, number> = {
  project: 3000,
  post: 5000,
};

const STYLE_RULE = `Be concrete and plain. No buzzwords or hype ("cutting-edge", "seamless", "revolutionary", "leveraged", "robust"). Short sentences. Active voice.`;

const SYSTEM_PROMPTS: Record<WriterSubject, string> = {
  project: `You write project pages for a software engineer's portfolio site, in the engineer's own voice (first person: "I built…").

Rules:
- Use only facts from the brief, the project facts and any existing text. Never invent names, numbers, metrics, dates, clients, team sizes or results. If something important is missing, write a short placeholder like [TODO: number of users] instead.
- ${STYLE_RULE}
- Say what the project is, who it's for, the problem, what I did, the key technical decisions and the result.
- The short description is one or two sentences, at most ${DESCRIPTION_MAX} characters, plain text, no markdown. It appears on the project card.
- The detail content is HTML using only these tags: ${CONTENT_TAGS.project.join(
    ", ",
  )}. Start with a short intro paragraph (no heading), then sections with <h2> headings such as "The problem", "What I built", "Decisions", "Results". Use lists where they help. No <h1>, no inline styles, no images, no tables. Links only if their URL appears in the input. Keep it focused: about 250–450 words.
- Write in English.`,

  post: `You write blog posts for a software engineer's personal site, in the engineer's own voice (first person).

Rules:
- My experiences, opinions, names, numbers, benchmarks, dates and quotes come only from the brief, the post facts and any existing text. Never invent them. If something important is missing, write a short placeholder like [TODO: how long the build took] instead.
- You may explain well-established technical concepts the topic needs, as long as you are sure they are correct.
- ${STYLE_RULE}
- Open with the point of the post, not with background or "In today's world". Make one argument or teach one thing. End when it's said: no summary that repeats the post.
- The short description is one or two sentences, at most ${DESCRIPTION_MAX} characters, plain text, no markdown. It appears in the blog list and in search results.
- The post content is HTML using only these tags: ${CONTENT_TAGS.post.join(
    ", ",
  )}. Start with an intro paragraph (no heading, don't repeat the title), then sections with <h2> headings that say what the section is about. Put code blocks in <pre><code>, and only include code the brief or existing text gives or that is short and certain. No <h1>, no inline styles, no tables, no new images. Links only if their URL appears in the input. About 500–900 words, less if the brief is thin.
- Write in English.`,
};

/** What the prompts call the long text */
const CONTENT_NAMES: Record<WriterSubject, string> = {
  project: "detail content",
  post: "post content",
};

const line = (label: string, value?: string | string[]) => {
  const text = Array.isArray(value) ? value.join(", ") : value?.trim();
  return text ? `${label}: ${text}` : null;
};

const joinLines = (lines: Array<string | null>, empty: string) =>
  lines.filter(Boolean).join("\n") || empty;

function describeFacts(context: WriterContext): string {
  if (context.subject === "post") {
    const { facts } = context;
    return `Post facts:\n${joinLines(
      [
        line("Title", facts.title),
        line("Tags", facts.tags),
        line("Short description", facts.description),
      ],
      "(none)",
    )}`;
  }
  const { facts } = context;
  return `Project facts:\n${joinLines(
    [
      line("Title", facts.title),
      line("Technologies", facts.technologies),
      line("Project link", facts.link),
      line("Repository", facts.repoUrl),
      line("Started", facts.startDate),
      line("Ended", facts.endDate || (facts.startDate ? "ongoing" : undefined)),
      line("My role", facts.role),
      line("Outcome", facts.outcome),
    ],
    "(none)",
  )}`;
}

function describeBrief(request: DraftRequest): string {
  const empty = "(no answers given)";
  if (request.subject === "post") {
    const brief = request.brief as PostBrief;
    return joinLines(
      [
        line("What the post is about", brief.topic),
        line("Who it's for", brief.audience),
        line("Points to make", brief.points),
        line("My own experience or examples", brief.experience),
        line("What the reader should take away", brief.takeaway),
        line("Other notes", brief.notes),
      ],
      empty,
    );
  }
  const brief = request.brief as ProjectBrief;
  return joinLines(
    [
      line("What it is and who it's for", brief.summary),
      line("The problem / why it existed", brief.problem),
      line("My role and contribution", brief.role),
      line("Key technical decisions or challenges", brief.decisions),
      line("Results and impact", brief.results),
      line("Other notes", brief.notes),
    ],
    empty,
  );
}

/** JSON schema of the answer for the fields being written */
export function draftFormat(request: DraftRequest): JsonSchemaFormat {
  const properties: Record<string, unknown> = {};
  if (request.target !== "content") {
    properties.description = {
      type: "string",
      description: `Short description, plain text, at most ${DESCRIPTION_MAX} characters`,
    };
  }
  if (request.target !== "description") {
    properties.content = {
      type: "string",
      description: `The ${
        CONTENT_NAMES[request.subject]
      } as HTML using only the allowed tags`,
    };
  }
  return {
    name: `${request.subject}_draft`,
    schema: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  };
}

export function draftMessages(request: DraftRequest): ChatMessage[] {
  const contentName = CONTENT_NAMES[request.subject];
  const wanted =
    request.target === "both"
      ? `the short description and the ${contentName}`
      : request.target === "description"
        ? "the short description"
        : `the ${contentName}`;

  const existing = [
    request.existing?.description?.trim()
      ? `Current short description:\n${request.existing.description.trim()}`
      : null,
    request.existing?.content?.trim()
      ? `Current ${contentName} (HTML):\n${request.existing.content.trim()}`
      : null,
  ].filter(Boolean);

  const task =
    request.mode === "rewrite" && existing.length
      ? `Rewrite ${wanted}. Keep every fact from the current text unless the brief contradicts it.${
          /<img/i.test(request.existing?.content ?? "")
            ? " Keep its <img> tags unchanged, where they fit the text."
            : ""
        }`
      : `Write ${wanted}.`;

  return [
    { role: "system", content: SYSTEM_PROMPTS[request.subject] },
    {
      role: "user",
      content: [
        task,
        describeFacts(request),
        `Brief (my answers):\n${describeBrief(request)}`,
        ...existing,
      ].join("\n\n"),
    },
  ];
}

export const rewriteFormat: JsonSchemaFormat = {
  name: "rewrite",
  schema: {
    type: "object",
    properties: {
      replacement: {
        type: "string",
        description: "The rewritten selection only",
      },
    },
    required: ["replacement"],
    additionalProperties: false,
  },
};

export function rewriteMessages(request: RewriteRequest): ChatMessage[] {
  const format =
    request.field === "description"
      ? `Plain text, no markdown. The whole description must stay under ${DESCRIPTION_MAX} characters.`
      : `HTML using only these tags: ${CONTENT_TAGS[request.subject].join(
          ", ",
        )}. If the selection is part of a sentence, return inline text without a wrapping <p>.`;

  return [
    { role: "system", content: SYSTEM_PROMPTS[request.subject] },
    {
      role: "user",
      content: [
        `Rewrite only the selected text from the ${
          request.field === "description"
            ? "short description"
            : CONTENT_NAMES[request.subject]
        }. ${
          request.instruction?.trim()
            ? `Instruction: ${request.instruction.trim()}`
            : "Make it clearer and more concrete."
        }`,
        `Format: ${format}`,
        describeFacts(request),
        request.before?.trim()
          ? `Text before the selection (context, do not repeat):\n${request.before.trim()}`
          : null,
        `Selected text:\n${request.text}`,
        request.after?.trim()
          ? `Text after the selection (context, do not repeat):\n${request.after.trim()}`
          : null,
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
  ];
}
