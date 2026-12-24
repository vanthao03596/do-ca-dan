const STORAGE_KEY = 'do-ca-dan:settings'

export interface Settings { sound: boolean; vibration: boolean }

/** Both are on unless the player switched them off. */
export function loadSettings(storage: Pick<Storage, 'getItem'> | null): Settings {
  let data: unknown
  try {
    data = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null')
  } catch {
    data = null
  }
  const { sound, vibration } = (data ?? {}) as Record<string, unknown>
  return { sound: sound !== false, vibration: vibration !== false }
}

export function saveSettings(storage: Pick<Storage, 'setItem'> | null, settings: Settings): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage is full or blocked: the choice then lasts until the page closes.
  }
}
