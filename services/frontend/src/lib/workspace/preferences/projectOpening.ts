export type ProjectOpeningPreference = 'ask' | 'replace' | 'new-window'
export type ProjectOpeningChoice = { replaceCurrent: boolean; remember: boolean }

const KEY = 'wharnex.workspace.project-opening.v1'
const LEGACY_KEY = 'whx.project-open.remembered-choice.v1'
const EVENT = 'wharnex:project-opening-preference'

export function loadProjectOpeningPreference(): ProjectOpeningPreference {
  try {
    const value = localStorage.getItem(KEY)
    if (value === 'replace' || value === 'new-window') return value
    const legacy = localStorage.getItem(LEGACY_KEY)
    return legacy === 'new' ? 'new-window' : legacy === 'replace' ? 'replace' : 'ask'
  } catch { return 'ask' }
}

export function saveProjectOpeningPreference(value: ProjectOpeningPreference) {
  try {
    if (value === 'ask') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, value)
    localStorage.removeItem(LEGACY_KEY)
  } catch { /* The current window can still use the selected behavior. */ }
  window.dispatchEvent(new CustomEvent(EVENT))
  return value
}

export function subscribeProjectOpeningPreference(listener: (value: ProjectOpeningPreference) => void) {
  const refresh = () => listener(loadProjectOpeningPreference())
  const onStorage = (event: StorageEvent) => { if (!event.key || event.key === KEY || event.key === LEGACY_KEY) refresh() }
  window.addEventListener(EVENT, refresh)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, refresh)
    window.removeEventListener('storage', onStorage)
  }
}
