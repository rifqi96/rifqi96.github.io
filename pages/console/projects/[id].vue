<script setup lang="ts">
import ProjectForm from "@/domains/console/components/ProjectForm.vue";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";
import type { Media } from "@/types/Media";
import type { Project } from "@/types/Project";

useHead({
  title: "Edit Project",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const route = useRoute();
const router = useRouter();

const project = ref<(Project & { media: Media | null }) | null>(null);
const loading = ref(true);
const saving = ref(false);
const error = ref<string | null>(null);

async function loadProject() {
  loading.value = true;
  error.value = null;
  try {
    project.value = await projectService.getProject(String(route.params.id));
  } catch (err) {
    console.error("Error loading project:", err);
    error.value = "Failed to load project";
  } finally {
    loading.value = false;
  }
}

async function handleSubmit(value: ProjectInput) {
  if (!project.value) return;
  saving.value = true;
  error.value = null;
  try {
    await projectService.updateProject(project.value.id, value);
    router.push({ name: "console-projects" });
  } catch (err) {
    console.error("Error saving project:", err);
    error.value = "Failed to save project";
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

      <v-alert
        v-if="error"
        type="error"
        variant="tonal"
        class="mb-4"
        closable
        @click:close="error = null"
      >
        {{ error }}
      </v-alert>

      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" size="64" />
      </div>

      <ProjectForm
        v-else-if="project"
        :project="project"
        :saving="saving"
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
