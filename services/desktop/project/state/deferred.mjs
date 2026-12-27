import { lstat, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { relocatedState } from './relocation.mjs'

/**
 * Counterpart of backend projectstate/residual.go: only real logs/run
 * directories without pid records leave the external state authoritative.
 */
async function assertResidual(legacy) {
  const entries = await readdir(legacy, { withFileTypes: true })
  const known = entries.every((entry) => entry.isDirectory() && ['logs', 'run'].includes(entry.name))
  const records = known && entries.some((entry) => entry.name === 'run') ? await readdir(path.join(legacy, 'run')) : []
  if (known && !records.some((name) => name.endsWith('.pid'))) return
  throw new Error('Existem dois estados para o projeto; é necessário reconciliá-los.')
}

/** Read the storage generation selected by the owning Desktop lifecycle. */
export async function deferredProjectState(root, base, owner) {
  const legacy = path.join(root, '.harness')
  let info
  try { info = await lstat(legacy) } catch (error) { if (error.code === 'ENOENT') return; throw error }
  if (!info.isDirectory()) throw new Error('O estado legado tem de ser um diretório real.')
  let parent
  try { parent = await lstat(base) } catch (error) { if (error.code === 'ENOENT') return legacy; throw error }
  if (!parent.isDirectory()) throw new Error('A pasta Wharnex tem de ser real.')
  const suffix = createHash('sha256').update(root).digest('hex').slice(0, 16)
  const candidates = [path.join(base, path.basename(root)), path.join(base, `${path.basename(root)}-${suffix}`)]
  for (const candidate of candidates) {
    let recorded
    try { recorded = await owner(candidate) } catch (error) { if (error.code !== 'ENOENT') throw error }
    if (recorded === root) return assertResidual(legacy)
  }
  if (await relocatedState(base, root, owner)) return assertResidual(legacy)
  return legacy
}
