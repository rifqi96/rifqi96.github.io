/** One published project, as a column of the hero's technology matrix. */
export interface SiteStatsProject {
  title: string;
}

/** One technology, as a row of the hero's technology matrix. */
export interface SiteStatsTechnology {
  key: string;
  name: string;
  /** Number of published projects using this technology. */
  count: number;
  /** Indexes into `SiteStats.projects` of the projects that use it. */
  projects: number[];
}

/** Response of `GET /api/stats`. */
export interface SiteStats {
  generatedAt: string;
  projects: SiteStatsProject[];
  technologies: SiteStatsTechnology[];
}
