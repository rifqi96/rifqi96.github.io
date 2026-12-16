<script setup lang="ts">
import SectionHeader from "./SectionHeader.vue";
import TechNetwork from "./charts/TechNetwork.vue";
import { skills } from "@/domains/home/data/skills";
import type { SiteStats } from "@/types/SiteStats";

const { data: stats } = useFetch<SiteStats>("/api/stats", {
  key: "site-stats",
});
const { highlight, clear, isActive, isFaded } = useTechHighlight();

const network = computed(() => stats.value?.network);
const hasNetwork = computed(() => (network.value?.nodes.length ?? 0) > 1);
const rankedKeys = computed(
  () => stats.value?.usage.map((entry) => entry.key) ?? [],
);
</script>

<template>
  <section class="rr-section skills-section" data-spotlight="dots">
    <div class="rr-container">
      <SectionHeader
        index="03"
        title="Technical Expertise"
        description="Technologies and tools I've mastered throughout my career"
      />

      <TechNetwork
        v-if="hasNetwork && network"
        :network="network"
        :ranked-keys="rankedKeys"
      />

      <!-- No data (stats unavailable): the technologies as tags -->
      <ul v-else class="skills-fallback" role="list">
        <li
          v-for="skill in skills"
          :key="skill.name"
          class="rr-tag"
          :class="{
            'is-active': isActive(skill.name),
            'is-faded': isFaded([skill.name]),
          }"
          @mouseenter="highlight(skill.name)"
          @mouseleave="clear()"
        >
          <v-icon :icon="skill.icon" size="14" start></v-icon>
          {{ skill.name }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.skills-fallback {
  display: flex;
  flex-wrap: wrap;
  gap: var(--rr-space-1);
  list-style: none;
  padding: 0;
  margin: 0;
}
</style>
