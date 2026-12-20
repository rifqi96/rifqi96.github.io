import { describe, expect, it } from "vitest";
import {
  toBlogPostForm,
  toBlogPostInput,
  type BlogPostFormValues,
} from "@/domains/console/utils/blogPostForm";
import type { BlogPost } from "@/types/BlogPost";

const now = new Date("2026-12-20T12:00:00.000Z");

const filled: BlogPostFormValues = {
  title: "  RLS in practice ",
  slug: " rls-in-practice ",
  description: " What I learned. ",
  content: "<p>Hi</p>",
  tags: ["supabase", " postgres ", "supabase", " "],
  media_id: null,
  image_url: " https://example.com/cover.png ",
  is_published: false,
  published_at: "",
  ai_brief: { topic: "RLS" },
};

describe("toBlogPostInput", () => {
  it("trims values and drops empty and repeated tags", () => {
    expect(toBlogPostInput(filled, now)).toEqual({
      title: "RLS in practice",
      slug: "rls-in-practice",
      description: "What I learned.",
      content: "<p>Hi</p>",
      tags: ["supabase", "postgres"],
      media_id: null,
      image_url: "https://example.com/cover.png",
      is_published: false,
      published_at: null,
      ai_brief: { topic: "RLS" },
    });
  });

  it("publishes now without a date, and keeps a chosen date", () => {
    expect(
      toBlogPostInput({ ...filled, is_published: true }, now).published_at,
    ).toBe(now.toISOString());
    expect(
      toBlogPostInput(
        { ...filled, is_published: true, published_at: "2027-01-02T09:00" },
        now,
      ).published_at,
    ).toBe(new Date(2027, 0, 2, 9, 0).toISOString());
  });

  it("sends null, never undefined, for emptied fields", () => {
    const input = toBlogPostInput(
      { ...filled, image_url: "", ai_brief: { topic: " " } },
      now,
    );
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
      is_published: false,
      published_at: "",
      ai_brief: {},
    });
  });

  it("round-trips a saved post", () => {
    const post = {
      ...toBlogPostInput(filled, now),
      is_published: true,
      published_at: "2026-03-05T10:20:00.000Z",
    } as BlogPost;
    expect(toBlogPostInput(toBlogPostForm(post), now)).toEqual({
      ...toBlogPostInput(filled, now),
      is_published: true,
      published_at: "2026-03-05T10:20:00.000Z",
    });
  });
});
