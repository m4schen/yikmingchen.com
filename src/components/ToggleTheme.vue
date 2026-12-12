<script setup lang='ts'>
import { toggleDark } from '~/logics'
</script>

<template>
  <button
    type="button"
    class="select-none cursor-pointer bg-transparent border-0 p-0 text-inherit flex items-center"
    title="Toggle Color Scheme"
    aria-label="Toggle Color Scheme"
    @click="toggleDark"
  >
    <div i-ri-sun-line dark:i-ri-moon-line />
  </button>
</template>
