/** Shared types of the AI writer (console ↔ server routes) */

/** What the writer should produce */
export type DraftTarget = "description" | "content" | "both";

/** What is being written about */
export type WriterSubject = "project" | "post";

/** What to do with text that's already there */
export type DraftMode = "fill" | "rewrite";

/** Interview answers; every one is optional */
export interface ProjectBrief {
  summary?: string;
  problem?: string;
  role?: string;
  decisions?: string;
  results?: string;
  /** Anything else: links, audience, what you'd do differently */
  notes?: string;
}

/** Interview answers for a blog post; every one is optional */
export interface PostBrief {
  topic?: string;
  audience?: string;
  points?: string;
  experience?: string;
  takeaway?: string;
  /** Anything else: links, tone, what to leave out */
  notes?: string;
}

/** Facts copied from the project form */
export interface ProjectFacts {
  title?: string;
  technologies?: string[];
  link?: string;
  repoUrl?: string;
  startDate?: string;
  endDate?: string;
  role?: string;
  outcome?: string;
}

/** Facts copied from the blog post form */
export interface PostFacts {
  title?: string;
  tags?: string[];
  description?: string;
}

/** The subject with its facts: what every request says about the form */
export type WriterContext =
  | { subject: "project"; facts: ProjectFacts }
  | { subject: "post"; facts: PostFacts };

export type WriterBrief = ProjectBrief | PostBrief;

export type DraftRequest = WriterContext & {
  kind: "draft";
  brief: WriterBrief;
  target: DraftTarget;
  mode: DraftMode;
  existing?: { description?: string; content?: string };
};

export type RewriteRequest = WriterContext & {
  kind: "rewrite";
  field: "description" | "content";
  /** The selected text */
  text: string;
  /** Text around the selection, for context only */
  before?: string;
  after?: string;
  /** "shorter", "more technical", ... */
  instruction?: string;
};

export type WriterRequest = DraftRequest | RewriteRequest;

/** Text selected in the form for "Rewrite selection" */
export interface RewriteSelection {
  field: "description" | "content";
  text: string;
  before?: string;
  after?: string;
}

export interface DraftResult {
  description?: string;
  /** HTML limited to the tags the subject supports (see prompts.ts) */
  content?: string;
  /** For a rewrite: the replacement of the selection */
  replacement?: string;
}

/** Server-sent events of the writer stream */
export type WriterEvent =
  | { type: "start"; provider: string; model: string }
  /** The text of a field so far (not a delta), for the live preview */
  | { type: "progress"; field: keyof DraftResult; text: string }
  | { type: "done"; result: DraftResult }
  | { type: "error"; code: string; message: string };

/** AI settings as the console sees them: secrets only as a status */
export interface AiSettings {
  openRouter: {
    model: string;
    key: { isSet: boolean; last4?: string; updatedAt?: string };
  };
  /** Requests allowed per hour, and used in the last hour */
  limit: { perHour: number; usedLastHour: number };
}

export interface AiModelOption {
  id: string;
  name: string;
  contextLength?: number;
  /** USD per million tokens */
  promptPrice?: number;
  completionPrice?: number;
}
