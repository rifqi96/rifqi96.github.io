/**
 * Call right before swapping a page's content for another version of it: the
 * new one is empty for a moment, which would scroll the reader to the top.
 */
export async function keepScrollPosition() {
  const top = window.scrollY;
  await nextTick();
  requestAnimationFrame(() => window.scrollTo({ top, behavior: "instant" }));
}
