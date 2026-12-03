import type { CliEngine } from '../contracts'

/** Named CLI account profiles. Only labels live here: credentials stay in each profile's own home directory. */
export type CliAccountProfile = { id: string; label: string; isDefault?: boolean }
const key = (engine: CliEngine) => `wharnex.${engine}.accounts.v1`
const DEFAULT: CliAccountProfile = { id: 'default', label: 'Predefinida' }
const MAX = 8

export function loadCliAccounts(engine: CliEngine, storage: Pick<Storage, 'getItem'> = localStorage): CliAccountProfile[] {
  try {
    const parsed = JSON.parse(storage.getItem(key(engine)) || '[]')
    const extra = (Array.isArray(parsed) ? parsed : []).filter((item): item is CliAccountProfile =>
      /^account-[a-f0-9-]{36}$/.test(item?.id) && typeof item?.label === 'string' && item.label.length > 0 && item.label.length <= 80)
    const label = storage.getItem(`${key(engine)}.default-label`)
    return [label && label.length <= 80 ? { ...DEFAULT, label } : DEFAULT, ...extra.slice(0, MAX - 1)]
  } catch { return [DEFAULT] }
}

/** Renaming preserves the runtime account identity and its credential directory. */
export function renameCliAccount(engine: CliEngine, accountId: string, label: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): CliAccountProfile[] {
  const clean = label.trim()
  const current = loadCliAccounts(engine, storage)
  if (!clean || clean.length > 80 || [...clean].some((char) => char.charCodeAt(0) < 32)) throw new Error('Nome de conta inválido.')
  if (!current.some((account) => account.id === accountId)) throw new Error('Conta não encontrada.')
  if (accountId === 'default') storage.setItem(`${key(engine)}.default-label`, clean)
  else storage.setItem(key(engine), JSON.stringify(current.slice(1).map((account) => account.id === accountId ? { ...account, label: clean } : account)))
  return loadCliAccounts(engine, storage)
}

export function addCliAccount(engine: CliEngine, label: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): CliAccountProfile[] {
  const clean = label.trim()
  const current = loadCliAccounts(engine, storage)
  if (!clean || clean.length > 80 || [...clean].some((char) => char.charCodeAt(0) < 32) || current.length >= MAX) throw new Error('Nome de conta inválido ou limite de contas atingido.')
  const next = [...current, { id: `account-${crypto.randomUUID()}`, label: clean }]
  storage.setItem(key(engine), JSON.stringify(next.slice(1)))
  return next
}

/** Forgets a profile label. Its credentials directory is the CLI's own and is left untouched. */
export function removeCliAccount(engine: CliEngine, accountId: string, storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): CliAccountProfile[] {
  if (accountId === 'default') return loadCliAccounts(engine, storage)
  let forgotten: string[] = []
  try { forgotten = JSON.parse(storage.getItem(`${key(engine)}.removed`) || '[]') } catch { /* Older cache. */ }
  storage.setItem(`${key(engine)}.removed`, JSON.stringify([...new Set([...forgotten, accountId])]))
  const next = loadCliAccounts(engine, storage).filter((item) => item.id !== accountId)
  storage.setItem(key(engine), JSON.stringify(next.slice(1)))
  return next
}

/** Adds profiles found on disk (created before, or elsewhere) that have no label yet. */
export function adoptCliAccounts(engine: CliEngine, ids: string[], storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): CliAccountProfile[] {
  const current = loadCliAccounts(engine, storage)
  const known = new Set(current.map((item) => item.id))
  let forgotten: string[] = []
  try { forgotten = JSON.parse(storage.getItem(`${key(engine)}.removed`) || '[]') } catch { /* Older caches have no removals. */ }
  const added = ids.filter((id) => /^account-[a-f0-9-]{36}$/.test(id) && !known.has(id) && !forgotten.includes(id)).slice(0, MAX - current.length)
    .map((id) => ({ id, label: `Conta ${id.slice(8, 16)}` }))
  if (!added.length) return current
  const next = [...current, ...added]
  storage.setItem(key(engine), JSON.stringify(next.slice(1)))
  return next
}
