import { describe, expect, it } from "vitest";
import { isSecretOption } from "@/utils/option.util";
import { getProjectStatus } from "@/utils/project.util";

describe("getProjectStatus", () => {
  it("is a draft until it's published, whatever else is set", () => {
    expect(
      getProjectStatus({ is_published: false, is_coming_soon: true }),
    ).toBe("draft");
  });

  it("tells coming soon from live", () => {
    expect(getProjectStatus({ is_published: true, is_coming_soon: true })).toBe(
      "coming_soon",
    );
    expect(
      getProjectStatus({ is_published: true, is_coming_soon: false }),
    ).toBe("live");
  });
});

describe("isSecretOption", () => {
  it.each([
    "MC_ALEEERT_DEFAULT_API_SECRET",
    "OPENROUTER_API_KEY",
    "smtp_password",
    "BOT_TOKEN",
  ])("hides %s", (key) => expect(isSecretOption(key)).toBe(true));

  it.each(["AI_MODEL", "SITE_TITLE", "MAX_TOKENS", "KEYWORDS"])(
    "shows %s",
    (key) => expect(isSecretOption(key)).toBe(false),
  );
});
