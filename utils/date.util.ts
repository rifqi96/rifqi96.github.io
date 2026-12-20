/** "Dec 20, 2026, 10:42 AM", in the reader's time zone */
export const formatDateTime = (value: string | Date): string =>
  new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));

/** "10:42 AM", in the reader's time zone */
export const formatTime = (value: string | Date): string =>
  new Intl.DateTimeFormat("en-US", { timeStyle: "short" }).format(
    new Date(value),
  );

/** "Today, 10:42 AM", "Yesterday", "Dec 12" or "Dec 12, 2025" */
export function formatEdited(
  value: string | Date,
  now: Date = new Date(),
): string {
  const date = new Date(value);
  const startOfDay = (day: Date) =>
    new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `Today, ${formatTime(date)}`;
  if (days === 1) return "Yesterday";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  }).format(date);
}

/** The same inside a sentence: "edited today, 10:42 AM" */
export const formatEditedInText = (value: string | Date, now?: Date): string =>
  formatEdited(value, now).replace(/^(Today|Yesterday)/, (day) =>
    day.toLowerCase(),
  );
