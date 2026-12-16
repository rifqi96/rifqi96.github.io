<script setup lang="ts">
import SectionHeader from "./SectionHeader.vue";
import SkillHeatmap from "./charts/SkillHeatmap.vue";
import { skills } from "@/domains/home/data/skills";
</script>

<template>
  <section class="rr-section skills-section" data-spotlight="dots">
    <div class="rr-container">
      <SectionHeader
        index="03"
        title="Technical Expertise"
        description="Technologies and tools I've mastered throughout my career"
      />

      <SkillHeatmap :skills="skills" />
    </div>
  </section>
</template>
