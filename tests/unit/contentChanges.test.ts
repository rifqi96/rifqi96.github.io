import { describe, expect, it } from "vitest";
import {
  asSwitch,
  asText,
  getChanges,
} from "@/domains/console/utils/contentChanges";
import { withDrafts } from "@/domains/console/utils/contentList";

describe("getChanges", () => {
  const labels = {
    title: { label: "Title", format: asText },
    content: { label: "Text" },
    link: { label: "Link", format: asText },
    is_featured: { label: "Featured", format: asSwitch },
  };

  it("lists changed columns, with short values only", () => {
    expect(
      getChanges(
        { title: "A", content: "<p>1</p>", link: null, is_featured: false },
        { title: "B", content: "<p>2</p>", link: "", is_featured: true },
        labels,
      ),
    ).toEqual([
      { key: "title", label: "Title", from: "A", to: "B" },
      { key: "content", label: "Text" },
      { key: "is_featured", label: "Featured", from: "off", to: "on" },
    ]);
  });
});

describe("withDrafts", () => {
  const row = { id: "1", is_published: true, updated_at: "", title: "Live" };
  const draft = {
    entity_id: "1",
    data: { title: "Draft" },
    revision: 1,
    updated_at: "",
  };

  it("keeps what is on the site and marks the changes", () => {
    expect(withDrafts([row], new Map([["1", draft]]))).toEqual([
      { ...row, hasChanges: true },
    ]);
  });

  it("shows the draft of something that isn't on the site", () => {
    const [item] = withDrafts(
      [{ ...row, is_published: false }],
      new Map([["1", draft]]),
    );
    expect(item).toMatchObject({ title: "Draft", is_published: false });
  });
});
