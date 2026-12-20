import type { EditorState } from "@tiptap/pm/state";

/** Stands for an image or line break in a block's text */
const LEAF = "\ufffc";

/** A "/" being typed at the start of a block or after a space */
export interface SlashQuery {
  from: number;
  to: number;
  query: string;
}

/** What follows the last "/" before the cursor, if it can start a command */
export function matchSlash(textBefore: string): string | null {
  return /(?:^|\s)\/(\w{0,20})$/.exec(textBefore)?.[1] ?? null;
}

export function findSlash(state: EditorState): SlashQuery | null {
  const { $from, empty, from } = state.selection;
  const { parent, parentOffset } = $from;
  if (!empty || !parent.isTextblock || parent.type.spec.code) return null;
  const query = matchSlash(parent.textBetween(0, parentOffset, LEAF, LEAF));
  if (query === null) return null;
  return { from: from - query.length - 1, to: from, query };
}

/**
 * The address to link to, or null when it can't be one. "example.com" gets
 * https://; only web, mail and phone links are kept, besides paths and
 * anchors of this site.
 */
export function toLinkHref(input: string): string | null {
  const value = input.trim();
  if (!value || /\s/.test(value)) return null;
  if (/^(https?:\/\/\S+\.?\S+|mailto:\S+@\S+|tel:[+\d]\S*)$/i.test(value)) {
    return value;
  }
  if (/^(\/(?!\/)|#.)/.test(value)) return value;
  if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[^/]+:\d+(\/|$)/.test(value)) {
    return null;
  }
  if (/^\S+@\S+\.\S+$/.test(value)) return `mailto:${value}`;
  return /^[^/]+\.[a-z]{2,}/i.test(value) ? `https://${value}` : null;
}
