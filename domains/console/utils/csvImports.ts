import { projectService } from "@/domains/console/services/project.service";
import { experienceService } from "@/domains/console/services/workExperience.service";
import type { Project } from "@/types/Project";
import type { WorkExperience } from "@/types/WorkExperience";

type CsvRow = Record<string, string | undefined>;

/** How a CSV file becomes content. Everything is imported as a draft. */
export interface CsvImport {
  title: string;
  required: string[];
  optional: string[];
  /** Throws when a row can't be imported */
  parse: (row: CsvRow) => object;
  /** Columns of the preview */
  preview: (row: CsvRow) => string[];
  headers: string[];
  save: (rows: object[]) => Promise<unknown>;
}

const toList = (value?: string) =>
  (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);

function need(row: CsvRow, columns: string[]) {
  const missing = columns.filter((column) => !row[column]?.trim());
  if (missing.length) throw new Error(`${missing.join(", ")} can't be empty`);
}

const projectImport: CsvImport = {
  title: "Import projects",
  required: ["title", "description", "technologies"],
  optional: ["link", "is_available"],
  parse(row): Partial<Project> {
    need(row, ["title", "description", "technologies"]);
    return {
      title: row.title,
      description: row.description,
      technologies: toList(row.technologies),
      link: row.link?.trim() || null,
      is_available: row.is_available === "true",
      is_featured: false,
      is_coming_soon: false,
      // Drafts: to check before they're on the site
      is_published: false,
    };
  },
  headers: ["Title", "Description", "Technologies"],
  preview: (row) => [
    row.title ?? "",
    row.description ?? "",
    toList(row.technologies).join(", "),
  ],
  save: (rows) => projectService.importFromCSV(rows as Partial<Project>[]),
};

const experienceImport: CsvImport = {
  title: "Import work experience",
  required: [
    "company",
    "location",
    "position",
    "start_date",
    "description",
    "technologies",
  ],
  optional: ["end_date", "current", "company_url"],
  parse(row): Partial<WorkExperience> {
    need(row, ["company", "position", "start_date"]);
    return {
      company: row.company,
      position: row.position,
      location: row.location ?? "",
      description: row.description ?? "",
      start_date: row.start_date,
      end_date: row.end_date || null,
      current: row.current === "true",
      technologies: toList(row.technologies),
      company_url: row.company_url ?? "",
      is_published: false,
    };
  },
  headers: ["Company", "Position", "Start", "End", "Technologies"],
  preview: (row) => [
    row.company ?? "",
    row.position ?? "",
    row.start_date ?? "",
    row.current === "true" ? "now" : row.end_date ?? "",
    toList(row.technologies).join(", "),
  ],
  save: (rows) =>
    experienceService.importFromCSV(rows as Partial<WorkExperience>[]),
};

export const CSV_IMPORTS = {
  project: projectImport,
  work_experience: experienceImport,
};
