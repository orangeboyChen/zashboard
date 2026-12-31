import { TABLE_SIZE } from '@/constant'
import { tableSize } from '@/store/settings'
import { computed } from 'vue'

export const useConnectionTableLayout = () => ({
  rowHeight: computed(() => (tableSize.value === TABLE_SIZE.LARGE ? 40 : 36)),
  tableClass: computed(() => (tableSize.value === TABLE_SIZE.LARGE ? 'table-sm' : 'table-xs')),
})
