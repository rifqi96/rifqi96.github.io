import type { RouteLocationRaw } from "vue-router";
import { matchesQuery } from "@/domains/console/utils/contentItems";

/** One line of "Find or create" */
export interface Command {
  id: string;
  title: string;
  /** "Post, draft" */
  detail?: string;
  icon: string;
  /** Actions only come up in a search */
  group: "Create" | "Content" | "Go to" | "Actions";
  keywords: string;
  to?: RouteLocationRaw;
  /** Address outside the console, in a new tab */
  href?: string;
  /** Done in place, without leaving the page */
  run?: () => void;
}

const MAX_RESULTS = 12;

/** 0 is best: the title starts with the search, then a word in it, then else */
function rank(command: Command, query: string) {
  const title = command.title.toLowerCase();
  if (title.startsWith(query)) return 0;
  return title.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(query))
    ? 1
    : 2;
}

/**
 * The commands to show. Without a search: what to create, the last edited
 * items (commands come in that order) and the pages. With one: the matches,
 * actions included, best first.
 */
export function searchCommands(commands: Command[], search: string) {
  const query = search.trim().toLowerCase();
  if (!query) {
    const recent = commands.filter(({ group }) => group === "Content");
    return commands.filter(
      (command) =>
        command.group !== "Actions" &&
        (command.group !== "Content" || recent.indexOf(command) < 5),
    );
  }
  return commands
    .filter(({ title, keywords }) =>
      matchesQuery(`${title} ${keywords}`, query),
    )
    .sort((a, b) => rank(a, query) - rank(b, query))
    .slice(0, MAX_RESULTS);
}
