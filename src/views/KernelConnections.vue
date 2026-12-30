<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div
      v-if="supported"
      :style="{ marginTop: (isConnectionCard ? paddingTop : 0) + 8 + 'px' }"
      class="join mx-auto mb-1 shrink-0"
    >
      <button
        class="btn btn-sm join-item"
        :class="{ 'btn-primary': !kernel }"
        @click="kernel = false"
      >
        {{ t('proxyFlows') }}
      </button>
      <button
        class="btn btn-sm join-item"
        :class="{ 'btn-primary': kernel }"
        data-kernel-tab
        @click="kernel = true"
      >
        {{ t('kernelFlows') }}
      </button>
    </div>
    <slot
      v-if="!kernel"
      :supported="supported"
    />
    <div
      v-else
      class="min-h-0 flex-1 overflow-auto p-3 text-sm tabular-nums"
      :style="{ paddingBottom: (isConnectionCard ? paddingBottom : 0) + 12 + 'px' }"
    >
      <div
        v-if="message || !rows.length"
        role="status"
        class="base-container p-4 text-center"
      >
        {{ message || t('noData') }}
      </div>
      <template v-else>
        <p v-if="truncated">{{ t('partialFlows') }}</p>
        <div
          v-if="!isConnectionCard"
          class="base-container table-glass overflow-auto"
        >
          <table class="table-sm table">
            <thead class="bg-base-100 sticky top-0">
              <tr>
                <th>{{ t('flowProtocol') }}</th>
                <th>NAT</th>
                <th>{{ t('flowDirection') }}</th>
                <th>{{ t('flowSource') }}</th>
                <th>{{ t('flowDestination') }}</th>
                <th
                  v-for="label in labels"
                  :key="label"
                  class="text-right"
                >
                  {{ t(label) }}
                </th>
              </tr>
            </thead>
            <tbody
              v-for="(row, index) in rows"
              :key="index"
              class="border-base-300 border-b"
            >
              <tr
                v-for="name in directions"
                :key="name"
              >
                <template v-if="name === 'original'">
                  <td
                    rowspan="2"
                    class="font-medium uppercase"
                  >
                    {{ row.protocol }}
                    <div
                      v-if="row.zone"
                      class="text-base-content/50 text-xs normal-case"
                    >
                      {{ t('flowZone') }} {{ row.zone }}
                    </div>
                    <span
                      v-if="showState(row)"
                      class="block text-xs normal-case"
                      >{{ row.state || '—' }}</span
                    >
                  </td>
                  <td rowspan="2">{{ nat(row) }}</td>
                </template>
                <td class="text-base-content/60">{{ t(name) }}</td>
                <td>{{ row[name].src }}</td>
                <td>{{ row[name].dst }}</td>
                <td
                  v-for="(value, i) in counters(row[name])"
                  :key="i"
                  class="text-right whitespace-nowrap"
                >
                  {{ value }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <article
          v-else
          v-for="(row, index) in rows"
          :key="index"
          class="base-container mb-2 p-3"
        >
          <div class="flex items-center gap-2">
            <strong class="uppercase">{{ row.protocol }}</strong>
            <span
              v-if="showState(row)"
              class="badge badge-sm badge-soft"
              >{{ row.state }}</span
            >
            <span
              v-if="nat(row)"
              class="badge badge-sm badge-soft badge-primary"
              >{{ nat(row) }}</span
            >
            <span
              v-if="row.zone"
              class="text-base-content/55 ml-auto text-xs"
              >{{ t('flowZone') }} {{ row.zone }}</span
            >
          </div>
          <div
            v-for="name in directions"
            :key="name"
            class="mt-3"
          >
            <div class="text-primary text-xs font-medium">{{ t(name) }}</div>
            <div class="flex items-center justify-between gap-1 py-1 wrap-anywhere">
              <span>{{ row[name].src }}</span
              ><ArrowRightIcon class="size-4 shrink-0 opacity-50" /><span class="text-right">{{
                row[name].dst
              }}</span>
            </div>
            <div class="grid grid-cols-3 gap-1">
              <div
                v-for="(value, i) in counters(row[name])"
                :key="i"
                class="flex flex-col last:text-right even:text-center"
              >
                <span class="text-base-content/55 text-xs">{{ t(labels[i]) }}</span
                >{{ value }}
              </div>
            </div>
          </div>
        </article>
      </template>
    </div>
  </div>
</template>
<script setup lang="ts">
import { usePaddingForViews } from '@/composables/use-padding-for-views'
import { isConnectionCard } from '@/store/settings'
import { ArrowRightIcon } from '@heroicons/vue/24/outline'
import { useI18n } from 'vue-i18n'
import {
  prettyBytesHelper,
  prettySpeedHelper,
  getBackendProbeUrl,
  getSingboxSecret,
} from '@/helper/utils'
import { activeBackend } from '@/store/setup'
import { ref, shallowRef, watch } from 'vue'

const { paddingTop, paddingBottom } = usePaddingForViews({ offsetTop: 0, offsetBottom: 0 })
const { t } = useI18n()
type Leg = {
  src: string
  dst: string
  bytes: string | null
  packets: string | null
  bytesPerSecond: number | null
}
type Flow = {
  protocol: string
  zone: number
  state: string
  dnat: boolean
  snat: boolean
  original: Leg
  reply: Leg
}
const directions = ['original', 'reply'] as const
const labels = ['flowBytes', 'flowPackets', 'flowRate'] as const
const nat = (row: Flow) => [row.dnat && 'DNAT', row.snat && 'SNAT'].filter(Boolean).join(' ')
const showState = (row: Flow) => row.state && row.state !== 'ESTABLISHED'
const counters = (leg: Leg) => [
  leg.bytes === null ? '—' : prettyBytesHelper(Number(leg.bytes)),
  leg.packets ?? '—',
  leg.bytesPerSecond === null ? '—' : prettySpeedHelper(leg.bytesPerSecond) + '/s',
]
const rows = shallowRef<Flow[]>([])
const message = ref('')
const supported = ref(false)
const kernel = ref(false)
const truncated = ref(false)
watch(
  activeBackend,
  (backend, _, cleanup) => {
    kernel.value = false
    supported.value = false
    if (!backend || backend.type === 'dae') return
    const secret = backend.type === 'singbox' ? getSingboxSecret(backend) : backend.password
    const base = getBackendProbeUrl(backend)
    if (!base) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    const get = async (path: string, signal: AbortSignal) => {
      const response = await fetch(base.replace(/\/$/, '') + '/observability/v1/' + path, {
        headers: secret ? { Authorization: 'Bearer ' + secret } : {},
        signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
        redirect: 'error',
        cache: 'no-store',
      })
      if (!response.ok) throw new Error(String(response.status))
      return response.json()
    }
    let interval = 5000
    async function probe() {
      try {
        const { kernel: cap } = await get('capabilities', controller.signal)
        if (controller.signal.aborted) return
        supported.value = !!(cap?.enabled && cap.allowed)
        interval = Math.max(2000, Math.min(60000, Number(cap?.intervalSeconds || 5) * 1000)) || 5000
      } catch {
        supported.value = false
      }
    }
    void probe()
    const refresh = setInterval(() => {
      if (!kernel.value) void probe()
    }, 60000)
    cleanup(() => clearInterval(refresh))
    const stop = watch(kernel, (open, _, dispose) => {
      rows.value = []
      if (!open) return
      message.value = t('flowLoading')
      const request = new AbortController()
      let timer: ReturnType<typeof setTimeout>
      dispose(() => {
        request.abort()
        clearTimeout(timer)
      })
      async function poll() {
        try {
          const data = await get('kernel', request.signal)
          if (request.signal.aborted) return
          if (!Array.isArray(data.rows)) throw new Error()
          rows.value = data.rows.slice(0, 512)
          truncated.value = data.truncated
          message.value = ''
        } catch (error) {
          if (request.signal.aborted) return
          rows.value = []
          message.value =
            error instanceof Error && ['401', '403'].includes(error.message)
              ? t('flowDenied')
              : t('flowUnavailable')
        }
        if (!request.signal.aborted) timer = setTimeout(poll, interval)
      }
      void poll()
    })
    cleanup(stop)
  },
  { immediate: true, deep: true },
)
</script>
