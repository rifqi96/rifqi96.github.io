import { snapshot } from "@/domains/console/utils/formState";

/** How to call a column, and which ones to show the value of */
export interface ChangeLabel {
  label: string;
  /** Short text of a value; left out for long text, images and lists */
  format?: (value: unknown) => string;
}

export interface ContentChange {
  key: string;
  label: string;
  from?: string;
  to?: string;
}

/** For a column whose value is short enough to show */
export const asText = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "empty"
    : Array.isArray(value)
      ? value.join(", ") || "empty"
      : String(value);

export const asSwitch = (value: unknown) => (value ? "on" : "off");

/** What publishing would change, in the order of `labels` */
export function getChanges(
  published: object,
  draft: object,
  labels: Record<string, ChangeLabel>,
): ContentChange[] {
  const before = published as Record<string, unknown>;
  const after = draft as Record<string, unknown>;
  return Object.entries(labels)
    .filter(([key]) => snapshot(before[key]) !== snapshot(after[key]))
    .map(([key, { label, format }]) => ({
      key,
      label,
      ...(format && { from: format(before[key]), to: format(after[key]) }),
    }));
}
