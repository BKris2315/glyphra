import { useState } from 'react'

export function usePreference<T extends string | boolean | number>(
  key: string,
  initial: T,
) {
  const name = 'glyphra.' + key
  const [value, set] = useState<T>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(name) ?? 'null')
      return typeof stored === typeof initial ? stored : initial
    } catch {
      return initial
    }
  })
  return [
    value,
    (next: T) => {
      set(next)
      try {
        localStorage.setItem(name, JSON.stringify(next))
      } catch {
        /* Session only when storage is disabled. */
      }
    },
  ] as const
}
