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
      class="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <div class="bg-base-100 overlay-glass md:bg-base-100/50 shrink-0 shadow-xs backdrop-blur-xl">
        <div class="flex flex-wrap items-center gap-2 p-2">
          <div
            class="grid min-w-0 flex-1 grid-cols-2 gap-2 max-md:w-full max-md:basis-full md:flex md:flex-none"
          >
            <SelectInput
              v-model="protocolFilter"
              class="select-sm min-w-0 flex-1 md:w-36"
              :aria-label="t('flowProtocol')"
              :options="protocolOptions"
              data-kernel-filter="protocol"
            />
            <SelectInput
              v-model="natFilter"
              class="select-sm min-w-0 flex-1 md:w-32"
              aria-label="NAT"
              :options="natOptions"
              data-kernel-filter="nat"
            />
            <SelectInput
              v-model="stateFilter"
              class="select-sm min-w-0 flex-1 md:w-40"
              :aria-label="t('flowState')"
              :options="stateOptions"
              data-kernel-filter="state"
            />
            <SelectInput
              v-model="networkFilter"
              class="select-sm min-w-0 flex-1 md:w-36"
              :aria-label="t('flowNetwork')"
              :options="networkOptions"
              data-kernel-filter="network"
            />
          </div>
          <div class="relative min-w-0 flex-1 md:max-w-80">
            <FunnelIcon
              class="pointer-events-none absolute top-1/2 left-2 z-20 size-3.5 -translate-y-1/2 opacity-50"
            />
            <TextInput
              v-model="search"
              class="w-full pl-7"
              :placeholder="t('search') + ' | Regex'"
              clearable
              data-kernel-search
            />
          </div>
          <button
            class="btn btn-circle btn-sm"
            :aria-label="t('reset')"
            :title="t('reset')"
            :disabled="!hasFilters"
            data-kernel-reset
            @click="resetFilters"
          >
            <XMarkIcon class="size-4" />
          </button>
        </div>
      </div>
      <div
        class="flex min-h-0 min-w-0 flex-1 flex-col p-3"
        :class="{ 'overflow-y-auto text-sm': isConnectionCard }"
        :style="{ paddingBottom: (isConnectionCard ? paddingBottom : 0) + 12 + 'px' }"
      >
        <div
          v-if="message || !rows.length"
          role="status"
          class="base-container p-4 text-center text-sm"
        >
          {{ message || t('noData') }}
        </div>
        <div
          v-else-if="!isConnectionCard"
          class="base-container isolate min-h-0 flex-1 overflow-auto backdrop-blur-none!"
          data-kernel-table-container
        >
          <div class="table-glass min-w-min pb-6">
            <table
              :class="['table', tableSize === TABLE_SIZE.LARGE ? 'table-sm' : 'table-xs']"
              data-kernel-table
            >
              <thead
                class="bg-base-100 border-base-300/60 sticky top-0 z-30 border-b backdrop-blur-none!"
              >
                <tr>
                  <th scope="col">{{ t('flowProtocol') }}</th>
                  <th scope="col">NAT</th>
                  <th scope="col">{{ t('flowConnection') }}</th>
                  <th
                    v-for="label in labels"
                    :key="label"
                    scope="col"
                  >
                    {{ t(label) }}
                  </th>
                </tr>
              </thead>
              <tbody v-if="!filteredRows.length">
                <tr>
                  <td
                    colspan="6"
                    class="text-base-content/50 h-90"
                  >
                    <div
                      role="status"
                      class="flex h-full flex-col items-center justify-center gap-3 px-6 text-center"
                    >
                      <CircleStackIcon class="size-10 opacity-60" />
                      <div class="text-base">{{ t('noData') }}</div>
                    </div>
                  </td>
                </tr>
              </tbody>
              <tbody
                v-for="(row, index) in filteredRows"
                :key="index"
                class="group"
                data-kernel-flow
              >
                <tr
                  v-for="name in directions"
                  :key="name"
                  :class="index % 2 === 0 && 'table-row-stripe'"
                  :style="{ height: (tableSize === TABLE_SIZE.LARGE ? 40 : 36) + 'px' }"
                  class="group-hover:bg-(--table-hover)!"
                >
                  <template v-if="name === 'original'">
                    <td
                      rowspan="2"
                      class="text-sm whitespace-nowrap"
                    >
                      <div class="flex items-center gap-1.5">
                        <HighlightText
                          :text="row.protocol.toUpperCase()"
                          :filter="search"
                        />
                        <span
                          v-if="networkLabel(row)"
                          class="badge badge-sm badge-soft"
                          data-flow-network
                          >{{ networkLabel(row) }}</span
                        >
                      </div>
                      <div
                        v-if="row.zone"
                        class="text-base-content/50 text-xs"
                      >
                        {{ t('flowZone') }} {{ row.zone }}
                      </div>
                      <div
                        v-if="showState(row)"
                        class="text-xs"
                      >
                        <HighlightText
                          :text="row.state"
                          :filter="search"
                        />
                      </div>
                    </td>
                    <td
                      rowspan="2"
                      class="text-sm whitespace-nowrap"
                    >
                      <HighlightText
                        :text="nat(row)"
                        :filter="search"
                      />
                    </td>
                    <td
                      rowspan="2"
                      class="py-0! text-sm whitespace-nowrap"
                    >
                      <KernelFlowEndpoints
                        class="min-w-80"
                        data-kernel-endpoints
                        :style="{ height: (tableSize === TABLE_SIZE.LARGE ? 80 : 72) + 'px' }"
                        :original="row.original"
                        :reply="row.reply"
                        :filter="search"
                      />
                    </td>
                  </template>
                  <td
                    v-for="(value, i) in counters(row[name])"
                    :key="i"
                    class="min-w-20 text-sm whitespace-nowrap"
                  >
                    {{ value }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
        <div
          v-else-if="!filteredRows.length"
          role="status"
          class="base-container p-4 text-center"
        >
          {{ t('noData') }}
        </div>
        <template v-else>
          <article
            v-for="(row, index) in filteredRows"
            :key="index"
            class="base-container mb-2 shrink-0 p-3"
            data-kernel-flow
          >
            <div class="flex flex-wrap items-center gap-2">
              <strong
                ><HighlightText
                  :text="row.protocol.toUpperCase()"
                  :filter="search"
              /></strong>
              <span
                v-if="networkLabel(row)"
                class="badge badge-sm badge-soft"
                data-flow-network
                >{{ networkLabel(row) }}</span
              >
              <span
                v-if="showState(row)"
                class="badge badge-sm badge-soft"
                ><HighlightText
                  :text="row.state"
                  :filter="search"
              /></span>
              <span
                v-if="nat(row)"
                class="badge badge-sm badge-soft badge-primary"
                ><HighlightText
                  :text="nat(row)"
                  :filter="search"
              /></span>
              <span
                v-if="row.zone"
                class="text-base-content/55 ml-auto text-xs"
                >{{ t('flowZone') }} {{ row.zone }}</span
              >
            </div>
            <KernelFlowEndpoints
              class="mt-3 min-h-12 wrap-anywhere"
              :original="row.original"
              :reply="row.reply"
              :filter="search"
              data-kernel-endpoints
            />
            <div class="mt-2 grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-x-2 gap-y-1">
              <span />
              <span
                v-for="label in labels"
                :key="label"
                class="text-base-content/55 text-xs"
              >
                {{ t(label) }}
              </span>
              <template
                v-for="name in directions"
                :key="name"
              >
                <span
                  class="text-base-content/60"
                  :title="t(name)"
                >
                  <component
                    :is="name === 'original' ? ArrowRightIcon : ArrowLeftIcon"
                    class="size-4"
                    :aria-label="t(name)"
                  />
                </span>
                <span
                  v-for="(value, i) in counters(row[name])"
                  :key="i"
                  >{{ value }}</span
                >
              </template>
            </div>
          </article>
        </template>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { usePaddingForViews } from '@/composables/use-padding-for-views'
import { isConnectionCard, tableSize } from '@/store/settings'
import { TABLE_SIZE } from '@/constant'
import TextInput from '@/components/common/TextInput.vue'
import SelectInput from '@/components/common/SelectInput.vue'
import HighlightText from '@/components/common/HighlightText.vue'
import KernelFlowEndpoints from '@/components/connections/KernelFlowEndpoints.vue'
import { toSearchRegex } from '@/helper/search'
import * as ipaddr from 'ipaddr.js'
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleStackIcon,
  FunnelIcon,
  XMarkIcon,
} from '@heroicons/vue/24/outline'
import { useI18n } from 'vue-i18n'
import { prettyBytesHelper, getBackendProbeUrl, getSingboxSecret } from '@/helper/utils'
import { activeBackend } from '@/store/setup'
import { computed, ref, shallowRef, watch } from 'vue'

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
  leg.bytesPerSecond === null ? '—' : prettyBytesHelper(leg.bytesPerSecond) + '/s',
]
const rows = shallowRef<Flow[]>([])
const search = ref('')
const protocolFilter = ref<string | null>(null)
const natFilter = ref<string | null>(null)
const stateFilter = ref<string | null>(null)
const networkFilter = ref<string | null>(null)
const hasFilters = computed(() =>
  Boolean(
    search.value ||
    protocolFilter.value !== null ||
    natFilter.value !== null ||
    stateFilter.value !== null ||
    networkFilter.value !== null,
  ),
)
const resetFilters = () => {
  search.value = ''
  protocolFilter.value = null
  natFilter.value = null
  stateFilter.value = null
  networkFilter.value = null
}

const observedOptions = (
  values: string[],
  selected: string | null,
  label: (value: string) => string,
) => {
  const unique = new Set(values)
  // Keep an active filter selectable if the next snapshot no longer contains it.
  if (selected !== null) unique.add(selected)
  return [...unique].sort().map((value) => ({ value, label: label(value) }))
}
const protocolOptions = computed(() => [
  { value: null, label: t('flowProtocol') + ': ' + t('all') },
  ...observedOptions(
    rows.value.map((row) => row.protocol),
    protocolFilter.value,
    (value) => value.toUpperCase(),
  ),
])
const natOptions = computed(() => [
  { value: null, label: 'NAT: ' + t('all') },
  { value: 'dnat', label: 'DNAT' },
  { value: 'snat', label: 'SNAT' },
  { value: 'none', label: t('flowNoNat') },
])
const stateOptions = computed(() => [
  { value: null, label: t('flowState') + ': ' + t('all') },
  ...observedOptions(
    rows.value.map((row) => row.state),
    stateFilter.value,
    (value) => value || t('flowNoState'),
  ),
])
const networkOptions = computed(() => [
  { value: null, label: t('flowNetwork') + ': ' + t('all') },
  { value: 'internal', label: t('flowInternal') },
  { value: 'external', label: t('flowExternal') },
  { value: 'inbound', label: t('flowInbound') },
  { value: 'outbound', label: t('flowOutbound') },
])

const isInternalEndpoint = (endpoint: string): boolean | null => {
  // conntrack supplies netip.AddrPort strings: IPv6 addresses are bracketed.
  const host = endpoint.startsWith('[')
    ? endpoint.slice(1, endpoint.indexOf(']'))
    : endpoint.slice(0, endpoint.lastIndexOf(':'))
  try {
    // process() normalizes IPv4-mapped IPv6 addresses.
    const address = ipaddr.process(host.split('%')[0])
    const range = address.range()
    if (
      ['private', 'uniqueLocal', 'loopback', 'linkLocal', 'carrierGradeNat', 'broadcast'].includes(
        range,
      )
    ) {
      return true
    }
    // Link-local multicast stays inside the local network.
    if (address.kind() === 'ipv4') {
      return address.match(ipaddr.IPv4.parse('224.0.0.0'), 24)
    }
    return range === 'multicast' && (address.toByteArray()[1] & 15) <= 2
  } catch {
    return null
  }
}

type Network = 'internal' | 'inbound' | 'outbound' | 'external' | 'unknown'

const classifyNetwork = (row: Flow): Network => {
  // The original source is the initiator before SNAT. The reply source is the
  // actual receiver after DNAT. This accounts for translations on both sides
  // without mistaking a hairpin NAT's public address for an external endpoint.
  const source = isInternalEndpoint(row.original.src)
  const destination = isInternalEndpoint(row.reply.src)
  if (source === null || destination === null) return 'unknown'
  if (source && destination) return 'internal'
  if (!source && destination) return 'inbound'
  if (source && !destination) return 'outbound'
  return 'external'
}
const networks = computed(() => new Map(rows.value.map((row) => [row, classifyNetwork(row)])))
const networkLabel = (row: Flow) => {
  const network = networks.value.get(row)
  switch (network) {
    case 'internal':
      return t('flowInternal')
    case 'inbound':
      return t('flowInbound')
    case 'outbound':
      return t('flowOutbound')
    case 'external':
      return t('flowExternal')
    default:
      return ''
  }
}
const matchesNetwork = (row: Flow, filter: string) => {
  const network = networks.value.get(row)
  return filter === 'external'
    ? network !== 'internal' && network !== 'unknown'
    : network === filter
}

const filteredRows = computed(() => {
  const matcher = toSearchRegex(search.value)
  return rows.value.filter((row) => {
    if (protocolFilter.value !== null && row.protocol !== protocolFilter.value) return false
    if (stateFilter.value !== null && row.state !== stateFilter.value) return false
    if (natFilter.value === 'dnat' && !row.dnat) return false
    if (natFilter.value === 'snat' && !row.snat) return false
    if (natFilter.value === 'none' && (row.dnat || row.snat)) return false
    if (networkFilter.value !== null && !matchesNetwork(row, networkFilter.value)) return false
    return (
      !matcher ||
      matcher.testAny([
        row.protocol.toUpperCase(),
        row.state || t('flowNoState'),
        nat(row) || t('flowNoNat'),
        ...(row.zone ? [t('flowZone') + ' ' + row.zone] : []),
        ...directions.flatMap((name) => [
          row[name].src,
          row[name].dst,
          t(name),
          ...counters(row[name]),
        ]),
      ])
    )
  })
})
const message = ref('')
const supported = ref(false)
const kernel = ref(false)
watch(
  activeBackend,
  (backend, _, cleanup) => {
    kernel.value = false
    supported.value = false
    resetFilters()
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
