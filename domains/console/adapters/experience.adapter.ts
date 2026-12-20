import type { ContentAdapter } from "@/domains/console/adapters/contentAdapter";
import {
  experienceService,
  type WorkExperienceInput,
} from "@/domains/console/services/workExperience.service";
import { asSwitch, asText } from "@/domains/console/utils/contentChanges";
import {
  toExperienceForm,
  toExperienceInput,
  type ExperienceFormValues,
} from "@/domains/console/utils/experienceForm";
import { checkExperience } from "@/domains/console/utils/publishChecks";
import type { WorkExperience } from "@/types/WorkExperience";

export const experienceAdapter: ContentAdapter<
  WorkExperience,
  WorkExperienceInput,
  ExperienceFormValues
> = {
  type: "work_experience",
  async load(id) {
    const row = await experienceService.getExperience(id);
    return { row, media: row.media ? [row.media] : [] };
  },
  create: () => experienceService.createExperience(),
  toForm: toExperienceForm,
  toData: toExperienceInput,
  getStatus: (row) => (row.is_published ? "live" : "draft"),
  check: checkExperience,
  changeLabels: {
    position: { label: "Position", format: asText },
    company: { label: "Company", format: asText },
    location: { label: "Location", format: asText },
    start_date: { label: "Start date", format: asText },
    end_date: { label: "End date", format: asText },
    current: { label: "I work here now", format: asSwitch },
    description: { label: "Description" },
    technologies: { label: "Technologies", format: asText },
    company_url: { label: "Company website", format: asText },
    company_logo_media_id: { label: "Company logo" },
    company_logo_url: { label: "Company logo address" },
  },
  keepOnRestore: [],
};
