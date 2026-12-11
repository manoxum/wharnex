import { lstat } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { relocatedState } from './relocation.mjs'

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
    try { if (await owner(candidate) === root) throw new Error('Existem dois estados para o projeto; é necessário reconciliá-los.') }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  if (await relocatedState(base, root, owner)) throw new Error('Existem dois estados para o projeto; é necessário reconciliá-los.')
  return legacy
}
