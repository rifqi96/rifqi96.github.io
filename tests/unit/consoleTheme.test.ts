import { describe, expect, it } from "vitest";
import { consoleThemeName } from "@/domains/console/composables/useConsoleTheme";

describe("consoleThemeName", () => {
  it("follows the device until a theme is picked", () => {
    expect(consoleThemeName("system", true)).toBe("siteDark");
    expect(consoleThemeName("system", false)).toBe("siteLight");
  });

  it("keeps a picked theme whatever the device uses", () => {
    expect(consoleThemeName("dark", false)).toBe("siteDark");
    expect(consoleThemeName("light", true)).toBe("siteLight");
  });
});
