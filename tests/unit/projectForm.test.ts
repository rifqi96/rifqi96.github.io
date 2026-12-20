import { describe, expect, it } from "vitest";
import {
  toProjectForm,
  toProjectInput,
  type ProjectFormValues,
} from "@/domains/console/utils/projectForm";
import type { Project } from "@/types/Project";

const filled: ProjectFormValues = {
  title: "  Ervill  ",
  description: "A shop.",
  technologies: ["Vue"],
  link: "  https://ervill.net  ",
  repo_url: " https://github.com/example/ervill ",
  start_date: "2023-02-01",
  end_date: "2024-06-30",
  link_state: "visible",
  is_featured: false,
  media_id: null,
  image_url: "  https://example.com/cover.png ",
  slug: "ervill",
  has_detail_page: true,
  role: " Lead ",
  outcome: " Shipped ",
  content: "<p>Hi</p>",
  gallery: [{ media_id: "media-9", caption: " Home " }],
  ai_brief: { summary: "A shop" },
};

describe("toProjectInput", () => {
  it("trims filled values", () => {
    const input = toProjectInput(filled);
    expect(input).toMatchObject({
      title: "Ervill",
      link: "https://ervill.net",
      repo_url: "https://github.com/example/ervill",
      start_date: "2023-02-01",
      end_date: "2024-06-30",
      image_url: "https://example.com/cover.png",
      media_id: null,
      slug: "ervill",
      role: "Lead",
      outcome: "Shipped",
      content: "<p>Hi</p>",
      ai_brief: { summary: "A shop" },
    });
  });

  it("sends null, never undefined, for emptied fields so an update clears them", () => {
    const input = toProjectInput({
      ...filled,
      link: "   ",
      repo_url: "",
      start_date: "",
      end_date: "",
      image_url: null,
      role: "",
      outcome: " ",
      content: "",
      slug: "",
      ai_brief: { summary: "  " },
    });
    const cleared = [
      "link",
      "repo_url",
      "start_date",
      "end_date",
      "image_url",
      "media_id",
      "slug",
      "role",
      "outcome",
      "content",
      "ai_brief",
    ] as const;
    for (const key of cleared) {
      expect(input, key).toHaveProperty(key, null);
    }
    // Every key is present: JSON.stringify drops undefined ones
    const sent = JSON.parse(JSON.stringify(input));
    expect(Object.keys(sent)).toEqual(Object.keys(input));
  });

  it("keeps an uploaded cover and clears the pasted URL", () => {
    const input = toProjectInput({
      ...filled,
      media_id: "media-1",
      image_url: null,
    });
    expect(input.media_id).toBe("media-1");
    expect(input.image_url).toBeNull();
  });

  it("treats a field cleared to null (clearable input) as empty", () => {
    const input = toProjectInput({
      ...filled,
      link: null as unknown as string,
    });
    expect(input.link).toBeNull();
  });

  it("never sends the list order", () => {
    expect(toProjectInput(filled)).not.toHaveProperty("order");
  });
});

describe("toProjectForm", () => {
  it("starts a new project empty", () => {
    const form = toProjectForm(null);
    expect(form.link).toBe("");
    expect(form.media_id).toBeNull();
    expect(form.link_state).toBe("visible");
  });

  it("loads null columns as empty fields, and round-trips them as null", () => {
    const project = {
      id: "p1",
      title: "Ervill",
      description: "A shop.",
      link: null,
      repo_url: null,
      start_date: null,
      end_date: null,
      image_url: null,
      media_id: null,
      is_featured: false,
      is_available: true,
      is_coming_soon: false,
      is_published: true,
      created_at: "",
      updated_at: "",
    } satisfies Project;
    const form = toProjectForm(project);
    expect(form.link).toBe("");
    expect(form.start_date).toBe("");
    const input = toProjectInput(form);
    expect(input.link).toBeNull();
    expect(input.start_date).toBeNull();
    expect(input.image_url).toBeNull();
  });
});

describe("link_state", () => {
  const stateOf = (project: Partial<Project>) =>
    toProjectForm(project).link_state;

  it("reads the two columns as one choice, as the site shows them", () => {
    const link = "https://ervill.net";
    expect(stateOf({ link, is_available: true, is_coming_soon: false })).toBe(
      "visible",
    );
    expect(stateOf({ link, is_available: true, is_coming_soon: true })).toBe(
      "visible",
    );
    expect(stateOf({ is_available: true, is_coming_soon: true })).toBe(
      "coming_soon",
    );
    expect(stateOf({ link, is_available: false, is_coming_soon: false })).toBe(
      "hidden",
    );
  });

  it("never writes both", () => {
    for (const link_state of ["visible", "coming_soon", "hidden"] as const) {
      const input = toProjectInput({ ...filled, link_state });
      expect(input.is_available && input.is_coming_soon).toBe(false);
    }
  });
});

describe("gallery", () => {
  it("keeps only the file and caption, in order", () => {
    const form = toProjectForm({
      gallery: [
        { id: "a", media_id: "m1", caption: null, order: 0 },
        { id: "b", media_id: "m2", caption: "Two", order: 1 },
      ],
    });
    expect(toProjectInput({ ...filled, ...form }).gallery).toEqual([
      { media_id: "m1", caption: null },
      { media_id: "m2", caption: "Two" },
    ]);
  });
});
