<script setup lang="ts">
import ExperienceForm from "@/domains/console/components/ExperienceForm.vue";
import {
  experienceService,
  type WorkExperienceInput,
} from "@/domains/console/services/workExperience.service";

useHead({
  title: "Add Work Experience",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
});

const router = useRouter();
const formRef = ref<InstanceType<typeof ExperienceForm> | null>(null);
const saving = ref(false);
const saveError = ref<string | null>(null);

async function handleSubmit(value: WorkExperienceInput) {
  saving.value = true;
  saveError.value = null;
  try {
    const experience = await experienceService.createExperience(value);
    // Carry on editing: saving again must update this entry
    await formRef.value?.markSaved();
    await router.replace({
      name: "console-experience-edit",
      params: { id: experience.id },
    });
  } catch (err) {
    console.error("Error creating work experience:", err);
    saveError.value = "Failed to add the work experience";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="experience-new">
    <v-container class="experience-form-container">
      <div class="d-flex align-center mb-6">
        <v-btn
          icon="mdi-arrow-left"
          variant="text"
          :to="{ name: 'console-experience' }"
          class="mr-4"
          aria-label="Back to work experience"
        />
        <h1 class="text-h4">Add Work Experience</h1>
      </div>

      <ExperienceForm
        ref="formRef"
        :saving="saving"
        :save-error="saveError"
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
