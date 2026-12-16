import { describe, expect, it } from "vitest";
import {
  buildDomainUrl,
  resolveCookieDomain,
  resolveSafeRedirect,
  toHostname,
  toOrigin,
} from "@/utils/domain.util";

describe("toOrigin", () => {
  it("adds https to bare domains", () => {
    expect(toOrigin("rifqi.dev")).toBe("https://rifqi.dev");
    expect(toOrigin("auth.rifqi.dev/")).toBe("https://auth.rifqi.dev");
  });

  it("uses http for local hosts", () => {
    expect(toOrigin("localhost:3000")).toBe("http://localhost:3000");
    expect(toOrigin("auth.rifqi.localhost:3000")).toBe(
      "http://auth.rifqi.localhost:3000",
    );
    expect(toOrigin("127.0.0.1:3000")).toBe("http://127.0.0.1:3000");
  });

  it("keeps an explicit protocol", () => {
    expect(toOrigin("http://rifqi.dev")).toBe("http://rifqi.dev");
  });
});

describe("toHostname / buildDomainUrl", () => {
  it("strips protocol and port", () => {
    expect(toHostname("https://console.rifqi.dev")).toBe("console.rifqi.dev");
    expect(toHostname("auth.localhost:3000")).toBe("auth.localhost");
  });

  it("joins paths with exactly one slash", () => {
    expect(buildDomainUrl("rifqi.dev", "projects")).toBe(
      "https://rifqi.dev/projects",
    );
    expect(buildDomainUrl("https://auth.rifqi.dev", "/login")).toBe(
      "https://auth.rifqi.dev/login",
    );
  });
});

describe("resolveSafeRedirect", () => {
  const allowed = ["rifqi.dev", "console.rifqi.dev"];
  const home = "https://rifqi.dev/";

  it("allows our own hosts", () => {
    expect(
      resolveSafeRedirect("https://console.rifqi.dev/projects", allowed, home),
    ).toBe("https://console.rifqi.dev/projects");
  });

  it("resolves relative paths against the fallback origin", () => {
    expect(resolveSafeRedirect("/blog?x=1", allowed, home)).toBe(
      "https://rifqi.dev/blog?x=1",
    );
  });

  it.each([
    ["other host", "https://evil.example/"],
    ["look-alike suffix", "https://rifqi.dev.evil.example/"],
    ["look-alike prefix", "https://evilrifqi.dev/"],
    ["protocol-relative", "//evil.example/path"],
    ["javascript: URL", "javascript:alert(1)"],
    ["data: URL", "data:text/html,hi"],
    ["host not in the list", "https://auth.rifqi.dev/login"],
  ])("rejects %s", (_label, target) => {
    expect(resolveSafeRedirect(target, allowed, home)).toBe(home);
  });

  it("falls back when there is no target", () => {
    expect(resolveSafeRedirect(undefined, allowed, home)).toBe(home);
    expect(resolveSafeRedirect("", allowed, home)).toBe(home);
  });
});

describe("resolveCookieDomain", () => {
  it("returns the domain for hosts under it", () => {
    expect(resolveCookieDomain(".rifqi.dev", "auth.rifqi.dev")).toBe(
      ".rifqi.dev",
    );
    expect(resolveCookieDomain(".rifqi.dev", "rifqi.dev")).toBe(".rifqi.dev");
  });

  it("drops it for other hosts (e.g. Vercel previews)", () => {
    expect(
      resolveCookieDomain(".rifqi.dev", "rifqi-git-x.vercel.app"),
    ).toBeUndefined();
    expect(resolveCookieDomain(".rifqi.dev", "notrifqi.dev")).toBeUndefined();
    expect(resolveCookieDomain(undefined, "rifqi.dev")).toBeUndefined();
  });
});
