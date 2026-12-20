<script setup lang="ts">
import ProjectForm from "@/domains/console/components/ProjectForm.vue";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";
import { mediaService } from "@/domains/console/services/media.service";
import type { Media } from "@/types/Media";
import type { Project } from "@/types/Project";
import { getProjectStatus } from "@/utils/project.util";

useHead({
  title: "Edit Project",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const route = useRoute();

const project = ref<(Project & { media: Media | null }) | null>(null);
const loading = ref(true);
const saving = ref(false);
const loadError = ref<string | null>(null);
const saveError = ref<string | null>(null);
const savedMessage = ref("");

async function loadProject() {
  loading.value = true;
  loadError.value = null;
  try {
    project.value = await projectService.getProject(String(route.params.id));
  } catch (err) {
    console.error("Error loading project:", err);
    loadError.value = "Failed to load the project";
  } finally {
    loading.value = false;
  }
}

async function handleSubmit(value: ProjectInput) {
  if (!project.value) return;
  saving.value = true;
  saveError.value = null;
  try {
    const previousCover = project.value.media_id;
    const saved = await projectService.updateProject(project.value.id, value);
    // The row comes without its AI brief: keep the one just saved
    project.value = { ...saved, ai_brief: value.ai_brief };
    savedMessage.value = {
      draft: "Draft saved",
      coming_soon: 'Saved. The project shows as "Coming soon".',
      live: "Saved. The project is live.",
    }[getProjectStatus(saved)];
    await mediaService.deleteReplaced(previousCover, value.media_id);
  } catch (err) {
    console.error("Error saving project:", err);
    saveError.value = "Failed to save the project";
  } finally {
    saving.value = false;
  }
}

onMounted(loadProject);
</script>

<template>
  <div class="project-edit">
    <v-container class="project-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-projects' }"
          class="mr-4"
          aria-label="Back to projects"
        />
        <h1 class="text-h4">Edit Project</h1>
      </div>

      <v-alert v-if="loadError" type="error" variant="tonal" class="mb-4">
        {{ loadError }}
      </v-alert>

      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" size="64" />
      </div>

      <ProjectForm
        v-else-if="project"
        :project="project"
        :saving="saving"
        :save-error="saveError"
        :saved-message="savedMessage"
        @submit="handleSubmit"
      />
    </v-container>
  </div>
</template>

<style scoped>
.project-form-container {
  max-width: 960px;
}
</style>
