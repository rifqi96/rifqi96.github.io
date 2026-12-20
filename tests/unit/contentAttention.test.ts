import { describe, expect, it } from "vitest";
import { getAttentionPoints } from "@/domains/console/utils/contentAttention";
import type { ContentItem } from "@/types/Content";

const NOW = new Date("2026-06-30T12:00:00");
const daysAgo = (days: number) =>
  new Date(NOW.getTime() - days * 86_400_000).toISOString();

const item = (values: Partial<ContentItem>): ContentItem => ({
  type: "blog_post",
  id: "1",
  title: "Post",
  detail: "",
  status: "live",
  hasChanges: false,
  editedAt: daysAgo(1),
  mediaId: null,
  image: "",
  path: null,
  publishAt: null,
  isFeatured: false,
  problems: [],
  keywords: "",
  ...values,
});

const noCover = {
  label: "Cover image",
  missing: "No cover image",
  ok: false,
  field: "cover",
};
const noAlt = {
  label: "1 image has no description",
  ok: false,
  field: "content",
};

const points = (...items: ContentItem[]) => getAttentionPoints(items, NOW);

describe("getAttentionPoints", () => {
  it("is quiet about complete items and fresh work", () => {
    expect(
      points(
        item({}),
        item({ hasChanges: true }),
        item({ status: "draft", problems: [noCover, noAlt] }),
      ),
    ).toEqual([]);
  });

  it("asks for a cover before a post goes live, not after", () => {
    expect(points(item({ problems: [noCover] }))).toEqual([]);
    const [point] = points(
      item({
        status: "scheduled",
        publishAt: "2026-07-19T12:00:00",
        problems: [noCover],
      }),
    );
    expect(point).toMatchObject({
      reason: "Goes live Jul 19. No cover image",
      action: "Add a cover",
      field: "cover",
    });
  });

  it("points at what visitors run into", () => {
    const [point] = points(item({ problems: [noCover, noAlt] }));
    expect(point).toMatchObject({ reason: noAlt.label, field: "content" });
  });

  it("notices forgotten changes and drafts, after scheduled items", () => {
    const result = points(
      item({ id: "draft", status: "draft", editedAt: daysAgo(40) }),
      item({ id: "changes", hasChanges: true, editedAt: daysAgo(10) }),
      item({ id: "scheduled", status: "scheduled", problems: [noCover] }),
    );
    expect(result.map((point) => point.item.id)).toEqual([
      "scheduled",
      "changes",
      "draft",
    ]);
  });
});
