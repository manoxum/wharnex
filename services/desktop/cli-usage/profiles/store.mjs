import { lstat, readFile, rename, writeFile, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { noLinks, prepareDirectory } from '../session-transfer/paths.mjs'
import { listCliAccounts } from '../accounts.mjs'

const engines = ['codex', 'claude']
const idPattern = /^(default|account-[a-f0-9-]{36})$/
const fallback = (id) => id === 'default' ? 'Predefinida' : `Conta ${id.slice(8, 16)}`
let serial = Promise.resolve()
const valid = (item) => item && idPattern.test(item.id) && typeof item.label === 'string' && item.label.trim() && item.label.length <= 80 && !/[\p{Cc}]/u.test(item.label)

/** Only Wharnex-owned display names; CLI configuration/credentials are never opened. */
export function accountProfiles(request, options = {}) {
  const run = serial.then(() => update(request, options))
  serial = run.catch(() => {})
  return run
}
async function update({ engine, seed = [], profile, forget }, { home = os.homedir() }) {
  if (!engines.includes(engine) || !Array.isArray(seed) || seed.length > 8 || !seed.every(valid) || (profile && !valid(profile)) || (forget && (!idPattern.test(forget) || forget === 'default'))) throw new Error('Perfis CLI inválidos.')
  const directory = path.join(home, '.wharnex')
  const file = path.join(directory, 'cli-account-labels.json')
  await noLinks(file, true)
  const labels = { codex: {}, claude: {} }
  try {
    if ((await lstat(file)).size > 32 * 1024) throw new Error('Registo de nomes CLI demasiado grande.')
    const parsed = JSON.parse(await readFile(file, 'utf8'))
    if (parsed.schema !== 'wharnex.cli-account-labels/v1') throw new Error('Registo de nomes CLI inválido.')
    for (const cli of engines) for (const [id, label] of Object.entries(parsed.labels?.[cli] || {})) {
      if (!valid({ id, label })) throw new Error('Registo de nomes CLI inválido.')
      labels[cli][id] = label
    }
  } catch (error) { if (error.code !== 'ENOENT') throw error }
  const before = JSON.stringify(labels)
  for (const item of seed) if (!labels[engine][item.id] && item.label !== fallback(item.id)) labels[engine][item.id] = item.label
  if (profile) labels[engine][profile.id] = profile.label.trim()
  if (forget) delete labels[engine][forget]
  if (Object.keys(labels[engine]).filter((id) => id !== 'default').length > 7) throw new Error('Limite de contas atingido.')
  if (JSON.stringify(labels) !== before) {
    await prepareDirectory(directory)
    const temporary = path.join(directory, `.cli-labels-${randomUUID()}`)
    try {
      await writeFile(temporary, JSON.stringify({ schema: 'wharnex.cli-account-labels/v1', labels }), { mode: 0o600, flag: 'wx' })
      await rename(temporary, file)
    } finally { await rm(temporary, { force: true }) }
  }
  const ids = [...new Set(['default', ...Object.keys(labels[engine]), ...seed.map((item) => item.id), ...await listCliAccounts(engine, { home })])].slice(0, 8)
  return ids.map((id) => ({ id, label: labels[engine][id] || fallback(id) }))
}
