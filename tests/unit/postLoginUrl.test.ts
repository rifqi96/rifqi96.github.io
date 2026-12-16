import { describe, expect, it } from "vitest";
import { resolvePostLoginUrl } from "@/domains/auth/utils/postLoginUrl";

const domains = {
  mainDomain: "https://rifqi.dev",
  authDomain: "https://auth.rifqi.dev",
  consoleDomain: "https://console.rifqi.dev",
};

describe("resolvePostLoginUrl", () => {
  it("sends users without access to /not-authorized, whatever the target", () => {
    expect(
      resolvePostLoginUrl("https://console.rifqi.dev/", false, domains),
    ).toBe("https://auth.rifqi.dev/not-authorized");
  });

  it("returns to the console page the user came from", () => {
    expect(
      resolvePostLoginUrl(
        "https://console.rifqi.dev/blog?page=2",
        true,
        domains,
      ),
    ).toBe("https://console.rifqi.dev/blog?page=2");
  });

  it("goes home without a target", () => {
    expect(resolvePostLoginUrl(null, true, domains)).toBe("https://rifqi.dev/");
  });

  it("never leaves our hosts", () => {
    expect(resolvePostLoginUrl("https://evil.example/", true, domains)).toBe(
      "https://rifqi.dev/",
    );
    expect(resolvePostLoginUrl("//evil.example", true, domains)).toBe(
      "https://rifqi.dev/",
    );
  });
});
