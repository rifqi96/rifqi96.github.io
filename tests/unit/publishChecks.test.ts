import { describe, expect, it } from "vitest";
import {
  checkBlogPost,
  checkExperience,
  checkProject,
  countBrokenLinks,
  countUndescribedImages,
} from "@/domains/console/utils/publishChecks";
import type { PublishCheck } from "@/types/Content";

const missing = (checks: PublishCheck[]) =>
  checks.filter((check) => check.required && !check.ok).map((c) => c.field);

const post = {
  title: "RLS",
  slug: "rls",
  description: "About RLS",
  content: "<p>Hi</p>",
};

describe("checkBlogPost", () => {
  it("lets a complete post through, with the cover as advice", () => {
    const checks = checkBlogPost(post);
    expect(missing(checks)).toEqual([]);
    expect(checks.filter((check) => !check.ok)).toEqual([
      expect.objectContaining({ field: "cover" }),
    ]);
  });

  it("names every field that is needed", () => {
    expect(
      missing(
        checkBlogPost({
          title: " ",
          slug: "A b",
          description: "",
          content: "",
        }),
      ),
    ).toEqual(["title", "description", "content", "slug"]);
  });

  it("points out gaps the AI left", () => {
    const checks = checkBlogPost({ ...post, content: "<p>[TODO: number]</p>" });
    expect(checks.at(-1)).toMatchObject({ ok: false });
    expect(checks.at(-1)?.label).toContain("[TODO]");
  });
});

describe("text checks", () => {
  it("counts images without a description", () => {
    expect(
      countUndescribedImages(
        '<img src="a" alt="A chart"><img src="b"><img src="c" alt=" ">',
      ),
    ).toBe(2);
  });

  it("counts links that lead nowhere", () => {
    expect(
      countBrokenLinks(
        '<a href="https://">a</a><a href="#">b</a><a href="/blog">c</a><a href="https://x.dev">d</a>',
      ),
    ).toBe(2);
  });
});

describe("checkProject", () => {
  it("needs an address only with its own page", () => {
    const project = { title: "Shop", description: "A shop", slug: null };
    expect(missing(checkProject(project))).toEqual([]);
    expect(
      missing(checkProject({ ...project, has_detail_page: true })),
    ).toEqual(["slug"]);
  });
});

describe("checkExperience", () => {
  const job = {
    company: "Acme",
    position: "Engineer",
    location: "Remote",
    description: "Built things",
    start_date: "2023-01-01",
    end_date: null,
    current: false,
  };

  it("needs an end after the start, unless it's the current job", () => {
    expect(missing(checkExperience(job))).toEqual(["end_date"]);
    expect(missing(checkExperience({ ...job, current: true }))).toEqual([]);
    expect(
      missing(checkExperience({ ...job, end_date: "2022-01-01" })),
    ).toEqual(["end_date"]);
    expect(
      missing(checkExperience({ ...job, end_date: "2024-01-01" })),
    ).toEqual([]);
  });
});
