import { describe, expect, it } from "vitest";
import { matchSlash, toLinkHref } from "@/domains/console/utils/textEditor";

describe("matchSlash", () => {
  it("opens at the start of a block or after a space", () => {
    expect(matchSlash("/")).toBe("");
    expect(matchSlash("/hea")).toBe("hea");
    expect(matchSlash("Text /im")).toBe("im");
  });

  it("stays out of ordinary text", () => {
    expect(matchSlash("and/or")).toBeNull();
    expect(matchSlash("https://example")).toBeNull();
    expect(matchSlash("/ then")).toBeNull();
    expect(matchSlash("Text")).toBeNull();
  });
});

describe("toLinkHref", () => {
  it("keeps addresses and completes bare ones", () => {
    expect(toLinkHref(" https://x.dev/a?b=1 ")).toBe("https://x.dev/a?b=1");
    expect(toLinkHref("http://localhost:3000/a")).toBe(
      "http://localhost:3000/a",
    );
    expect(toLinkHref("example.com/a")).toBe("https://example.com/a");
    expect(toLinkHref("example.com:8080/a")).toBe("https://example.com:8080/a");
    expect(toLinkHref("me@example.com")).toBe("mailto:me@example.com");
    expect(toLinkHref("/projects")).toBe("/projects");
    expect(toLinkHref("#top")).toBe("#top");
  });

  it("refuses what isn't an address, and scripts", () => {
    for (const value of [
      "",
      "hello",
      "two words.com",
      "https://",
      "//evil.example",
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,x.com",
    ]) {
      expect(toLinkHref(value), value).toBeNull();
    }
  });
});
