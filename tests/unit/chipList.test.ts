import { describe, expect, it } from "vitest";
import { addToList } from "@/domains/console/utils/chipList";

describe("addToList", () => {
  it("adds one, or several separated by commas", () => {
    expect(addToList(["Vue"], " Nuxt ")).toEqual(["Vue", "Nuxt"]);
    expect(addToList([], "Vue, Nuxt,,")).toEqual(["Vue", "Nuxt"]);
  });

  it("skips ones that are already there, however they're written", () => {
    expect(addToList(["Vue"], "vue, Nuxt, nuxt")).toEqual(["Vue", "Nuxt"]);
  });

  it("adds nothing for an empty text", () => {
    expect(addToList(["Vue"], "  ")).toEqual(["Vue"]);
  });
});
