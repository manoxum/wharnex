import os from 'node:os'
import { deferredProjectState } from './deferred.mjs'
import { relocatedState } from './relocation.mjs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { lstat, readFile, realpath } from 'node:fs/promises'

async function owner(directory) {
  const stat = await lstat(directory)
  if (!stat.isDirectory()) throw new Error('O estado do projeto tem de ser um diretório real.')
  const file = path.join(directory, '.wharnex-project')
  const info = await lstat(file)
  if (!info.isFile() || info.size > 32768) throw new Error('Identidade do estado inválida.')
  const value = await readFile(file, 'utf8')
  if (!value) throw new Error('Identidade do estado vazia.')
  return value
}

/** Read-only counterpart to backend projectstate; never trust a renderer's state path. */
export async function projectStateDirectory(project, home = os.homedir(), { deferLegacy = process.env.WHARNEX_DEFER_PROJECT_STATE_MIGRATION === '1' } = {}) {
  const root = await realpath(project)
  const base = path.join(await realpath(home), '.wharnex')
  if (deferLegacy) {
    const legacy = await deferredProjectState(root, base, owner)
    if (legacy) return legacy
  }
  if (!(await lstat(base)).isDirectory()) throw new Error('A pasta Wharnex tem de ser real.')
  const name = path.basename(root)
  let directory = path.join(base, name)
  let recorded
  try { recorded = await owner(directory) } catch (error) { if (error.code !== 'ENOENT') throw error }
  if (recorded !== root) {
    const moved = await relocatedState(base, root, owner)
    if (moved) return moved
    const suffix = createHash('sha256').update(root).digest('hex').slice(0, 16)
    directory = path.join(base, `${name}-${suffix}`)
    if (await owner(directory) !== root) throw new Error('O estado pertence a outro projeto.')
  }
  return directory
}

export { rebaseRuntimePath } from './paths.mjs'
