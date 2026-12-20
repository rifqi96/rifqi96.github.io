import type { BlogPostInput } from "@/domains/console/services/blogPost.service";
import type { PostBrief } from "@/types/Ai";
import type { BlogPost } from "@/types/BlogPost";
import { fromDateTimeInput, toDateTimeInput } from "@/utils/blogPost.util";

/** What the blog post form edits: text fields are "" when empty */
export interface BlogPostFormValues {
  title: string;
  slug: string;
  description: string;
  content: string;
  tags: string[];
  media_id: string | null;
  image_url: string | null;
  is_published: boolean;
  /** Value of a `datetime-local` input, in local time */
  published_at: string;
  ai_brief: PostBrief;
}

/** Form values for a post, or for a new one */
export function toBlogPostForm(post?: BlogPost | null): BlogPostFormValues {
  return {
    title: post?.title ?? "",
    slug: post?.slug ?? "",
    description: post?.description ?? "",
    content: post?.content ?? "",
    tags: post?.tags ?? [],
    media_id: post?.media_id ?? null,
    image_url: post?.image_url ?? null,
    is_published: post?.is_published ?? false,
    published_at: toDateTimeInput(post?.published_at),
    ai_brief: post?.ai_brief ?? {},
  };
}

/**
 * The row to save. Every optional field is sent, as null when empty: an
 * update leaves out a missing (undefined) key, so the old value would stay.
 * Publishing without a date publishes now; a draft keeps its date.
 */
export function toBlogPostInput(
  value: BlogPostFormValues,
  now: Date = new Date(),
): BlogPostInput {
  const hasBrief = Object.values(value.ai_brief).some(
    (answer) => answer?.trim(),
  );
  const tags = (value.tags ?? []).map((tag) => tag.trim()).filter(Boolean);
  return {
    title: value.title.trim(),
    slug: value.slug.trim(),
    description: (value.description ?? "").trim(),
    content: value.content,
    tags: [...new Set(tags)],
    media_id: value.media_id || null,
    image_url: value.image_url?.trim() || null,
    is_published: value.is_published,
    published_at:
      fromDateTimeInput(value.published_at) ??
      (value.is_published ? now.toISOString() : null),
    ai_brief: hasBrief ? value.ai_brief : null,
  };
}
