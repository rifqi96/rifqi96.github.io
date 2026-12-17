import type {
  DraftRequest,
  ProjectBrief,
  ProjectFacts,
  RewriteRequest,
} from "@/types/Ai";
import type { ChatMessage, JsonSchemaFormat } from "./openrouter";

/** Allowed in generated detail-page HTML (also what the editor supports) */
export const CONTENT_TAGS = [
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

export const DESCRIPTION_MAX = 280;

const SYSTEM_PROMPT = `You write project pages for a software engineer's portfolio site, in the engineer's own voice (first person: "I built…").

Rules:
- Use only facts from the brief, the project facts and any existing text. Never invent names, numbers, metrics, dates, clients, team sizes or results. If something important is missing, write a short placeholder like [TODO: number of users] instead.
- Be concrete and plain. No buzzwords or hype ("cutting-edge", "seamless", "revolutionary", "leveraged", "robust"). Short sentences. Active voice.
- Say what the project is, who it's for, the problem, what I did, the key technical decisions and the result.
- The short description is one or two sentences, at most ${DESCRIPTION_MAX} characters, plain text, no markdown. It appears on the project card.
- The detail content is HTML using only these tags: ${CONTENT_TAGS.join(
  ", ",
)}. Start with a short intro paragraph (no heading), then sections with <h2> headings such as "The problem", "What I built", "Decisions", "Results". Use lists where they help. No <h1>, no inline styles, no images, no tables. Links only if their URL appears in the input. Keep it focused: about 250–450 words.
- Write in English.`;

const line = (label: string, value?: string | string[]) => {
  const text = Array.isArray(value) ? value.join(", ") : value?.trim();
  return text ? `${label}: ${text}` : null;
};

function describeFacts(facts: ProjectFacts): string {
  return (
    [
      line("Title", facts.title),
      line("Technologies", facts.technologies),
      line("Project link", facts.link),
      line("Repository", facts.repoUrl),
      line("Started", facts.startDate),
      line("Ended", facts.endDate || (facts.startDate ? "ongoing" : undefined)),
      line("My role", facts.role),
      line("Outcome", facts.outcome),
    ]
      .filter(Boolean)
      .join("\n") || "(none)"
  );
}

function describeBrief(brief: ProjectBrief): string {
  return (
    [
      line("What it is and who it's for", brief.summary),
      line("The problem / why it existed", brief.problem),
      line("My role and contribution", brief.role),
      line("Key technical decisions or challenges", brief.decisions),
      line("Results and impact", brief.results),
      line("Other notes", brief.notes),
    ]
      .filter(Boolean)
      .join("\n") || "(no answers given)"
  );
}

/** JSON schema of the answer for the fields being written */
export function draftFormat(request: DraftRequest): JsonSchemaFormat {
  const properties: Record<string, unknown> = {};
  if (request.target !== "content") {
    properties.description = {
      type: "string",
      description: `Card description, plain text, at most ${DESCRIPTION_MAX} characters`,
    };
  }
  if (request.target !== "description") {
    properties.content = {
      type: "string",
      description: "Detail page HTML using only the allowed tags",
    };
  }
  return {
    name: "project_draft",
    schema: {
      type: "object",
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    },
  };
}

export function draftMessages(request: DraftRequest): ChatMessage[] {
  const wanted =
    request.target === "both"
      ? "the short description and the detail content"
      : request.target === "description"
        ? "the short description"
        : "the detail content";

  const existing = [
    request.existing?.description?.trim()
      ? `Current short description:\n${request.existing.description.trim()}`
      : null,
    request.existing?.content?.trim()
      ? `Current detail content (HTML):\n${request.existing.content.trim()}`
      : null,
  ].filter(Boolean);

  const task =
    request.mode === "rewrite" && existing.length
      ? `Rewrite ${wanted}. Keep every fact from the current text unless the brief contradicts it.`
      : `Write ${wanted}.`;

  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        task,
        `Project facts:\n${describeFacts(request.facts)}`,
        `Brief (my answers):\n${describeBrief(request.brief)}`,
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
      : `HTML using only these tags: ${CONTENT_TAGS.join(
          ", ",
        )}. If the selection is part of a sentence, return inline text without a wrapping <p>.`;

  return [
    { role: "system", content: SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        `Rewrite only the selected text from the ${
          request.field === "description"
            ? "short description"
            : "detail content"
        }. ${
          request.instruction?.trim()
            ? `Instruction: ${request.instruction.trim()}`
            : "Make it clearer and more concrete."
        }`,
        `Format: ${format}`,
        `Project facts:\n${describeFacts(request.facts)}`,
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
