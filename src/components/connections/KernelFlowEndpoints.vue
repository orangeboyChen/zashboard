<template>
  <div
    class="grid grid-cols-[minmax(0,max-content)_auto_minmax(0,max-content)] grid-rows-2 items-center justify-start gap-x-2"
  >
    <span
      class="col-start-1 row-start-1 text-right"
      :class="sameLeft && 'row-span-2'"
      data-flow-left
    >
      <HighlightText
        :text="original.src"
        :filter="filter"
      />
    </span>
    <span
      v-if="!sameLeft"
      class="col-start-1 row-start-2 text-right"
      data-flow-left
    >
      <HighlightText
        :text="reply.dst"
        :filter="filter"
      />
    </span>
    <span
      class="text-base-content/60 col-start-2 row-start-1 inline-flex"
      role="img"
      :aria-label="t('original')"
      :title="t('original')"
    >
      <ArrowRightIcon
        class="size-4"
        aria-hidden="true"
      />
    </span>
    <span
      class="text-base-content/60 col-start-2 row-start-2 inline-flex"
      role="img"
      :aria-label="t('reply')"
      :title="t('reply')"
    >
      <ArrowLeftIcon
        class="size-4"
        aria-hidden="true"
      />
    </span>
    <span
      class="col-start-3 row-start-1"
      :class="sameRight && 'row-span-2'"
      data-flow-right
    >
      <HighlightText
        :text="original.dst"
        :filter="filter"
      />
    </span>
    <span
      v-if="!sameRight"
      class="col-start-3 row-start-2"
      data-flow-right
    >
      <HighlightText
        :text="reply.src"
        :filter="filter"
      />
    </span>
  </div>
</template>
<script setup lang="ts">
import HighlightText from '@/components/common/HighlightText.vue'
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/vue/24/outline'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

type Endpoints = { src: string; dst: string }
const props = defineProps<{
  original: Endpoints
  reply: Endpoints
  filter: string
}>()
const { t } = useI18n()
// Reverse the reply's presentation so the arrows convey actual packet paths.
// Show unchanged endpoints once; NAT-altered endpoints retain both addresses.
const sameLeft = computed(() => props.original.src === props.reply.dst)
const sameRight = computed(() => props.original.dst === props.reply.src)
</script>
