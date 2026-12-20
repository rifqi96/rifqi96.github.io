import { describe, expect, it } from "vitest";
import {
  filterItems,
  getFilters,
  toBlogPostItem,
  toExperienceItem,
  toProjectItem,
} from "@/domains/console/utils/contentItems";
import type { BlogPost } from "@/types/BlogPost";
import type { ContentDraft } from "@/types/Content";
import type { Project } from "@/types/Project";
import type { WorkExperience } from "@/types/WorkExperience";

const post = (values: Partial<BlogPost> = {}) =>
  ({
    id: "1",
    title: "Live title",
    slug: "live-title",
    description: "About",
    content: "<p>Text</p>",
    tags: ["vue"],
    is_published: true,
    published_at: "2026-01-01T00:00:00Z",
    media_id: "m1",
    updated_at: "2026-01-02T00:00:00Z",
    ...values,
  }) as BlogPost;

const project = (values: Partial<Project> = {}) =>
  ({
    id: "2",
    title: "Dashboard",
    description: "About",
    technologies: ["Vue 3", "D3.js"],
    slug: "dashboard",
    is_published: true,
    is_coming_soon: false,
    is_featured: true,
    updated_at: "2026-01-02T00:00:00Z",
    ...values,
  }) as Project;

const draft = <Data>(data: Data): ContentDraft<Data> => ({
  entity_id: "1",
  data,
  revision: 1,
  updated_at: "2026-01-05T00:00:00Z",
});

describe("items of a list", () => {
  it("shows what is on the site and marks unpublished changes", () => {
    const item = toBlogPostItem(post(), draft({ title: "New title" }));
    expect(item).toMatchObject({
      title: "Live title",
      hasChanges: true,
      status: "live",
      editedAt: "2026-01-05T00:00:00Z",
      path: "/blog/live-title",
    });
  });

  it("shows the draft of something that isn't on the site", () => {
    const item = toBlogPostItem(
      post({ is_published: false, title: "Untitled" }),
      draft({ title: "New title", media_id: "m2" }),
    );
    expect(item).toMatchObject({
      title: "New title",
      mediaId: "m2",
      status: "draft",
      path: null,
      publishAt: null,
    });
  });

  it("checks the text as it would be published", () => {
    const image = '<p>Text</p><img src="a.png">';
    expect(toBlogPostItem(post({ content: image })).problems).toHaveLength(1);
    const fixed = draft({ content: "<p>Text</p>" });
    expect(toBlogPostItem(post({ content: image }), fixed).problems).toEqual(
      [],
    );
  });

  it("has no address for a post that isn't live yet", () => {
    const item = toBlogPostItem(
      post({ published_at: "2026-02-01T00:00:00Z" }),
      undefined,
      new Date("2026-01-15"),
    );
    expect(item).toMatchObject({ status: "scheduled", path: null });
  });

  it("only links a project that has its own page", () => {
    expect(toProjectItem(project()).path).toBeNull();
    expect(toProjectItem(project({ has_detail_page: true })).path).toBe(
      "/projects/dashboard",
    );
  });

  it("describes work experience with its period", () => {
    const item = toExperienceItem({
      id: "3",
      company: "Company A",
      position: "Lead",
      start_date: "2022-03-01",
      current: true,
      technologies: [],
      is_published: true,
      updated_at: "2026-01-02T00:00:00Z",
    } as unknown as WorkExperience);
    expect(item.detail).toBe("Lead, Mar 2022 – now");
  });
});

describe("filterItems", () => {
  const items = [
    toBlogPostItem(post(), draft({ title: "Renamed" })),
    toProjectItem(project()),
    toProjectItem(project({ id: "4", title: "Other", is_published: false })),
  ];
  const titles = (query: string, filter: Parameters<typeof filterItems>[2]) =>
    filterItems(items, query, filter).map((item) => item.title);

  it("finds every word in any order, also in technologies", () => {
    expect(titles("d3 dash", "all")).toEqual(["Dashboard"]);
    expect(titles("dash missing", "all")).toEqual([]);
  });

  it("finds a renamed item by both names", () => {
    expect(titles("renamed", "all")).toEqual(["Live title"]);
    expect(titles("live title", "all")).toEqual(["Live title"]);
  });

  it("filters by status", () => {
    expect(titles("", "draft")).toEqual(["Other"]);
    expect(titles("", "changes")).toEqual(["Live title"]);
  });

  it("offers the filters that show something, and the active one", () => {
    const values = getFilters(items, "scheduled").map(({ value }) => value);
    expect(values).toEqual(["all", "live", "changes", "scheduled", "draft"]);
  });
});
