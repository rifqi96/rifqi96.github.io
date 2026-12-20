<script setup lang="ts">
import EditablePage from "@/domains/home/components/EditablePage.vue";
import ProjectArticle from "@/domains/home/components/ProjectArticle.vue";
import { getProjectCoverUrl, projectService } from "@/services/project.service";

// Project detail page: only for published projects with a detail page

const route = useRoute();
const slug = String(route.params.slug);

const { data: project, refresh } = await useAsyncData(`project-${slug}`, () =>
  projectService.getProjectBySlug(slug),
);

if (!project.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Project not found",
    fatal: true,
  });
}

const coverUrl = computed(() =>
  project.value ? getProjectCoverUrl(project.value) : "",
);

const config = useRuntimeConfig();
const pageUrl = buildDomainUrl(config.public.mainDomain, `/projects/${slug}`);

useSeoMeta({
  title: () => project.value?.title ?? "Project",
  description: () => project.value?.outcome || project.value?.description,
  ogTitle: () => project.value?.title,
  ogDescription: () => project.value?.outcome || project.value?.description,
  ogType: "article",
  ogUrl: pageUrl,
  ogImage: () =>
    coverUrl.value ||
    buildDomainUrl(config.public.mainDomain, "/og-default.png"),
  twitterCard: "summary_large_image",
});
useHead({ link: [{ rel: "canonical", href: pageUrl }] });

const loadEditor = () =>
  import("@/domains/console/components/live/ProjectLiveEditor.vue");
</script>

<template>
  <EditablePage
    v-if="project"
    :id="project.id"
    :load="loadEditor"
    :refresh="refresh"
    list-path="/projects"
  >
    <ProjectArticle :project="project" />
  </EditablePage>
</template>
