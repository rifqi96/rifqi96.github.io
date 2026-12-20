import { describe, expect, it } from "vitest";
import { readPartialJsonString } from "@/server/utils/ai/partialJson";
import { draftMessages } from "@/server/utils/ai/prompts";
import {
  cleanDescription,
  sanitizeContentHtml,
} from "@/server/utils/ai/sanitize";
import type { DraftRequest } from "@/types/Ai";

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
    expect(sanitizeContentHtml(html, { subject: "project" })).toBe(html);
  });

  it("removes scripts, handlers, styles and unsafe links", () => {
    const out = sanitizeContentHtml(
      '<script>alert(1)</script><p onclick="x()" style="color:red">Hi <a href="javascript:alert(1)">x</a></p><img src=x onerror=alert(1)>',
      { subject: "project" },
    );
    expect(out).toBe(
      '<p>Hi <a rel="noopener noreferrer" target="_blank">x</a></p>',
    );
  });

  it("opens safe links in a new tab and maps unsupported headings", () => {
    expect(
      sanitizeContentHtml('<h1>T</h1><h4>S</h4><a href="https://a.dev">a</a>', {
        subject: "project",
      }),
    ).toBe(
      '<h2>T</h2><h3>S</h3><a href="https://a.dev" rel="noopener noreferrer" target="_blank">a</a>',
    );
  });

  it("keeps code blocks in posts only", () => {
    const html = "<pre><code>const a = 1;</code></pre>";
    expect(sanitizeContentHtml(html, { subject: "post" })).toBe(html);
    expect(sanitizeContentHtml(html, { subject: "project" })).toBe(
      "<code>const a = 1;</code>",
    );
  });

  it("keeps only images that were already in the text", () => {
    const own = '<img src="https://cdn.dev/a.png" alt="A" />';
    expect(
      sanitizeContentHtml(`${own}<img src="https://evil.dev/b.png" />`, {
        subject: "post",
        imagesFrom: `<p>Text</p>${own}`,
      }),
    ).toBe(own);
  });
});

describe("draftMessages", () => {
  const post: DraftRequest = {
    kind: "draft",
    subject: "post",
    target: "both",
    mode: "fill",
    facts: { title: "RLS in practice", tags: ["supabase"] },
    brief: { topic: "Row level security", takeaway: "Test as a visitor" },
  };

  it("asks for a post with the post's facts and answers", () => {
    const [system, user] = draftMessages(post);
    expect(system.content).toContain("pre");
    expect(user.content).toContain("Post facts:\nTitle: RLS in practice");
    expect(user.content).toContain("Row level security");
    expect(user.content).toContain("Test as a visitor");
    expect(user.content).not.toContain("Project facts");
  });

  it("asks to keep images when rewriting a post that has some", () => {
    const [, user] = draftMessages({
      ...post,
      mode: "rewrite",
      existing: { content: '<p>Hi</p><img src="https://cdn.dev/a.png">' },
    });
    expect(user.content).toContain("Keep its <img> tags");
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
