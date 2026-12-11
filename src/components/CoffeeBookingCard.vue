<script setup lang="ts">
withDefaults(defineProps<{
  href?: string
  label?: string
  displayUrl?: string
}>(), {
  href: 'https://cal.com/yiming-mason-chen/coffee-chat',
  label: 'Schedule a coffee chat',
  displayUrl: 'cal.com/yiming-mason-chen',
})
</script>

<template>
  <div my-7>
    <a
      :href="href"
      target="_blank"
      rel="noopener noreferrer"
      class="coffee-link flex items-baseline justify-between gap-4 no-underline! py-1.5"
    >
      <span class="coffee-link-label font-serif text-[1.22em] sm:text-[1.32em] font-medium leading-snug inline-flex items-baseline gap-1.5">
        <span>{{ label }}</span>
        <span i-carbon-arrow-up-right class="coffee-link-arrow text-[0.72em] self-center" aria-hidden="true" />
      </span>
      <span class="hidden sm:inline coffee-link-url text-xs font-mono shrink-0">
        {{ displayUrl }}
      </span>
    </a>
  </div>
</template>

<style scoped>
.coffee-link {
  color: var(--fg);
}

.coffee-link:hover {
  color: var(--fg);
}

.coffee-link-label {
  color: var(--fg-deeper);
  border-bottom: 1.5px solid var(--link-underline);
  padding-bottom: 2px;
  transition:
    color 0.2s ease,
    border-color 0.2s ease;
}

.coffee-link:hover .coffee-link-label {
  color: var(--link-accent);
  border-bottom-color: var(--link-accent);
}

.coffee-link-arrow {
  opacity: 0.65;
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.coffee-link:hover .coffee-link-arrow {
  opacity: 1;
}

@media (prefers-reduced-motion: no-preference) {
  .coffee-link:hover .coffee-link-arrow {
    transform: translate(2px, -2px);
  }
}

.coffee-link-url {
  color: var(--fg-light);
  opacity: 0.75;
  transition: opacity 0.2s ease;
}

.coffee-link:hover .coffee-link-url {
  opacity: 1;
}
</style>
