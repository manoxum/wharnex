const STORAGE_KEY = 'whx.project-open.remembered-choice.v1'

/** true = replace the current window, false = open in a new window, undefined = keep asking. */
export function readRememberedProjectOpen(): boolean | undefined {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)
    return value === 'replace' ? true : value === 'new' ? false : undefined
  } catch { return undefined }
}

export function rememberProjectOpen(replaceCurrent: boolean | undefined) {
  try {
    if (replaceCurrent === undefined) window.localStorage.removeItem(STORAGE_KEY)
    else window.localStorage.setItem(STORAGE_KEY, replaceCurrent ? 'replace' : 'new')
  } catch { /* preference is best effort */ }
}
