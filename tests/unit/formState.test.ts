import { describe, expect, it } from "vitest";
import { mergeSaved, snapshot } from "@/domains/console/utils/formState";

describe("snapshot", () => {
  it("is equal for equal values, whatever the empty value", () => {
    expect(snapshot({ title: "A", link: "" })).toBe(
      snapshot({ title: "A", link: null }),
    );
  });

  it("differs when a value or a nested value changed", () => {
    expect(snapshot({ tags: ["a"] })).not.toBe(snapshot({ tags: ["a", "b"] }));
    expect(snapshot({ brief: { summary: "" } })).not.toBe(
      snapshot({ brief: { summary: "x" } }),
    );
  });
});

describe("mergeSaved", () => {
  it("takes the saved values of fields that weren't touched since", () => {
    const submitted = { title: " A ", date: "" };
    expect(
      mergeSaved(submitted, { ...submitted }, { title: "A", date: "today" }),
    ).toEqual({ title: "A", date: "today" });
  });

  it("keeps what was typed while saving", () => {
    expect(
      mergeSaved(
        { title: "A", content: "one two" },
        { title: "A", content: "one" },
        { title: "A", content: "one" },
      ),
    ).toEqual({ title: "A", content: "one two" });
  });

  it("takes everything when nothing was submitted", () => {
    expect(mergeSaved({ title: "old" }, null, { title: "new" })).toEqual({
      title: "new",
    });
  });
});
