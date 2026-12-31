<template>
  <div
    ref="scrollElement"
    class="base-container isolate overflow-auto backdrop-blur-none!"
  >
    <div
      class="table-glass pb-6"
      :class="manual ? 'min-w-max' : 'min-w-min'"
    >
      <table
        :class="['table', tableClass, manual && 'table-fixed']"
        :style="manual && width !== undefined ? { width: width + 'px' } : undefined"
      >
        <slot />
      </table>
    </div>
  </div>
</template>
<script setup lang="ts">
import { useConnectionTableLayout } from '@/composables/use-connection-table-layout'
import { ref } from 'vue'

defineProps<{ manual?: boolean; width?: number }>()
const { tableClass } = useConnectionTableLayout()
const scrollElement = ref<HTMLElement | null>(null)
defineExpose({ scrollElement })
</script>
