<script setup lang="ts">
import SectionHeader from "./SectionHeader.vue";

// About Me section component
const experienceYears = new Date().getFullYear() - 2016;
</script>

<template>
  <section class="rr-section about-section" data-spotlight="glow">
    <div class="rr-container">
      <SectionHeader
        index="02"
        title="About Me"
        description="My journey, philosophy, and approach to software development"
      />

      <div class="about-grid">
        <div class="about-image-col">
          <figure class="about-image">
            <v-img
              src="/profile.webp"
              alt="Portrait of Rifqi"
              :aspect-ratio="4 / 5"
              width="100%"
              cover
              class="about-photo"
            ></v-img>

            <figcaption class="about-experience">
              <span class="about-experience-number rr-mono"
                >{{ experienceYears }}+</span
              >
              <span class="about-experience-label">Years of Experience</span>
            </figcaption>
          </figure>
        </div>

        <div class="about-content">
          <h3 class="about-lede">
            Full-Stack Developer with a passion for creating impactful
            applications
          </h3>

          <p>
            I'm a software engineer with extensive experience in building modern
            web applications. My journey began with a fascination for creating
            elegant solutions to complex problems, and that passion continues to
            drive me today.
          </p>

          <p>
            I specialize in full-stack development with a focus on Vue,
            TypeScript, and Laravel. I believe in writing clean, maintainable
            code and creating intuitive user experiences that make technology
            more accessible and enjoyable for everyone.
          </p>

          <ul class="about-features" role="list">
            <li class="feature">
              <v-icon size="20" class="feature-icon">mdi-lightning-bolt</v-icon>
              <div>
                <h4>Fast Performance</h4>
                <p>Optimized applications with excellent loading times</p>
              </div>
            </li>

            <li class="feature">
              <v-icon size="20" class="feature-icon">mdi-responsive</v-icon>
              <div>
                <h4>Responsive Design</h4>
                <p>Interfaces that work beautifully on all devices</p>
              </div>
            </li>

            <li class="feature">
              <v-icon size="20" class="feature-icon">mdi-shield-check</v-icon>
              <div>
                <h4>Secure & Reliable</h4>
                <p>Applications built with security and stability in mind</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.about-grid {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  column-gap: var(--rr-space-3);
  align-items: start;
}

.about-image-col {
  grid-column: 1 / span 4;
}

.about-content {
  grid-column: 6 / span 6;
}

.about-image {
  position: relative;
  margin: 0;
  max-width: 360px;
}

.about-photo {
  border-radius: var(--rr-radius);
  border: 1px solid var(--rr-rule);
  filter: grayscale(0.25);
}

.about-experience {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-top: var(--rr-space-2);
  padding-top: var(--rr-space-2);
  border-top: 1px solid var(--rr-rule-strong);
}

.about-experience-number {
  font-size: 2rem;
  line-height: 1;
  color: var(--rr-accent);
}

.about-experience-label {
  font-size: 0.9375rem;
  color: var(--rr-muted);
}

/* Editorial measure */
.about-lede {
  font-size: clamp(1.5rem, 2.6vw, 2rem);
  font-weight: 500;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--rr-text);
  margin-bottom: var(--rr-space-4);
  max-width: 28ch;
}

.about-content > p {
  max-width: 62ch;
  font-size: 1.125rem;
  line-height: 1.75;
  color: var(--rr-muted);
  margin-bottom: var(--rr-space-3);
}

.about-features {
  list-style: none;
  padding: 0;
  margin: var(--rr-space-6) 0 0;
  border-top: 1px solid var(--rr-rule);
}

.feature {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: var(--rr-space-2);
  padding: var(--rr-space-2) 0;
  border-bottom: 1px solid var(--rr-rule);
}

.feature-icon {
  color: var(--rr-accent);
  margin-top: 2px;
}

.feature h4 {
  font-size: 1rem;
  font-weight: 600;
  color: var(--rr-text);
  margin-bottom: 2px;
}

.feature p {
  font-size: 0.9375rem;
  color: var(--rr-muted);
  margin: 0;
}

@media (max-width: 960px) {
  .about-image-col,
  .about-content {
    grid-column: 1 / -1;
  }

  .about-image-col {
    margin-bottom: var(--rr-space-6);
  }

  .about-image {
    max-width: 280px;
  }
}
</style>
