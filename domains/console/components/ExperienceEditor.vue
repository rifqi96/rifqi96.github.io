<script setup lang="ts">
import { experienceAdapter } from "@/domains/console/adapters/experience.adapter";
import CoverField from "@/domains/console/components/CoverField.vue";
import EditorShell from "@/domains/console/components/EditorShell.vue";
import { useContentSession } from "@/domains/console/composables/useContentSession";
import { useKnownTechnologies } from "@/domains/console/composables/useKnownTechnologies";

/** A job in the work experience: facts, so plain fields */
const props = defineProps<{ id: string | null }>();
const emit = defineEmits<{
  (event: "created", id: string): void;
}>();

const session = useContentSession(experienceAdapter, {
  id: props.id,
  onCreated: (id) => emit("created", id),
});
const { form, media, addUpload } = session;
const state = reactive(session);

const knownTechnologies = useKnownTechnologies();
const mainDomain = useRuntimeConfig().public.mainDomain;

const title = computed(() =>
  [form.value.position, form.value.company].filter(Boolean).join(", "),
);
const isEndTooEarly = computed(
  () =>
    !form.value.current &&
    !!form.value.end_date &&
    !!form.value.start_date &&
    form.value.end_date <= form.value.start_date,
);
</script>

<template>
  <EditorShell
    :session="state"
    :back="{ label: 'work experience', to: { name: 'console-experience' } }"
    noun="work experience"
    :title="title"
    :live-url="state.isPublished ? buildDomainUrl(mainDomain, '/') : undefined"
  >
    <v-row>
      <v-col cols="12" sm="6">
        <v-text-field
          id="field-position"
          v-model="form.position"
          label="Position"
          :autofocus="!id"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6">
        <v-text-field
          id="field-company"
          v-model="form.company"
          label="Company"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6">
        <v-text-field
          id="field-start_date"
          v-model="form.start_date"
          label="Start date"
          type="date"
          hide-details
        />
      </v-col>
      <v-col cols="12" sm="6">
        <v-text-field
          id="field-end_date"
          v-model="form.end_date"
          label="End date"
          type="date"
          :disabled="form.current"
          :error-messages="
            isEndTooEarly ? 'Has to be after the start date' : undefined
          "
          hide-details="auto"
        />
        <v-switch
          v-model="form.current"
          label="I work here now"
          color="primary"
          hide-details
        />
      </v-col>
      <v-col cols="12">
        <v-textarea
          id="field-description"
          v-model="form.description"
          label="Description"
          auto-grow
          rows="5"
          hint="Line breaks are kept on the site"
          persistent-hint
        />
      </v-col>
      <v-col cols="12">
        <v-combobox
          id="field-technologies"
          v-model="form.technologies"
          label="Technologies"
          :items="knownTechnologies"
          multiple
          chips
          closable-chips
          hint="Press Enter after each one"
          persistent-hint
        />
      </v-col>
    </v-row>

    <template #details>
      <section>
        <CoverField
          v-model:media-id="form.company_logo_media_id"
          v-model:image-url="form.company_logo_url"
          :media="media"
          folder="company-logos"
          label="Company logo"
          contain
          class="mb-6"
          @uploaded="addUpload"
        />
        <v-text-field
          id="field-location"
          v-model="form.location"
          label="Location"
        />
        <v-text-field
          id="field-website"
          v-model="form.company_url"
          label="Company website"
          type="url"
          placeholder="https://"
        />
      </section>
    </template>
  </EditorShell>
</template>
