import { describe, expect, it } from "vitest";
import { searchCommands, type Command } from "@/domains/console/utils/commands";
import {
  filterMedia,
  formatSize,
  groupUsage,
  toStorageName,
} from "@/domains/console/utils/mediaFiles";
import type { MediaUsage } from "@/types/Content";
import type { Media } from "@/types/Media";
import { formatEdited } from "@/utils/date.util";

const command = (
  title: string,
  group: Command["group"],
  keywords = "",
): Command => ({ id: title, title, icon: "", group, keywords });

describe("searchCommands", () => {
  const commands = [
    command("New post", "Create", "write"),
    ...["A", "B", "C", "D", "E", "F"].map((name) =>
      command(`Item ${name}`, "Content"),
    ),
    command("The media post", "Content", "vue"),
    command("Media", "Go to", "images"),
    command("Use the dark theme", "Actions", "theme mode"),
  ];
  const titles = (query: string) =>
    searchCommands(commands, query).map(({ title }) => title);

  it("starts with creating, five recent items and the pages", () => {
    expect(titles("")).toEqual([
      "New post",
      ...["A", "B", "C", "D", "E"].map((name) => `Item ${name}`),
      "Media",
    ]);
  });

  it("puts the best match first", () => {
    expect(titles("media")).toEqual(["Media", "The media post"]);
  });

  it("also looks at keywords, and can find nothing", () => {
    expect(titles("images")).toEqual(["Media"]);
    expect(titles("nothing like it")).toEqual([]);
  });

  it("shows actions only in a search", () => {
    expect(titles("")).not.toContain("Use the dark theme");
    expect(titles("theme")).toEqual(["Use the dark theme"]);
  });
});

describe("media files", () => {
  it("makes names the storage accepts", () => {
    expect(toStorageName("Screenshot 2026-12-20 at 10.42.11\u202fAM.PNG")).toBe(
      "Screenshot-2026-12-20-at-10-42-11-AM.png",
    );
    expect(toStorageName("Café #1.jpeg")).toBe("Cafe-1.jpeg");
    expect(toStorageName("写真.png")).toBe("file.png");
    expect(toStorageName("noextension")).toBe("noextension");
  });

  it("formats sizes", () => {
    expect(formatSize(200)).toBe("1 KB");
    expect(formatSize(1024 * 1024 * 2.5)).toBe("2.5 MB");
  });

  const usage = (
    media: string,
    entity: string,
    place: MediaUsage["place"],
  ): MediaUsage => ({
    media_id: media,
    entity_type: "project",
    entity_id: entity,
    place,
  });

  it("lists every item once, at its most important place", () => {
    const grouped = groupUsage([
      usage("m1", "a", "history"),
      usage("m1", "a", "item"),
      usage("m1", "b", "draft"),
    ]);
    expect(grouped.get("m1")?.map((entry) => entry.place)).toEqual([
      "item",
      "draft",
    ]);
  });

  it("filters by name and use", () => {
    const files = [
      { id: "m1", file_name: "Cover.png" },
      { id: "m2", file_name: "cover old.png" },
    ] as Media[];
    const used = groupUsage([usage("m1", "a", "item")]);
    const names = (query: string, filter: "all" | "used" | "unused") =>
      filterMedia(files, used, query, filter).map((file) => file.id);
    expect(names("cover", "all")).toEqual(["m1", "m2"]);
    expect(names("", "unused")).toEqual(["m2"]);
    expect(names("", "used")).toEqual(["m1"]);
  });
});

describe("formatEdited", () => {
  const now = new Date(2026, 5, 15, 9, 0);

  it("is precise for today and short for older dates", () => {
    expect(formatEdited(new Date(2026, 5, 15, 8, 5), now)).toBe(
      "Today, 8:05 AM",
    );
    expect(formatEdited(new Date(2026, 5, 14, 23, 59), now)).toBe("Yesterday");
    expect(formatEdited(new Date(2026, 2, 3), now)).toBe("Mar 3");
    expect(formatEdited(new Date(2025, 2, 3), now)).toBe("Mar 3, 2025");
  });
});
