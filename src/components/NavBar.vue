<script setup lang="ts">
import { hasMarginToc } from '~/logics'

function toTop() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({
    top: 0,
    behavior: prefersReduced ? 'auto' : 'smooth',
  })
}

const { y: scroll } = useWindowScroll()
const { width: winWidth, height: winHeight } = useWindowSize()

// Hide the floating back-to-top button when the margin TOC is visible (xl >= 1280px)
const showBackToTop = computed(() => scroll.value > 300 && !(hasMarginToc.value && winWidth.value >= 1280))

const RING_R = 19
const RING_CIRC = 2 * Math.PI * RING_R

const scrollProgress = computed(() => {
  if (typeof document === 'undefined')
    return 0
  const maxScroll = document.documentElement.scrollHeight - winHeight.value
  if (maxScroll <= 0)
    return 0
  return Math.min(1, Math.max(0, scroll.value / maxScroll))
})

const ringDashOffset = computed(() => RING_CIRC * (1 - scrollProgress.value))
</script>

<template>
  <header class="header z-40">
    <RouterLink
      class="w-12 h-12 absolute xl:fixed m-5 select-none outline-none"
      to="/"
      focusable="false"
    >
      <Logo />
    </RouterLink>
    <button
      type="button"
      title="Scroll to top"
      aria-label="Scroll to top"
      class="back-to-top"
      :class="showBackToTop ? 'back-to-top-visible' : 'op0! pointer-events-none translate-y-2'"
      @click="toTop()"
    >
      <svg class="back-to-top-ring" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
        <circle class="ring-track" cx="22" cy="22" :r="RING_R" />
        <circle
          class="ring-progress"
          cx="22"
          cy="22"
          :r="RING_R"
          :stroke-dasharray="RING_CIRC"
          :stroke-dashoffset="ringDashOffset"
        />
      </svg>
      <div i-ri-arrow-up-line class="relative text-lg" />
    </button>
    <nav class="nav">
      <div class="spacer" />
      <div class="right" print:op0>
        <RouterLink to="/posts" title="Blog">
          <span class="lt-md:hidden">Blog</span>
          <div i-ri-article-line md:hidden />
        </RouterLink>
        <RouterLink to="/projects" title="Projects">
          <span class="lt-md:hidden">Projects</span>
          <div i-ri-lightbulb-line class="md:hidden" />
        </RouterLink>
        <RouterLink to="/photos" title="Photos">
          <div i-ri-camera-3-line />
        </RouterLink>
        <!-- <a href="https://bsky.app/profile/rin-chen.bsky.social" target="_blank" title="Bluesky" class="lt-md:hidden">
          <div i-ri-bluesky-line />
        </a> -->
        <a href="https://github.com/m4schen" target="_blank" title="GitHub" class="lt-md:hidden">
          <div i-uil-github-alt />
        </a>
        <a href="/feed.xml" target="_blank" title="RSS" class="lt-md:hidden">
          <div i-ri-rss-line />
        </a>
        <ToggleTheme />
      </div>
    </nav>
  </header>
</template>

<style scoped>
.header h1 {
  margin-bottom: 0;
}

.logo {
  position: absolute;
  top: 1.5rem;
  left: 1.5rem;
}

.nav {
  padding: 2rem;
  width: 100%;
  display: grid;
  grid-template-columns: auto max-content;
  box-sizing: border-box;
}

.nav > * {
  margin: auto;
}

.nav img {
  margin-bottom: 0;
}

.nav a,
.nav button {
  cursor: pointer;
  text-decoration: none;
  color: inherit;
  transition: opacity 0.2s ease;
  opacity: 0.6;
  outline: none;
}

.nav a:hover,
.nav button:hover {
  opacity: 1;
  text-decoration-color: inherit;
}

.nav .right {
  display: grid;
  grid-gap: 1.2rem;
  grid-auto-flow: column;
}

.nav .right > * {
  margin: auto;
}

.back-to-top {
  position: fixed;
  right: 1rem;
  bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
  width: 44px;
  height: 44px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--c-bg) 68%, transparent);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: inherit;
  z-index: 100;
  cursor: pointer;
  transition:
    opacity 0.25s ease,
    transform 0.25s ease,
    background-color 0.2s ease;
}

.back-to-top-visible {
  opacity: 0.72;
}

.back-to-top-visible:hover {
  opacity: 1;
  background: color-mix(in srgb, var(--c-bg) 88%, transparent);
  transform: translateY(-1px);
}

.back-to-top-ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
  pointer-events: none;
}

.back-to-top-ring .ring-track {
  fill: none;
  stroke: rgba(125, 125, 125, 0.22);
  stroke-width: 2;
}

.back-to-top-ring .ring-progress {
  fill: none;
  stroke: var(--link-accent, currentColor);
  stroke-width: 2;
  stroke-linecap: round;
}

@media print {
  .back-to-top {
    display: none;
  }
}
</style>
