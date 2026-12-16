/** Skills shown in the Skills section and summarised in the Stats section. */
export interface Skill {
  name: string;
  /** Self-assessed proficiency, 0–100 */
  level: number;
  icon: string;
}

export const skills: Skill[] = [
  { name: "Vue.js", level: 95, icon: "mdi-vuejs" },
  { name: "Nuxt.js", level: 95, icon: "mdi-nuxt" },
  { name: "TypeScript", level: 90, icon: "mdi-language-typescript" },
  { name: "JavaScript", level: 90, icon: "mdi-language-javascript" },
  { name: "Laravel", level: 95, icon: "mdi-laravel" },
  { name: "Python", level: 80, icon: "mdi-language-python" },
  { name: "PostgreSQL", level: 80, icon: "mdi-database" },
  { name: "Redis", level: 75, icon: "mdi-database" },
  { name: "AWS", level: 75, icon: "mdi-aws" },
  { name: "Docker", level: 80, icon: "mdi-docker" },
  { name: "DevOps", level: 70, icon: "mdi-cog-refresh" },
  { name: "Full Stack", level: 90, icon: "mdi-layers" },
];
