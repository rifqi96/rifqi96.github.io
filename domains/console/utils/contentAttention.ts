import type { ContentItem } from "@/types/Content";
import { formatEditedInText } from "@/utils/date.util";

/** Something on the home screen that asks for a moment */
export interface AttentionPoint {
  item: ContentItem;
  reason: string;
  action: string;
  /** Field to open the editor at */
  field?: string;
}

const DAY = 86_400_000;
/** Published items whose changes stay behind for this long */
const CHANGES_AFTER = 7 * DAY;
const DRAFT_AFTER = 30 * DAY;

const FIELD_ACTIONS: Record<string, string> = {
  cover: "Add a cover",
  content: "Fix it",
};

function findPoint(item: ContentItem, now: Date): AttentionPoint | null {
  const untouched = now.getTime() - new Date(item.editedAt).getTime();
  const since = formatEditedInText(item.editedAt, now);

  if (item.status === "draft") {
    if (untouched < DRAFT_AFTER) return null;
    return { item, reason: `Draft, untouched since ${since}`, action: "Open" };
  }

  // A missing cover is worth a reminder before it goes live. After that only
  // what visitors run into: a broken link, an image without a description.
  const problem = item.problems.find(
    (check) => item.status === "scheduled" || (!check.missing && check.field),
  );
  if (problem) {
    const text = problem.missing ?? problem.label;
    const reason =
      item.status === "scheduled" && item.publishAt
        ? `Goes live ${formatEditedInText(item.publishAt, now)}. ${text}`
        : text;
    const action = FIELD_ACTIONS[problem.field ?? ""] ?? "Open";
    return { item, reason, action, field: problem.field };
  }

  if (item.hasChanges && untouched >= CHANGES_AFTER) {
    return {
      item,
      reason: `Changes not published since ${since}`,
      action: "Review",
    };
  }
  return null;
}

/** What to look at, scheduled items first: those have a deadline */
export function getAttentionPoints(
  items: ContentItem[],
  now: Date = new Date(),
): AttentionPoint[] {
  const rank = { scheduled: 0, live: 1, coming_soon: 1, draft: 2 };
  return items
    .map((item) => findPoint(item, now))
    .filter((point): point is AttentionPoint => !!point)
    .sort((a, b) => rank[a.item.status] - rank[b.item.status]);
}
