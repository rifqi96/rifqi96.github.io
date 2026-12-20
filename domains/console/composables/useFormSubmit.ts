import type { Ref } from "vue";

/** What the submit needs from a `v-form` */
interface ValidatableForm {
  validate: () => Promise<{
    valid: boolean;
    errors: { id: string | number }[];
  }>;
}

/**
 * Submitting an edit form: one save at a time, and only with valid fields.
 * `save` runs once the fields are valid; it can still set `error`.
 */
export function useFormSubmit(options: {
  form: Ref<object>;
  isSaving: () => boolean;
  save: () => Promise<void> | void;
}) {
  const formRef = ref<ValidatableForm | null>(null);
  const error = ref<string | null>(null);
  /** Covers the checks before the page sets `saving` */
  let submitting = false;

  // An edit may well fix it; the next submit checks again
  watch(options.form, () => (error.value = null), { deep: true });

  async function validate() {
    const result = await formRef.value?.validate();
    if (!result || result.valid) return true;
    error.value = "Some fields need your attention.";
    // The save button is far from the fields: go to the first wrong one
    document.getElementById(String(result.errors[0]?.id))?.focus();
    return false;
  }

  async function submit() {
    if (submitting || options.isSaving()) return;
    submitting = true;
    error.value = null;
    try {
      if (await validate()) await options.save();
    } finally {
      submitting = false;
    }
  }

  return { formRef, error, submit };
}
