import { withProfileHandler } from './native'
import { useEffect, useSyncExternalStore } from 'react'
import { desktopBridge } from '../../desktop/bridge/desktop'
import { listCliAccountsOnDisk } from '../usage'
import type { CliEngine } from '../contracts'
import { adoptCliAccounts, loadCliAccounts, renameCliAccount, removeCliAccount, type CliAccountProfile } from './registry'

const changed = 'wharnex-cli-account-labels'
const versions = new Map<CliEngine, number>()
const nextVersion = (engine: CliEngine) => { const value = (versions.get(engine) || 0) + 1; versions.set(engine, value); return value }
function cache(engine: CliEngine, profiles: CliAccountProfile[]) {
  localStorage.setItem(`wharnex.${engine}.accounts.v1`, JSON.stringify(profiles.filter(({ id }) => id !== 'default')))
  localStorage.setItem(`wharnex.${engine}.accounts.v1.default-label`, profiles.find(({ id }) => id === 'default')?.label || 'Predefinida')
  localStorage.setItem(`wharnex.${engine}.accounts.v1.preferred`, profiles.find((item) => item.isDefault)?.id || 'default')
  window.dispatchEvent(new Event(changed))
}

/** Migrate surviving browser labels once; the native registry wins across origins and windows. */
export async function refreshCliAccountProfiles(engine: CliEngine) {
  const version = nextVersion(engine)
  const operation = desktopBridge()?.cliUsage?.accountProfiles
  const profiles = await withProfileHandler('profiles', operation,
    () => operation!(engine, loadCliAccounts(engine)),
    async () => { const ids = await listCliAccountsOnDisk(engine); return adoptCliAccounts(engine, ids) })
  if (versions.get(engine) === version) cache(engine, profiles)
  return loadCliAccounts(engine)
}
export async function saveCliAccountName(engine: CliEngine, label: string, id = `account-${crypto.randomUUID()}`) {
  const clean = label.trim()
  if (!clean || clean.length > 80 || /[\p{Cc}]/u.test(clean)) throw new Error('Nome de conta inválido.')
  if (!loadCliAccounts(engine).some((item) => item.id === id) && loadCliAccounts(engine).length >= 8) throw new Error('Limite de contas atingido.')
  const version = nextVersion(engine)
  const operation = desktopBridge()?.cliUsage?.saveAccountLabel
  const profiles = await withProfileHandler('save-label', operation,
    () => operation!(engine, { id, label: clean }),
    () => {
      const key = `wharnex.${engine}.accounts.v1.removed`
      const removed: string[] = JSON.parse(localStorage.getItem(key) || '[]')
      localStorage.setItem(key, JSON.stringify(removed.filter((item) => item !== id)))
      adoptCliAccounts(engine, [id]); return renameCliAccount(engine, id, clean) })
  if (versions.get(engine) === version) cache(engine, profiles)
  return { id, profiles: loadCliAccounts(engine) }
}
export async function forgetCliAccountName(engine: CliEngine, id: string) {
  const version = nextVersion(engine)
  const operation = desktopBridge()?.cliUsage?.saveAccountLabel
  const profiles = await withProfileHandler('save-label', operation, () => operation!(engine, undefined, id), () => removeCliAccount(engine, id))
  removeCliAccount(engine, id)
  if (versions.get(engine) === version) cache(engine, profiles)
  return loadCliAccounts(engine)
}
const subscribe = (notify: () => void) => {
  window.addEventListener(changed, notify); window.addEventListener('storage', notify)
  return () => { window.removeEventListener(changed, notify); window.removeEventListener('storage', notify) }
}
export function useCliAccountProfiles(engine?: CliEngine) {
  const snapshot = () => JSON.stringify(engine ? loadCliAccounts(engine) : [])
  const value = useSyncExternalStore(subscribe, snapshot, snapshot)
  useEffect(() => { if (engine) void refreshCliAccountProfiles(engine).catch(() => {}) }, [engine])
  return JSON.parse(value) as CliAccountProfile[]
}

export function loadCliDefaultAccount(engine: CliEngine) {
  const selected = localStorage.getItem(`wharnex.${engine}.accounts.v1.preferred`) || 'default'
  return loadCliAccounts(engine).some(({ id }) => id === selected) ? selected : 'default'
}
export async function setCliDefaultAccount(engine: CliEngine, id: string) {
  if (!loadCliAccounts(engine).some((item) => item.id === id)) throw new Error('Conta não encontrada.')
  const version = nextVersion(engine)
  const operation = desktopBridge()?.cliUsage?.setDefaultAccount
  const profiles = await withProfileHandler('set-default', operation, () => operation!(engine, id),
    () => loadCliAccounts(engine).map((item) => ({ ...item, isDefault: item.id === id })))
  if (versions.get(engine) === version) cache(engine, profiles)
}
