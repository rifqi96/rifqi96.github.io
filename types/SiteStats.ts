/** One published project: a column of the hero matrix, a square in the stats. */
export interface SiteStatsProject {
  id: string;
  title: string;
  /** Technology keys (see `technologyKey`) used by the project. */
  technologies: string[];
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

/** How often one technology is used across published projects. */
export interface SiteStatsUsage {
  key: string;
  name: string;
  count: number;
}

/** One role, for the career mini-timeline in the stats strip. */
export interface SiteStatsRole {
  position: string;
  company: string;
  /** ISO date */
  start: string;
  /** ISO date, or null for the current role */
  end: string | null;
}

/** Response of `GET /api/stats`. */
export interface SiteStats {
  generatedAt: string;
  projects: SiteStatsProject[];
  /** Most used technologies, for the hero matrix rows. */
  technologies: SiteStatsTechnology[];
  /** Most used technologies with their counts, for the stats strip. */
  usage: SiteStatsUsage[];
  /** Distinct technologies across published projects. */
  technologyCount: number;
  /** Roles, oldest first. Empty if work experience can't be read. */
  roles: SiteStatsRole[];
}
