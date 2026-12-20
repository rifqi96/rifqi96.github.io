/**
 * Which item an editor page edits, from its route ("new" has no id). Saving a
 * new item for the first time gives it an address without starting over.
 */
export function useEditorRoute(editRoute: string) {
  const route = useRoute();
  const router = useRouter();
  const routeId = () => (route.params.id ? String(route.params.id) : null);

  const id = ref(routeId());
  /** Changes when the page moves to another item: a new editor */
  const editorKey = ref(0);
  let createdId: string | null = null;

  watch(routeId, (next) => {
    // Undefined while the page is being left
    if (next === id.value || next === createdId) return;
    createdId = null;
    id.value = next;
    editorKey.value++;
  });

  function onCreated(newId: string) {
    createdId = newId;
    router.replace({ name: editRoute, params: { id: newId } });
  }

  return { id, editorKey, onCreated };
}
