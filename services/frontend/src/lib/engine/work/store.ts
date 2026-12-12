import { isRegistryPath } from './registryPath'
import { playCompletionSound } from '../../attention/sound'
import { loadBaseline, saveBaseline, loadRegistry, saveRegistry } from './persistence'
import type { CliTaskRegistry } from './registry'
import type { CliBaseline } from './baseline'
import type { NativeWork, WorkScope, WorkView } from './types'
const entries = new Map<string, { value: WorkView; listeners: Set<() => void>; nativeId?: string; owner?: symbol }>()
const key = (scope: WorkScope) => `${scope.chatId}:${scope.engine}:${scope.accountId || 'default'}`
const registryKey = (scope: WorkScope) => `wharnex.cli-work-registry.v1:${key(scope)}`
const baselineKey = (scope: WorkScope) => `wharnex.cli-work-baseline.v1:${key(scope)}`
const marker = (scope: WorkScope) => `wharnex.cli-work-cycle.v1:${key(scope)}`
function entry(scope: WorkScope) {
  const id = key(scope)
  let found = entries.get(id)
  if (!found) {
    let boundary = 0
    try { const value = Number(localStorage.getItem(marker(scope))); boundary = Number.isFinite(value) && value > 0 ? value : 0 } catch { /* Ephemeral operation remains available. */ }
    const baseline = loadBaseline(baselineKey(scope))
    for (const [oldKey, old] of entries) { if (entries.size < 128) break; if (!old.listeners.size) entries.delete(oldKey) }
    found = { value: { state: 'unknown', tasks: [], summary: '', boundary, source: 'native', revision: 0, baseline, registry: loadRegistry(registryKey(scope), scope.chatId) }, listeners: new Set() }
    entries.set(id, found)
  }
  return found
}
function publish(scope: WorkScope, value: WorkView) { const current = entry(scope); current.value = value; current.listeners.forEach((listener) => listener()) }
export const readCliWork = (scope: WorkScope) => entry(scope).value
export function subscribeCliWork(scope: WorkScope, listener: () => void) {
  const current = entry(scope); current.listeners.add(listener)
  return () => { current.listeners.delete(listener) }
}
export function bindCliWork(scope: WorkScope, nativeId: string) {
  const current = entry(scope)
  current.nativeId = nativeId
}
export function receiveCliWork(scope: WorkScope, nativeId: string, native: NativeWork) {
  const current = entry(scope)
  if (current.nativeId !== nativeId) return
  const registry = current.value.registry
  // Replace the registry only when its resolved location actually changed. Every poll used to publish a fresh
  // object here, which re-ran the observer effect keyed on it and turned the 5 s poll into a continuous read loop.
  if (registry && registry.filePath !== native.registryPath && native.registryId === registry.cycleId && native.registryPath && !native.taskError && isRegistryPath(native.registryPath, scope.chatId, registry.fileName)) {
    current.value = { ...current.value, registry: { ...registry, filePath: native.registryPath } }
    saveRegistry(registryKey(scope), current.value.registry)
  }
  const at = Date.parse(native.at)
  if (current.value.registry && native.registryId && native.registryId !== current.value.registry.cycleId) return
  if (current.value.boundary && (!Number.isFinite(at) || at < current.value.boundary)) {
    if (native.taskError && native.registryId === current.value.registry?.cycleId) publish(scope, { ...current.value, error: native.taskError, revision: current.value.revision + 1 })
    else if (native.registryId === current.value.registry?.cycleId && native.registryUpdatedAt && native.registryUpdatedAt >= current.value.boundary) publish(scope, { ...current.value, tasks: native.taskError ? current.value.tasks : native.tasks, error: native.taskError, revision: current.value.revision + 1 })
    return
  }
  if (current.value.state === 'working' && native.state === 'idle' && native.completed) {
    playCompletionSound(`cli:${key(scope)}:${current.value.boundary}:${native.at}`, native.at)
  }
  current.owner = undefined
  publish(scope, { ...current.value, native, state: native.state, tasks: native.taskError ? current.value.tasks : native.tasks, summary: native.summary,
    error: native.taskError, source: 'native', revision: current.value.revision + 1 })
}
export function failCliWork(scope: WorkScope, nativeId: string, error: string) {
  const current = entry(scope)
  if (current.nativeId === nativeId) publish(scope, { ...current.value, error, revision: current.value.revision + 1 })
}
/** Clear only a completed cycle, before dispatch; a failed send restores the previous view. */
export function beginCliWorkRequest(scope: WorkScope, now = Date.now()) {
  const previous = readCliWork(scope)
  const fresh = previous.state === 'idle' && previous.native?.completed === true
  const token = Symbol('submission')
  entry(scope).owner = token
  const revision = previous.revision + 1
  const value: WorkView = { ...previous, state: 'working', source: 'operator', boundary: now, error: undefined,
    ...(fresh ? { tasks: [], summary: '', baseline: undefined, registry: undefined } : {}), revision }
  publish(scope, value)
  if (fresh) { saveBaseline(baselineKey(scope)); saveRegistry(registryKey(scope)) }
  try { localStorage.setItem(marker(scope), String(now)) } catch { /* Native history remains authoritative. */ }
  return { fresh, rollback: () => {
    if (entry(scope).owner !== token) return
    entry(scope).owner = undefined
    publish(scope, previous)
    saveBaseline(baselineKey(scope), previous.baseline)
    saveRegistry(registryKey(scope), previous.registry)
    try { localStorage.setItem(marker(scope), String(previous.boundary)) } catch { /* In-memory rollback is sufficient. */ }
  } }
}

export function setCliBaseline(scope: WorkScope, baseline: CliBaseline) {
  const current = readCliWork(scope)
  saveBaseline(baselineKey(scope), baseline)
  publish(scope, { ...current, baseline, revision: current.revision + 1 })
}

export function setCliRegistry(scope: WorkScope, registry: CliTaskRegistry) {
  const current = readCliWork(scope)
  saveRegistry(registryKey(scope), registry)
  publish(scope, { ...current, registry, revision: current.revision + 1 })
}
