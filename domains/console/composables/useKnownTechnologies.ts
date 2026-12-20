import { projectService } from "@/domains/console/services/project.service";

/** Technologies already used, so one isn't spelled in two ways */
export function useKnownTechnologies() {
  const knownTechnologies = ref<string[]>([]);

  onMounted(async () => {
    try {
      knownTechnologies.value = await projectService.getTechnologies();
    } catch (err) {
      // Only suggestions: the field works without them
      console.error("Error loading technologies:", err);
    }
  });

  return knownTechnologies;
}
