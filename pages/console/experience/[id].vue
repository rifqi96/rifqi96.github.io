<script setup lang="ts">
import ExperienceForm from "@/domains/console/components/ExperienceForm.vue";
import { mediaService } from "@/domains/console/services/media.service";
import {
  experienceService,
  type WorkExperienceInput,
} from "@/domains/console/services/workExperience.service";
import type { WorkExperience } from "@/types/WorkExperience";

useHead({
  title: "Edit Work Experience",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const route = useRoute();

const experience = ref<WorkExperience | null>(null);
const loading = ref(true);
const saving = ref(false);
const loadError = ref<string | null>(null);
const saveError = ref<string | null>(null);
const savedMessage = ref("");

async function loadExperience() {
  loading.value = true;
  loadError.value = null;
  try {
    experience.value = await experienceService.getExperience(
      String(route.params.id),
    );
  } catch (err) {
    console.error("Error loading work experience:", err);
    loadError.value = "Failed to load the work experience";
  } finally {
    loading.value = false;
  }
}

async function handleSubmit(value: WorkExperienceInput) {
  if (!experience.value) return;
  saving.value = true;
  saveError.value = null;
  try {
    const previousLogo = experience.value.company_logo_media_id;
    experience.value = await experienceService.updateExperience(
      experience.value.id,
      value,
    );
    savedMessage.value = "Saved. The change is live.";
    await mediaService.deleteReplaced(
      previousLogo,
      value.company_logo_media_id,
    );
  } catch (err) {
    console.error("Error saving work experience:", err);
    saveError.value = "Failed to save the work experience";
  } finally {
    saving.value = false;
  }
}

onMounted(loadExperience);
</script>

<template>
  <div class="experience-edit">
    <v-container class="experience-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-experience' }"
          class="mr-4"
          aria-label="Back to work experience"
        />
        <h1 class="text-h4">Edit Work Experience</h1>
      </div>

      <v-alert v-if="loadError" type="error" variant="tonal" class="mb-4">
        {{ loadError }}
      </v-alert>

      <div v-if="loading" class="d-flex justify-center py-12">
        <v-progress-circular indeterminate color="primary" size="64" />
      </div>

      <ExperienceForm
        v-else-if="experience"
        :experience="experience"
        :saving="saving"
        :save-error="saveError"
        :saved-message="savedMessage"
        @submit="handleSubmit"
      />
    </v-container>
  </div>
</template>

<style scoped>
.experience-form-container {
  max-width: 960px;
}
</style>
