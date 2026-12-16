import { describe, expect, it } from "vitest";
import { readSessionToken } from "@/domains/auth/utils/sessionCookie";

const SUPABASE_URL = "https://abcdefgh.supabase.co";
const COOKIE = "sb-abcdefgh-auth-token";

const session = (overrides: Record<string, unknown> = {}) => ({
  access_token: "header.payload.signature",
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: "user-1" },
  ...overrides,
});

const base64Cookie = (value: unknown) =>
  `base64-${Buffer.from(JSON.stringify(value)).toString("base64url")}`;

describe("readSessionToken", () => {
  it("reads a base64 session cookie", async () => {
    const header = `other=1; ${COOKIE}=${base64Cookie(session())}`;
    await expect(readSessionToken(header, SUPABASE_URL)).resolves.toEqual({
      accessToken: "header.payload.signature",
      userId: "user-1",
    });
  });

  it("joins chunked cookies", async () => {
    const value = base64Cookie(session());
    const middle = Math.floor(value.length / 2);
    const header = `${COOKIE}.0=${value.slice(
      0,
      middle,
    )}; ${COOKIE}.1=${value.slice(middle)}`;
    await expect(readSessionToken(header, SUPABASE_URL)).resolves.toMatchObject(
      { userId: "user-1" },
    );
  });

  it("ignores sessions that are expired or about to expire", async () => {
    const soon = Math.floor(Date.now() / 1000) + 10;
    const header = `${COOKIE}=${base64Cookie(session({ expires_at: soon }))}`;
    await expect(readSessionToken(header, SUPABASE_URL)).resolves.toBeNull();
  });

  it.each([
    ["no cookie", "theme=dark"],
    [
      "another project's cookie",
      `sb-other-auth-token=${base64Cookie(session())}`,
    ],
    ["malformed JSON", `${COOKIE}=base64-bm90IGpzb24`],
    ["missing user", `${COOKIE}=${base64Cookie(session({ user: undefined }))}`],
  ])("returns null for %s", async (_label, header) => {
    await expect(readSessionToken(header, SUPABASE_URL)).resolves.toBeNull();
  });
});
