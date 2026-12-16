import { describe, expect, it } from "vitest";
import { readPartialJsonString } from "@/server/utils/ai/partialJson";
import {
  cleanDescription,
  sanitizeContentHtml,
} from "@/server/utils/ai/sanitize";

describe("readPartialJsonString", () => {
  it("returns null until the field starts", () => {
    expect(readPartialJsonString('{"desc', "description")).toBeNull();
    expect(readPartialJsonString('{"description":', "description")).toBeNull();
  });

  it("reads an unfinished value", () => {
    expect(
      readPartialJsonString('{"description":"Built a dash', "description"),
    ).toBe("Built a dash");
  });

  it("reads a finished value and stops at the closing quote", () => {
    expect(
      readPartialJsonString(
        '{"description":"Done.","content":"<p>Hi',
        "description",
      ),
    ).toBe("Done.");
    expect(
      readPartialJsonString(
        '{"description":"Done.","content":"<p>Hi',
        "content",
      ),
    ).toBe("<p>Hi");
  });

  it("decodes escapes and holds back a cut-off escape", () => {
    expect(
      readPartialJsonString('{"content":"a\\"b\\nc \\u00e9', "content"),
    ).toBe('a"b\nc é');
    expect(readPartialJsonString('{"content":"line\\', "content")).toBe("line");
    expect(readPartialJsonString('{"content":"x\\u00', "content")).toBe("x");
  });
});

describe("sanitizeContentHtml", () => {
  it("keeps the editor's tags", () => {
    const html =
      "<p>Intro</p><h2>Built</h2><ul><li><strong>A</strong> <em>b</em> <code>c</code></li></ul><blockquote><p>q</p></blockquote>";
    expect(sanitizeContentHtml(html)).toBe(html);
  });

  it("removes scripts, handlers, styles and unsafe links", () => {
    const out = sanitizeContentHtml(
      '<script>alert(1)</script><p onclick="x()" style="color:red">Hi <a href="javascript:alert(1)">x</a></p><img src=x onerror=alert(1)>',
    );
    expect(out).toBe(
      '<p>Hi <a rel="noopener noreferrer" target="_blank">x</a></p>',
    );
  });

  it("opens safe links in a new tab and maps unsupported headings", () => {
    expect(
      sanitizeContentHtml('<h1>T</h1><h4>S</h4><a href="https://a.dev">a</a>'),
    ).toBe(
      '<h2>T</h2><h3>S</h3><a href="https://a.dev" rel="noopener noreferrer" target="_blank">a</a>',
    );
  });
});

describe("cleanDescription", () => {
  it("strips tags and joins lines without encoding entities", () => {
    expect(cleanDescription("<p>R&D tool</p>\n for  teams")).toBe(
      "R&D tool for teams",
    );
  });

  it("cuts a long description at a word", () => {
    const long = "word ".repeat(100).trim();
    const out = cleanDescription(long);
    expect(out.length).toBeLessThanOrEqual(281);
    expect(out.endsWith("word…")).toBe(true);
  });
});
