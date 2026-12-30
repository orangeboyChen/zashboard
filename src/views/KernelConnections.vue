<template>
  <div class="flex min-h-0 flex-1 flex-col">
    <div
      v-if="supported"
      class="tabs tabs-box mx-auto my-1 shrink-0"
    >
      <button
        class="tab"
        :class="{ 'tab-active': !kernel }"
        @click="kernel = false"
      >
        Proxy connections
      </button>
      <button
        class="tab"
        :class="{ 'tab-active': kernel }"
        @click="kernel = true"
      >
        Kernel connections
      </button>
    </div>
    <slot v-if="!kernel" />
    <div
      v-else
      class="min-h-0 flex-1 overflow-auto p-2 text-sm"
    >
      <div
        v-if="message"
        role="status"
      >
        {{ message }}
      </div>
      <template v-else>
        <p v-if="truncated">Partial snapshot</p>
        <p v-if="!rows.length">No TCP or UDP flows</p>
        <table class="hidden table md:table">
          <thead>
            <tr>
              <th>Protocol / zone</th>
              <th>Original →</th>
              <th>Reply →</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="(row, index) in rows"
              :key="index"
            >
              <td>{{ description(row) }}</td>
              <td
                v-for="name in directions"
                :key="name"
              >
                {{ endpoints(row[name]) }}<br />{{ counters(row[name]) }}
              </td>
            </tr>
          </tbody>
        </table>
        <article
          v-for="(row, index) in rows"
          :key="index"
          class="bg-base-200 rounded-box mb-2 p-3 wrap-anywhere md:hidden"
        >
          <strong>{{ description(row) }}</strong>
          <div
            v-for="name in directions"
            :key="name"
            class="mt-2"
          >
            <div class="capitalize opacity-70">{{ name }}</div>
            {{ endpoints(row[name]) }}<br />{{ counters(row[name]) }}
          </div>
        </article>
      </template>
    </div>
  </div>
</template>
<script setup lang="ts">
import { getBackendProbeUrl, getSingboxSecret } from '@/helper/utils'
import { activeBackend } from '@/store/setup'
import { ref, shallowRef, watch } from 'vue'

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
const description = (row: Flow) =>
  [
    row.protocol.toUpperCase(),
    row.state,
    'zone ' + row.zone,
    row.dnat && 'DNAT',
    row.snat && 'SNAT',
  ]
    .filter(Boolean)
    .join(' · ')
const endpoints = (leg: Leg) => leg.src + ' → ' + leg.dst
const counters = (leg: Leg) =>
  [
    (leg.bytes ?? '—') + ' B',
    (leg.packets ?? '—') + ' pkt',
    (leg.bytesPerSecond?.toFixed(1) ?? '—') + ' B/s',
  ].join(' · ')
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
    if (!secret || !base) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    const get = async (path: string, signal: AbortSignal) => {
      const response = await fetch(base.replace(/\/$/, '') + '/observability/v1/' + path, {
        headers: { Authorization: 'Bearer ' + secret },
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
      message.value = 'Loading…'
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
              ? 'Access denied'
              : 'Kernel connections unavailable'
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
