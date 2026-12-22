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

export const initial = {
  theme: 'system',
  palette: 'Grove',
  font: 'Georgia, serif',
  size: 18,
  width: 720,
  spacing: 1.62,
  toolbar: true,
  status: true,
  spell: false,
  wrap: true,
  lines: false,
  tabs: 4,
  autosave: 0,
}
export type Options = typeof initial
export function useOptions() {
  const [raw, store] = usePreference<string>('options', '')
  const [options, update] = useState<Options>(() => {
    const values = { ...initial }
    try {
      const saved = raw ? JSON.parse(raw) : null
      for (const key of Object.keys(initial) as (keyof Options)[]) {
        const value = saved
          ? saved[key]
          : JSON.parse(localStorage.getItem('glyphra.' + key) ?? 'null')
        if (typeof value === typeof initial[key])
          Object.assign(values, { [key]: value })
      }
    } catch {
      /* Defaults are always available. */
    }
    return values
  })
  return [
    options,
    (patch: Partial<Options>) => {
      const next = { ...options, ...patch }
      update(next)
      store(JSON.stringify(next))
    },
  ] as const
}
