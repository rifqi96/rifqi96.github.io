<script setup lang="ts">
import CoverImageCard from "@/domains/console/components/CoverImageCard.vue";
import SaveBar from "@/domains/console/components/SaveBar.vue";
import { useFormState } from "@/domains/console/composables/useFormState";
import { useFormSubmit } from "@/domains/console/composables/useFormSubmit";
import type { WorkExperienceInput } from "@/domains/console/services/workExperience.service";
import {
  toExperienceForm,
  toExperienceInput,
} from "@/domains/console/utils/experienceForm";
import type { WorkExperience } from "@/types/WorkExperience";

/**
 * The form shared by "Add work experience" and "Edit work experience".
 * Saving is left to the page (`submit` event).
 */
const props = defineProps<{
  /** The entry being edited; empty for a new one */
  experience?: WorkExperience | null;
  saving?: boolean;
  /** Why the page's last save failed */
  saveError?: string | null;
  /** What the page's last save did */
  savedMessage?: string;
}>();

const emit = defineEmits<{
  (event: "submit", value: WorkExperienceInput): void;
}>();

const { form, isDirty, markSubmitted, load, markSaved } = useFormState(
  toExperienceForm(props.experience),
);
/** A new entry becomes another page once saved: don't type into this one */
const locked = computed(() => !!props.saving && !props.experience);

watch(
  () => props.experience,
  (experience) => load(toExperienceForm(experience)),
);

const required = (value?: string) => !!value?.trim() || "Required";
const endDateRules = computed(() => [
  (value?: string) =>
    form.value.current || !!value || "Required, unless it's your current job",
  (value?: string) =>
    form.value.current ||
    !value ||
    value > form.value.start_date ||
    "Has to be after the start date",
]);

const uploading = ref(false);

const { formRef, error, submit } = useFormSubmit({
  form,
  isSaving: () => !!props.saving,
  save: () => {
    if (uploading.value) {
      error.value = "Wait for the logo to finish uploading.";
      return;
    }
    const input = toExperienceInput(form.value);
    markSubmitted();
    emit("submit", input);
  },
});

defineExpose({ markSaved });
</script>

<template>
  <v-form ref="formRef" @submit.prevent="submit">
    <v-card class="mb-4">
      <v-card-text class="pa-4">
        <v-row>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.company"
              label="Company"
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.position"
              label="Position"
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.location"
              label="Location"
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.company_url"
              label="Company website"
              type="url"
              hint="Optional"
              persistent-hint
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-model="form.start_date"
              label="Start date"
              type="date"
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12" md="6">
            <v-text-field
              v-if="!form.current"
              v-model="form.end_date"
              label="End date"
              type="date"
              :rules="endDateRules"
              :disabled="locked"
            />
            <v-switch
              v-model="form.current"
              label="I work here now"
              color="primary"
              hide-details
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12">
            <v-textarea
              v-model="form.description"
              label="Description"
              auto-grow
              rows="4"
              :rules="[required]"
              :disabled="locked"
            />
          </v-col>
          <v-col cols="12">
            <v-combobox
              v-model="form.technologies"
              label="Technologies"
              multiple
              chips
              closable-chips
              hint="Press Enter after each one"
              persistent-hint
              :disabled="locked"
            />
          </v-col>
        </v-row>
      </v-card-text>
    </v-card>

    <CoverImageCard
      v-model:media-id="form.company_logo_media_id"
      v-model:image-url="form.company_logo_url"
      v-model:uploading="uploading"
      :media="experience?.media"
      title="Company logo"
      folder="company-logos"
      contain
      :disabled="saving"
    />

    <SaveBar
      :dirty="isDirty"
      :saving="saving"
      :label="experience ? 'Save changes' : 'Add work experience'"
      :is-new="!experience"
      :error="error ?? (isDirty ? saveError : null)"
      :saved-message="savedMessage"
      @save="submit"
    />
  </v-form>
</template>
