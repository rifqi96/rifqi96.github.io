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
