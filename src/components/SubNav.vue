<script setup lang="ts">
import { englishOnly } from '../logics'
</script>

<template>
  <div class="subnav prose m-auto mb-5 select-none animate-none! op100!">
    <h1 class="subnav-title">
      Blog
    </h1>
    <button
      type="button"
      class="filter-toggle"
      :class="{ 'filter-active': englishOnly }"
      :aria-pressed="englishOnly"
      @click="englishOnly = !englishOnly"
    >
      <div :i="englishOnly ? 'carbon-checkbox-checked' : 'carbon-checkbox'" />
      <span>English Only</span>
    </button>
  </div>
</template>

<style scoped>
.subnav {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

@media (min-width: 640px) {
  .subnav {
    flex-direction: row;
    align-items: baseline;
    justify-content: space-between;
  }
}

.subnav-title {
  margin: 0 !important;
  font-size: 2rem;
  font-weight: 400;
  line-height: 1.2;
}

.filter-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0;
  border: 0;
  background: transparent;
  font-family: inherit;
  font-size: 0.875rem;
  color: var(--fg-light);
  opacity: 0.72;
  cursor: pointer;
  transition:
    color 0.15s ease,
    opacity 0.15s ease;
}

.filter-toggle:hover {
  color: var(--fg-deeper);
  opacity: 1;
}

.filter-toggle.filter-active {
  color: var(--link-accent);
  opacity: 1;
}
</style>
