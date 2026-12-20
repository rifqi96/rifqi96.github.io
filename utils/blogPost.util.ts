import type { BlogPost } from "@/types/BlogPost";

export type BlogPostStatus = "draft" | "scheduled" | "live";

/** A published post dated in the future is scheduled, not live yet */
export function getBlogPostStatus(
  post: Pick<BlogPost, "is_published" | "published_at">,
  now: Date = new Date(),
): BlogPostStatus {
  if (!post.is_published) return "draft";
  const isFuture =
    !!post.published_at &&
    new Date(post.published_at).getTime() > now.getTime();
  return isFuture ? "scheduled" : "live";
}

/**
 * "March 5, 2026". In UTC, so the server and the visitor's browser render
 * the same text.
 */
export function formatPostDate(value?: string | null): string {
  if (!value) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

/** ISO timestamp → value of a `datetime-local` input, in local time */
export function toDateTimeInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/** Value of a `datetime-local` input (local time) → ISO timestamp */
export function fromDateTimeInput(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
