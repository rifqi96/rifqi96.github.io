import { describe, expect, it } from "vitest";
import {
  toBlogPostForm,
  toBlogPostInput,
  type BlogPostFormValues,
} from "@/domains/console/utils/blogPostForm";
import type { BlogPost } from "@/types/BlogPost";

const filled: BlogPostFormValues = {
  title: "  RLS in practice ",
  slug: " rls-in-practice ",
  description: " What I learned. ",
  content: "<p>Hi</p>",
  tags: ["supabase", " postgres ", "supabase", " "],
  media_id: null,
  image_url: " https://example.com/cover.png ",
  published_at: "",
  ai_brief: { topic: "RLS" },
};

describe("toBlogPostInput", () => {
  it("trims values and drops empty and repeated tags", () => {
    expect(toBlogPostInput(filled)).toEqual({
      title: "RLS in practice",
      slug: "rls-in-practice",
      description: "What I learned.",
      content: "<p>Hi</p>",
      tags: ["supabase", "postgres"],
      media_id: null,
      image_url: "https://example.com/cover.png",
      published_at: null,
      ai_brief: { topic: "RLS" },
    });
  });

  it("keeps a chosen date, and leaves an empty one to publishing", () => {
    expect(toBlogPostInput(filled).published_at).toBeNull();
    expect(
      toBlogPostInput({ ...filled, published_at: "2027-01-02T09:00" })
        .published_at,
    ).toBe(new Date(2027, 0, 2, 9, 0).toISOString());
  });

  it("never decides whether a post is on the site", () => {
    expect(toBlogPostInput(filled)).not.toHaveProperty("is_published");
  });

  it("sends null, never undefined, for emptied fields", () => {
    const input = toBlogPostInput({
      ...filled,
      image_url: "",
      ai_brief: { topic: " " },
    });
    expect(input.image_url).toBeNull();
    expect(input.ai_brief).toBeNull();
    expect(Object.values(input)).not.toContain(undefined);
  });
});

describe("toBlogPostForm", () => {
  it("fills empty values for a new post", () => {
    expect(toBlogPostForm()).toMatchObject({
      title: "",
      tags: [],
      published_at: "",
      ai_brief: {},
    });
  });

  it("round-trips a saved post", () => {
    const post = {
      ...toBlogPostInput(filled),
      is_published: true,
      published_at: "2026-03-05T10:20:00.000Z",
    } as BlogPost;
    expect(toBlogPostInput(toBlogPostForm(post))).toEqual({
      ...toBlogPostInput(filled),
      published_at: "2026-03-05T10:20:00.000Z",
    });
  });
});
