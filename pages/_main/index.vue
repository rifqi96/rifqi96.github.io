<script setup lang="ts">
import HeroSection from "@domains/home/components/HeroSection.vue";
import StatsSection from "@domains/home/components/StatsSection.vue";
import FeaturedProjects from "@domains/home/components/FeaturedProjects.vue";
import AboutSection from "@domains/home/components/AboutSection.vue";
import SkillsSection from "@domains/home/components/SkillsSection.vue";
import ExperienceSection from "@domains/home/components/ExperienceSection.vue";
import ContactSection from "@domains/home/components/ContactSection.vue";

// Home page (Landing page)
definePageMeta({
  layout: "default",
});

// SEO metadata
useHead({
  title: "Home",
  meta: [
    {
      name: "description",
      content:
        "Personal website and portfolio of Rifqi Ruhyattamam, Software Engineer specializing in modern web applications.",
    },
  ],
});
</script>

<template>
  <div class="home-content home-view">
    <HeroSection />
    <StatsSection />
    <FeaturedProjects />
    <AboutSection />
    <SkillsSection />
    <ExperienceSection />
    <ContactSection />
  </div>
</template>

<style scoped>
.home-content {
  overflow-x: clip;
}
</style>

<!-- The hero sits under the transparent app bar -->
<style>
.home-view {
  margin-top: calc(-1 * var(--v-layout-top));
}
</style>
