import { createClient } from "@supabase/supabase-js";
import type { SiteStats, SiteStatsTechnology } from "../../types/SiteStats";
import { technologyKey, technologyLabel } from "../../utils/technology.util";

interface ProjectRow {
  title: string;
  technologies: string[] | null;
}

/** Technologies shown in the hero matrix. */
const MAX_TECHNOLOGIES = 8;

/**
 * Aggregates published projects into the technology × project matrix drawn
 * in the home page hero. Public data only (anon key, `is_published`), cached
 * for an hour so the hero never waits on Supabase.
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

    const { data, error } = await supabase
      .from("projects")
      .select("title, technologies")
      .eq("is_published", true)
      .order("order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      throw createError({
        statusCode: 502,
        statusMessage: "Could not load projects",
      });
    }

    const rows = (data ?? []) as ProjectRow[];
    const byKey = new Map<string, SiteStatsTechnology>();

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
    });

    const technologies = [...byKey.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, MAX_TECHNOLOGIES);

    return {
      generatedAt: new Date().toISOString(),
      projects: rows.map((project) => ({ title: project.title })),
      technologies,
    };
  },
  {
    name: "site-stats",
    maxAge: 60 * 60,
    swr: true,
  },
);
