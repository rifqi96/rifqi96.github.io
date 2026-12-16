<script setup lang="ts">
import ProjectForm from "@/domains/console/components/ProjectForm.vue";
import {
  projectService,
  type ProjectInput,
} from "@/domains/console/services/project.service";

useHead({
  title: "Add Project",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const router = useRouter();
const saving = ref(false);
const error = ref<string | null>(null);

async function handleSubmit(value: ProjectInput) {
  saving.value = true;
  error.value = null;
  try {
    const project = await projectService.createProject(value);
    // With a detail page, carry on in the editor to add the gallery
    if (project.has_detail_page) {
      router.replace({
        name: "console-projects-edit",
        params: { id: project.id },
      });
    } else {
      router.push({ name: "console-projects" });
    }
  } catch (err) {
    console.error("Error creating project:", err);
    error.value = "Failed to create project";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="project-new">
    <v-container class="project-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-projects' }"
          class="mr-4"
          aria-label="Back to projects"
        />
        <h1 class="text-h4">Add Project</h1>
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

      <ProjectForm
        :saving="saving"
        submit-label="Create project"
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
