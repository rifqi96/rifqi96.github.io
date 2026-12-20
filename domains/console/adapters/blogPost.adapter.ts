import {
  PublishError,
  type ContentAdapter,
} from "@/domains/console/adapters/contentAdapter";
import {
  blogPostService,
  type BlogPostInput,
} from "@/domains/console/services/blogPost.service";
import {
  toBlogPostForm,
  toBlogPostInput,
  type BlogPostFormValues,
} from "@/domains/console/utils/blogPostForm";
import { asText } from "@/domains/console/utils/contentChanges";
import { checkBlogPost } from "@/domains/console/utils/publishChecks";
import type { BlogPost } from "@/types/BlogPost";
import { getBlogPostStatus } from "@/utils/blogPost.util";
import { formatDateTime } from "@/utils/date.util";

export const blogPostAdapter: ContentAdapter<
  BlogPost,
  BlogPostInput,
  BlogPostFormValues
> = {
  type: "blog_post",
  async load(id) {
    const row = await blogPostService.getPost(id);
    return { row, media: row.media ? [row.media] : [] };
  },
  create: () => blogPostService.createPost(),
  toForm: toBlogPostForm,
  toData: toBlogPostInput,
  getStatus: (row) => getBlogPostStatus(row),
  check: checkBlogPost,
  changeLabels: {
    title: { label: "Title", format: asText },
    description: { label: "Description" },
    content: { label: "Text" },
    media_id: { label: "Cover image" },
    image_url: { label: "Cover image address" },
    slug: { label: "Page address", format: asText },
    tags: { label: "Tags", format: asText },
    published_at: {
      label: "Publish date",
      format: (value) => (value ? formatDateTime(String(value)) : "now"),
    },
    ai_brief: { label: "Notes for the AI writer (private)" },
  },
  keepOnRestore: ["ai_brief", "published_at"],
  async prepare(data, id) {
    if (!(await blogPostService.isSlugAvailable(data.slug, id))) {
      throw new PublishError("Another post already uses this page address.");
    }
    return data;
  },
};
