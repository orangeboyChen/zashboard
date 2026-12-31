<template>
  <div class="flex items-center gap-1">
    <slot />
    <ArrowUpCircleIcon
      v-if="sorted === 'asc'"
      class="h-4 w-4"
    />
    <ArrowDownCircleIcon
      v-if="sorted === 'desc'"
      class="h-4 w-4"
    />
    <slot name="controls" />
  </div>
</template>
<script setup lang="ts">
import { ArrowDownCircleIcon, ArrowUpCircleIcon } from '@heroicons/vue/24/outline'
import type { SortDirection } from '@tanstack/vue-table'

defineProps<{ sorted: false | SortDirection }>()
</script>
