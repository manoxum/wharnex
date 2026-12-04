import { cliHome } from './homes.mjs'
import { requestCodexAppServer } from './codex-app-server.mjs'

const CATALOG_TTL_MS = 5 * 60_000
const MISS_TTL_MS = 30_000
const MAX_MODELS = 100
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/
const CODEX_EFFORTS = new Set(['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'])
const cache = new Map()
const pending = new Map()

function supportedEfforts(value) {
  if (!Array.isArray(value)) return undefined
  const efforts = new Set()
  for (const entry of value) if (CODEX_EFFORTS.has(entry?.reasoningEffort)) efforts.add(entry.reasoningEffort)
  return [...efforts]
}

function visibleModels(result) {
  if (!Array.isArray(result?.data)) return undefined
  const seen = new Set()
  return result.data.flatMap((entry) => {
    if (!entry || entry.hidden === true) return []
    const id = typeof entry.model === 'string' && entry.model ? entry.model : entry.id
    if (typeof id !== 'string' || !MODEL_ID.test(id) || seen.has(id)) return []
    seen.add(id)
    const displayName = typeof entry.displayName === 'string' ? entry.displayName.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) : ''
    const model = { id, label: displayName || id }
    const efforts = supportedEfforts(entry.supportedReasoningEfforts)
    if (efforts !== undefined) model.supportedReasoningEfforts = efforts
    if (entry.isDefault === true) model.isDefault = true
    if (CODEX_EFFORTS.has(entry.defaultReasoningEffort)) model.defaultReasoningEffort = entry.defaultReasoningEffort
    return [model]
  }).slice(0, MAX_MODELS)
}

/** Returns the Codex CLI's visible model catalog for one isolated account home. */
export function readCodexModels(accountId, options = {}) {
  const home = cliHome('codex', accountId, options)
  const now = options.now ?? Date.now()
  const cached = cache.get(home)
  if (cached && now - cached.at < (cached.models?.length ? CATALOG_TTL_MS : MISS_TTL_MS)) return Promise.resolve(cached.models || [])
  if (pending.has(home)) return pending.get(home)
  const serverOptions = { ...options }
  delete serverOptions.now
  const request = requestCodexAppServer(home, 'model/list', { limit: MAX_MODELS }, serverOptions).then(visibleModels).then((models) => {
    cache.set(home, { at: now, models })
    return models || []
  }).finally(() => pending.delete(home))
  pending.set(home, request)
  return request
}
