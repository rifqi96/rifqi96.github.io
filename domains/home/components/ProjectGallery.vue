<script setup lang="ts">
import { mediaService } from "@/services/media.service";
import type { ProjectMedia } from "@/types/Project";

/**
 * Project gallery: a masonry grid of images with captions. Clicking one opens
 * a lightbox (native <dialog>) that moves with the arrow keys, buttons or a
 * swipe, and closes with Esc, the close button or a click on the backdrop.
 */
const props = defineProps<{
  items: ProjectMedia[];
  /** Used in each image's alt text */
  title: string;
}>();

const images = computed(() =>
  props.items
    .filter((item) => item.media && mediaService.isValidMedia(item.media))
    .map((item, index) => ({
      id: item.id,
      src: mediaService.getPublicUrl(item.media!),
      caption: item.caption?.trim() || "",
      alt: item.caption?.trim() || `${props.title}, image ${index + 1}`,
    })),
);

const dialogRef = ref<HTMLDialogElement | null>(null);
const current = ref(0);
const currentImage = computed(() => images.value[current.value]);

const open = (index: number) => {
  current.value = index;
  dialogRef.value?.showModal();
  // The page behind the lightbox shouldn't scroll
  document.documentElement.style.overflow = "hidden";
};

const close = () => dialogRef.value?.close();

const step = (delta: number) => {
  const count = images.value.length;
  current.value = (current.value + delta + count) % count;
};

const onKeydown = (event: KeyboardEvent) => {
  if (event.key === "ArrowRight") {
    event.preventDefault();
    step(1);
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    step(-1);
  }
};

// A click on the dialog itself (outside the figure) is a click on the backdrop
const onDialogClick = (event: MouseEvent) => {
  if (event.target === dialogRef.value) close();
};

// Horizontal swipe on touch screens
let touchStartX: number | null = null;
const onTouchStart = (event: TouchEvent) => {
  touchStartX = event.touches[0]?.clientX ?? null;
};
const onTouchEnd = (event: TouchEvent) => {
  if (touchStartX === null) return;
  const distance =
    (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
  touchStartX = null;
  if (Math.abs(distance) > 40) step(distance < 0 ? 1 : -1);
};

const onDialogClose = () => {
  document.documentElement.style.removeProperty("overflow");
};

onBeforeUnmount(onDialogClose);
</script>

<template>
  <section v-if="images.length" class="gallery" aria-label="Gallery">
    <ul class="gallery-grid" role="list">
      <li v-for="(image, index) in images" :key="image.id" class="gallery-item">
        <button
          type="button"
          class="gallery-button"
          :aria-label="`Open image ${index + 1} of ${images.length}${
            image.caption ? `: ${image.caption}` : ''
          }`"
          @click="open(index)"
        >
          <img
            :src="image.src"
            :alt="image.alt"
            loading="lazy"
            decoding="async"
          />
        </button>
        <p v-if="image.caption" class="gallery-caption">{{ image.caption }}</p>
      </li>
    </ul>

    <dialog
      ref="dialogRef"
      class="lightbox"
      aria-label="Image viewer"
      @keydown="onKeydown"
      @click="onDialogClick"
      @close="onDialogClose"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <figure v-if="currentImage" class="lightbox-figure">
        <img
          :key="currentImage.id"
          :src="currentImage.src"
          :alt="currentImage.alt"
        />
        <figcaption class="lightbox-caption">
          <span class="rr-mono lightbox-count">
            {{ current + 1 }} / {{ images.length }}
          </span>
          <span v-if="currentImage.caption">{{ currentImage.caption }}</span>
        </figcaption>
      </figure>

      <button
        type="button"
        class="lightbox-button lightbox-close"
        aria-label="Close"
        @click="close"
      >
        <v-icon icon="mdi-close" />
      </button>
      <template v-if="images.length > 1">
        <button
          type="button"
          class="lightbox-button lightbox-prev"
          aria-label="Previous image"
          @click="step(-1)"
        >
          <v-icon icon="mdi-chevron-left" />
        </button>
        <button
          type="button"
          class="lightbox-button lightbox-next"
          aria-label="Next image"
          @click="step(1)"
        >
          <v-icon icon="mdi-chevron-right" />
        </button>
      </template>
    </dialog>
  </section>
</template>

<style scoped>
.gallery-grid {
  columns: 3 280px;
  column-gap: var(--rr-space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}

.gallery-item {
  break-inside: avoid;
  margin-bottom: var(--rr-space-4);
}

.gallery-button {
  display: block;
  width: 100%;
  padding: 0;
  border: 1px solid var(--rr-rule);
  background: var(--rr-raised);
  cursor: zoom-in;
  overflow: hidden;
}

.gallery-button img {
  display: block;
  width: 100%;
  height: auto;
  transition: transform 400ms var(--rr-ease);
}

.gallery-button:hover img {
  transform: scale(1.02);
}

.gallery-button:focus-visible {
  outline: 2px solid var(--rr-accent);
  outline-offset: 2px;
}

.gallery-caption {
  margin-top: 6px;
  font-size: 0.875rem;
  color: var(--rr-muted);
}

.lightbox {
  width: 100vw;
  max-width: 100vw;
  height: 100dvh;
  max-height: 100dvh;
  margin: 0;
  padding: var(--rr-space-8) var(--rr-space-16);
  border: 0;
  background: color-mix(in srgb, #000 92%, transparent);
  color: #fff;
}

.lightbox[open] {
  display: grid;
  place-items: center;
}

.lightbox::backdrop {
  background: transparent;
}

.lightbox-figure {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--rr-space-3);
  max-width: 100%;
  max-height: 100%;
  margin: 0;
}

.lightbox-figure img {
  max-width: 100%;
  max-height: calc(100dvh - 140px);
  object-fit: contain;
}

.lightbox-caption {
  display: flex;
  gap: var(--rr-space-3);
  align-items: baseline;
  font-size: 0.9375rem;
  color: rgb(255 255 255 / 85%);
}

.lightbox-count {
  font-size: 0.75rem;
  color: rgb(255 255 255 / 60%);
}

.lightbox-button {
  position: absolute;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid rgb(255 255 255 / 20%);
  border-radius: 50%;
  background: rgb(0 0 0 / 40%);
  color: #fff;
  cursor: pointer;
}

.lightbox-button:hover,
.lightbox-button:focus-visible {
  border-color: rgb(255 255 255 / 60%);
  outline: none;
}

.lightbox-close {
  top: var(--rr-space-4);
  right: var(--rr-space-4);
}

.lightbox-prev,
.lightbox-next {
  top: 50%;
  transform: translateY(-50%);
}

.lightbox-prev {
  left: var(--rr-space-4);
}

.lightbox-next {
  right: var(--rr-space-4);
}

@media (max-width: 640px) {
  .lightbox {
    padding: var(--rr-space-16) var(--rr-space-2);
  }

  .lightbox-prev,
  .lightbox-next {
    top: auto;
    bottom: var(--rr-space-4);
    transform: none;
  }
}
</style>
