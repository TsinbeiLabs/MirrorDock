import { computed, inject } from 'vue'

export const adminContentWidth = Symbol('adminContentWidth')

export function useCompactAdminLayout(minWideWidth) {
  const width = inject(adminContentWidth, null)
  return computed(() => width !== null && width.value < minWideWidth)
}
