import sanitizeHtml from "sanitize-html";
import type { WriterSubject } from "@/types/Ai";
import { CONTENT_TAGS, DESCRIPTION_MAX } from "./prompts";

/** The `src` of every image in some HTML */
function imageSources(html: string): Set<string> {
  const sources = new Set<string>();
  sanitizeHtml(html, {
    allowedTags: ["img"],
    allowedAttributes: { img: ["src"] },
    exclusiveFilter: ({ tag, attribs }) => {
      if (tag === "img" && attribs.src) sources.add(attribs.src);
      return false;
    },
  });
  return sources;
}

/**
 * Keep only the tags and links the page supports. Images are removed, except
 * those that are also in `imagesFrom` (the text being rewritten).
 */
export function sanitizeContentHtml(
  html: string,
  options: { subject: WriterSubject; imagesFrom?: string },
): string {
  const images = imageSources(options.imagesFrom ?? "");
  return sanitizeHtml(html, {
    allowedTags: [
      ...CONTENT_TAGS[options.subject],
      ...(images.size ? ["img"] : []),
    ],
    allowedAttributes: {
      a: ["href", "rel", "target"],
      img: ["src", "alt"],
    },
    exclusiveFilter: ({ tag, attribs }) =>
      tag === "img" && !images.has(attribs.src),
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
