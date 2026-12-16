import sanitizeHtml from "sanitize-html";
import { CONTENT_TAGS, DESCRIPTION_MAX } from "./prompts";

/** Keep only the tags and links the detail page supports */
export function sanitizeContentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: CONTENT_TAGS,
    allowedAttributes: { a: ["href", "rel", "target"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", {
        rel: "noopener noreferrer",
        target: "_blank",
      }),
      h1: "h2",
      h4: "h3",
      h5: "h3",
      h6: "h3",
      b: "strong",
      i: "em",
    },
  }).trim();
}

/**
 * Plain text on one line (shown escaped, so tags are only stripped, not
 * entity-encoded), cut at a word near the limit if the model ran over.
 */
export function cleanDescription(text: string): string {
  const plain = text
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= DESCRIPTION_MAX + 40) return plain;
  const cut = plain.slice(0, DESCRIPTION_MAX);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}
