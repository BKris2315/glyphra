export const defaults = {
  'New document': 'Ctrl+N',
  'Open file': 'Ctrl+O',
  Save: 'Ctrl+S',
  'Save As': 'Ctrl+Shift+S',
  'Find and replace': 'Ctrl+F',
  Bold: 'Ctrl+B',
  Italic: 'Ctrl+I',
  'Switch layout': 'F8',
  'Focus mode': 'F9',
  Preferences: 'Ctrl+,',
  Emoji: 'Ctrl+Shift+E',
  Export: 'Ctrl+Shift+X',
  Print: 'Ctrl+P',
}
export type Action = keyof typeof defaults
export const actions = Object.keys(defaults) as Action[]

export function binding(
  event: Pick<
    KeyboardEvent,
    'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey' | 'key'
  >,
) {
  const key = event.key.toUpperCase()
  if (!/^(?:F(?:[1-9]|1[0-2])|[A-Z0-9,./;])$/.test(key)) return ''
  if (!event.ctrlKey && !event.metaKey && key.length === 1) return ''
  return [
    event.ctrlKey || event.metaKey ? 'Ctrl' : '',
    event.altKey ? 'Alt' : '',
    event.shiftKey ? 'Shift' : '',
    key,
  ]
    .filter(Boolean)
    .join('+')
}
export function readBindings(json: string) {
  const original = { ...defaults }
  try {
    const obj = { ...original, ...JSON.parse(json) }
    if (
      !actions.every((a) => typeof obj[a] === 'string' && obj[a].length <= 30)
    )
      return original
    return Object.fromEntries(
      actions.map((a) => [a, obj[a]]),
    ) as typeof defaults
  } catch {
    return original
  }
}
