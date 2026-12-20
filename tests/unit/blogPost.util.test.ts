import { describe, expect, it } from "vitest";
import {
  formatPostDate,
  fromDateTimeInput,
  getBlogPostStatus,
  toDateTimeInput,
} from "@/utils/blogPost.util";

describe("getBlogPostStatus", () => {
  const now = new Date("2026-12-20T12:00:00Z");

  it("is a draft until published, whatever its date", () => {
    expect(
      getBlogPostStatus(
        { is_published: false, published_at: "2026-01-01T00:00:00Z" },
        now,
      ),
    ).toBe("draft");
  });

  it("is scheduled before its date and live from it", () => {
    expect(
      getBlogPostStatus(
        { is_published: true, published_at: "2026-12-20T12:00:01Z" },
        now,
      ),
    ).toBe("scheduled");
    expect(
      getBlogPostStatus(
        { is_published: true, published_at: "2026-12-20T12:00:00Z" },
        now,
      ),
    ).toBe("live");
  });
});

describe("formatPostDate", () => {
  it("formats in UTC", () => {
    expect(formatPostDate("2026-03-05T23:30:00Z")).toBe("March 5, 2026");
    expect(formatPostDate(null)).toBe("");
  });
});

describe("datetime-local values", () => {
  it("round-trips to the minute in any time zone", () => {
    const iso = "2026-03-05T23:30:00.000Z";
    expect(fromDateTimeInput(toDateTimeInput(iso))).toBe(iso);
  });

  it("is local time, not UTC", () => {
    const local = new Date(2026, 2, 5, 9, 15);
    expect(toDateTimeInput(local.toISOString())).toBe("2026-03-05T09:15");
  });

  it("maps empty and invalid values to nothing", () => {
    expect(toDateTimeInput(null)).toBe("");
    expect(fromDateTimeInput("")).toBeNull();
    expect(fromDateTimeInput("not a date")).toBeNull();
  });
});
