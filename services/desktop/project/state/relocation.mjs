import { lstat, readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

export async function relocatedState(base, root, owner) {
  const info = await stat(root, { bigint: true })
  const key = process.platform === 'win32'
    ? `windows:${info.dev}:${info.ino}:${info.birthtimeNs / 100n + 116444736000000000n}`
    : `unix:${info.dev}:${info.ino}:${info.birthtimeNs}`
  const entries = await readdir(base, { withFileTypes: true })
  if (entries.length > 2000) throw new Error('Demasiadas entradas de estado Wharnex.')
  let found
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const directory = path.join(base, entry.name)
    const file = path.join(directory, '.wharnex-project-inode')
    let record
    try { record = await lstat(file) } catch (error) { if (error.code === 'ENOENT') continue; throw error }
    if (!record.isFile() || record.size > 256 || await readFile(file, 'utf8') !== key) continue
    const previous = await owner(directory)
    if (previous !== root) {
      try { await lstat(previous); continue } catch (error) { if (error.code !== 'ENOENT') throw error }
    }
    if (found) throw new Error('Estado de projeto movido ambíguo.')
    found = directory
  }
  return found
}
