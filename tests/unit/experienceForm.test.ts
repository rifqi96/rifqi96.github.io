import { describe, expect, it } from "vitest";
import {
  toExperienceForm,
  toExperienceInput,
} from "@/domains/console/utils/experienceForm";

const filled = {
  ...toExperienceForm(null),
  company: " Acme ",
  position: "Engineer",
  location: "Remote",
  start_date: "2023-01-01",
  end_date: "2024-01-01",
};

describe("toExperienceInput", () => {
  it("trims text and sends null for empty optional fields", () => {
    expect(toExperienceInput(filled)).toMatchObject({
      company: "Acme",
      end_date: "2024-01-01",
      company_url: null,
      company_logo_url: null,
      company_logo_media_id: null,
    });
  });

  it("drops the end date of a current job", () => {
    expect(toExperienceInput({ ...filled, current: true }).end_date).toBeNull();
  });
});
