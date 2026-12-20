import { describe, expect, it } from "vitest";
import {
  asSwitch,
  asText,
  getChanges,
} from "@/domains/console/utils/contentChanges";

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
