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
const formRef = ref<InstanceType<typeof ProjectForm> | null>(null);
const saveError = ref<string | null>(null);

async function handleSubmit(value: ProjectInput) {
  saving.value = true;
  saveError.value = null;
  try {
    const project = await projectService.createProject(value);
    // Carry on editing (the gallery needs a saved project): saving again must
    // update this project
    await formRef.value?.markSaved();
    await router.replace({
      name: "console-projects-edit",
      params: { id: project.id },
    });
  } catch (err) {
    console.error("Error creating project:", err);
    saveError.value = "Failed to create the project";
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

      <ProjectForm
        ref="formRef"
        :saving="saving"
        :save-error="saveError"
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
