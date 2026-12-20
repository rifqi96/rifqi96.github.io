import type { ContentDraft, ContentRow } from "@/types/Content";

/** An item in a console list, with its unpublished changes */
export type ListItem<Row> = Row & { hasChanges: boolean };

/**
 * Lists show what is on the site, and say when a draft differs. Something
 * that isn't on the site yet only exists as a draft, so that is shown.
 */
export function withDrafts<Row extends ContentRow>(
  rows: Row[],
  drafts: Map<string, ContentDraft<Partial<Row>>>,
): ListItem<Row>[] {
  return rows.map((row) => {
    const draft = drafts.get(row.id);
    if (!draft) return { ...row, hasChanges: false };
    if (row.is_published) return { ...row, hasChanges: true };
    return { ...row, ...draft.data, hasChanges: true };
  });
}
