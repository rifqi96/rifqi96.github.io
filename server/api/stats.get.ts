import { createClient } from "@supabase/supabase-js";
import type {
  SiteStats,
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
}

/** Technologies shown in the hero matrix. */
const MAX_TECHNOLOGIES = 8;
/** Technologies shown as bars in the stats strip. */
const MAX_USAGE = 12;

/**
 * Aggregates the public portfolio data drawn on the home page: the
 * technology × project matrix in the hero and the stats strip. Public data
 * only (anon key, `is_published`), cached for an hour so the page never waits
 * on Supabase.
 */
export default defineCachedEventHandler(
  async (): Promise<SiteStats> => {
    const { supabaseUrl, supabaseKey } = useRuntimeConfig().public;
    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    const [projectsResult, rolesResult] = await Promise.all([
      supabase
        .from("projects")
        .select("id, title, technologies")
        .eq("is_published", true)
        .order("order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("work_experiences")
        .select("position, company, start_date, end_date")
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
    const roles: SiteStatsRole[] = rolesResult.error
      ? []
      : ((rolesResult.data ?? []) as RoleRow[]).map((role) => ({
          position: role.position,
          company: role.company,
          start: role.start_date,
          end: role.end_date,
        }));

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
    };
  },
  {
    // Bump the name when the response shape changes, so old cache entries
    // are never served
    name: "site-stats-v2",
    maxAge: 60 * 60,
    swr: true,
  },
);
