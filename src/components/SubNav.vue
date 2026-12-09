<script setup lang="ts">
import { useRoute } from 'vue-router'
import { englishOnly, technicalOnly } from '../logics'

const inactiveStyle = 'opacity-20 hover:opacity-50'
const activeStyle = 'opacity-100 underline'

const route = useRoute()
</script>

<template>
  <div class="prose m-auto mb-8 select-none animate-none! op100!">
    <div flex="~ gap4 wrap" mb2>
      <button flex="~ gap1" items-center op30 text-sm :aria-pressed="englishOnly" @click="englishOnly = !englishOnly">
        <div :i="englishOnly ? 'carbon-checkbox-checked' : 'carbon-checkbox'" />
        English Only
      </button>
      <button flex="~ gap1" items-center op30 text-sm :aria-pressed="technicalOnly" @click="technicalOnly = !technicalOnly">
        <div :i="technicalOnly ? 'carbon-checkbox-checked' : 'carbon-checkbox'" />
        Technical Only
      </button>
    </div>

    <div mb-0 flex="~ col gap-1 sm:row sm:gap-3 wrap" text-3xl font-serif>
      <RouterLink to="/posts" class="!no-underline" :class="route.path === '/posts' ? activeStyle : inactiveStyle">
        Blog
      </RouterLink>
      <RouterLink to="/notes" class="!no-underline" :class="route.path === '/notes' ? activeStyle : inactiveStyle">
        Notes
      </RouterLink>
    </div>
  </div>
</template>
