import type { WorkExperienceInput } from "@/domains/console/services/workExperience.service";
import type { WorkExperience } from "@/types/WorkExperience";

/** What the work experience form edits: text fields are "" when empty */
export interface ExperienceFormValues {
  company: string;
  position: string;
  location: string;
  description: string;
  start_date: string;
  end_date: string;
  current: boolean;
  technologies: string[];
  company_url: string;
  company_logo_url: string | null;
  company_logo_media_id: string | null;
}

/** Form values for a work experience, or for a new one */
export function toExperienceForm(
  experience?: Partial<WorkExperience> | null,
): ExperienceFormValues {
  return {
    company: experience?.company ?? "",
    position: experience?.position ?? "",
    location: experience?.location ?? "",
    description: experience?.description ?? "",
    start_date: experience?.start_date ?? "",
    end_date: experience?.end_date ?? "",
    current: experience?.current ?? false,
    technologies: experience?.technologies ?? [],
    company_url: experience?.company_url ?? "",
    company_logo_url: experience?.company_logo_url ?? null,
    company_logo_media_id: experience?.company_logo_media_id ?? null,
  };
}

/** The columns a draft holds and publishing writes, null when empty */
export function toExperienceInput(
  value: ExperienceFormValues,
): WorkExperienceInput {
  return {
    company: (value.company ?? "").trim(),
    position: (value.position ?? "").trim(),
    location: (value.location ?? "").trim(),
    description: (value.description ?? "").trim(),
    start_date: value.start_date || null,
    end_date: value.current ? null : value.end_date || null,
    current: !!value.current,
    technologies: value.technologies ?? [],
    company_url: value.company_url?.trim() || null,
    company_logo_url: value.company_logo_url?.trim() || null,
    company_logo_media_id: value.company_logo_media_id || null,
  };
}
