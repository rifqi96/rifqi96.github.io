import type {
  SiteStats,
  SiteStatsNetwork,
  SiteStatsNetworkNode,
  SiteStatsRole,
  SiteStatsTechnology,
} from "../../types/SiteStats";
import { technologyKey, technologyLabel } from "../../utils/technology.util";

interface ProjectRow {
  id: string;
  title: string;
  technologies: string[] | null;
}

interface RoleRow {
  position: string;
  company: string;
  start_date: string;
  end_date: string | null;
  technologies: string[] | null;
}

/** Technologies shown in the hero matrix. */
const MAX_TECHNOLOGIES = 8;
/** Technologies shown as bars in the stats strip. */
const MAX_USAGE = 12;
/** Technologies (circles) in the network chart. */
const MAX_NETWORK_NODES = 26;
/** Strongest links kept per technology, so the network stays readable. */
const MAX_LINKS_PER_NODE = 4;

/** Distinct technology keys of one project or role, with a display name. */
const technologySet = (
  names: string[] | null,
  labels: Map<string, string>,
): string[] => {
  const keys = new Set<string>();
  for (const raw of names ?? []) {
    const key = technologyKey(raw);
    if (!key) continue;
    keys.add(key);
    if (!labels.has(key)) labels.set(key, technologyLabel(key, raw));
  }
  return [...keys];
};

/**
 * Technologies as a network: one node per technology (sized by how many
 * projects and roles use it), linked when two are used together. Only the
 * most used technologies and each one's strongest links are kept.
 */
const buildNetwork = (
  projectSets: string[][],
  roleSets: string[][],
  labels: Map<string, string>,
): SiteStatsNetwork => {
  const nodes = new Map<string, SiteStatsNetworkNode>();
  const count = (sets: string[][], field: "projects" | "roles") => {
    for (const set of sets) {
      for (const key of set) {
        const node = nodes.get(key) ?? {
          key,
          name: labels.get(key) ?? key,
          projects: 0,
          roles: 0,
        };
        node[field] += 1;
        nodes.set(key, node);
      }
    }
  };
  count(projectSets, "projects");
  count(roleSets, "roles");

  const kept = [...nodes.values()]
    .sort(
      (a, b) =>
        b.projects + b.roles - (a.projects + a.roles) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, MAX_NETWORK_NODES);
  const keptKeys = new Set(kept.map((node) => node.key));

  const weights = new Map<string, number>();
  for (const set of [...projectSets, ...roleSets]) {
    const keys = set.filter((key) => keptKeys.has(key)).sort();
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const pair = `${keys[i]}\u0000${keys[j]}`;
        weights.set(pair, (weights.get(pair) ?? 0) + 1);
      }
    }
  }

  const all = [...weights.entries()]
    .map(([pair, weight]) => {
      const [source, target] = pair.split("\u0000");
      return { source, target, weight };
    })
    .sort(
      (a, b) =>
        b.weight - a.weight ||
        a.source.localeCompare(b.source) ||
        a.target.localeCompare(b.target),
    );

  // Keep a link if it is among the strongest of either end
  const perNode = new Map<string, number>();
  const links = all.filter((link) => {
    const a = perNode.get(link.source) ?? 0;
    const b = perNode.get(link.target) ?? 0;
    if (a >= MAX_LINKS_PER_NODE && b >= MAX_LINKS_PER_NODE) return false;
    perNode.set(link.source, a + 1);
    perNode.set(link.target, b + 1);
    return true;
  });

  return { nodes: kept, links };
};

/**
 * Aggregates the public portfolio data drawn on the home page: the
 * technology × project matrix in the hero and the stats strip. Public data
 * only (anon key, `is_published`), cached for an hour so the page never waits
 * on Supabase.
 */
export default defineCachedEventHandler(
  async (): Promise<SiteStats> => {
    const supabase = usePublicSupabase();

    const [projectsResult, rolesResult] = await Promise.all([
      supabase
        .from("projects")
        .select("id, title, technologies")
        .eq("is_published", true)
        .order("order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("work_experiences")
        .select("position, company, start_date, end_date, technologies")
        .eq("is_published", true)
        .order("start_date", { ascending: true }),
    ]);

    if (projectsResult.error) {
      throw createError({
        statusCode: 502,
        statusMessage: "Could not load projects",
      });
    }

    const rows = (projectsResult.data ?? []) as ProjectRow[];
    const byKey = new Map<string, SiteStatsTechnology>();
    const projectKeys: string[][] = [];

    rows.forEach((project, projectIndex) => {
      const seen = new Set<string>();
      for (const raw of project.technologies ?? []) {
        const key = technologyKey(raw);
        if (!key || seen.has(key)) continue;
        seen.add(key);

        const entry = byKey.get(key) ?? {
          key,
          name: technologyLabel(key, raw),
          count: 0,
          projects: [],
        };
        entry.count += 1;
        entry.projects.push(projectIndex);
        byKey.set(key, entry);
      }
      projectKeys.push([...seen]);
    });

    const ranked = [...byKey.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );

    // Work experience is optional: the strip falls back to a plain ruler
    const roleRows = rolesResult.error
      ? []
      : ((rolesResult.data ?? []) as RoleRow[]);
    const roles: SiteStatsRole[] = roleRows.map((role) => ({
      position: role.position,
      company: role.company,
      start: role.start_date,
      end: role.end_date,
    }));

    const labels = new Map(ranked.map((tech) => [tech.key, tech.name]));
    const network = buildNetwork(
      projectKeys,
      roleRows.map((role) => technologySet(role.technologies, labels)),
      labels,
    );

    return {
      generatedAt: new Date().toISOString(),
      projects: rows.map((project, index) => ({
        id: project.id,
        title: project.title,
        technologies: projectKeys[index],
      })),
      technologies: ranked.slice(0, MAX_TECHNOLOGIES),
      usage: ranked
        .slice(0, MAX_USAGE)
        .map(({ key, name, count }) => ({ key, name, count })),
      technologyCount: ranked.length,
      roles,
      network,
    };
  },
  {
    // Bump the name when the response shape changes, so old cache entries
    // are never served
    name: "site-stats-v3",
    maxAge: 60 * 60,
    swr: true,
  },
);
