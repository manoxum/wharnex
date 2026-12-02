import { lstat, mkdir, readdir } from 'node:fs/promises'
import path from 'node:path'

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAX_BYTES = 64 * 1024 * 1024

export async function noLinks(file, missing = false) {
  const absolute = path.resolve(file)
  let current = path.parse(absolute).root
  for (const part of absolute.slice(current.length).split(path.sep)) {
    current = path.join(current, part)
    try {
      if ((await lstat(current)).isSymbolicLink()) throw new Error('Symlink no histórico CLI.')
    } catch (error) {
      if (missing && error.code === 'ENOENT') return
      throw error
    }
  }
}

export function historyRelative(root, file) {
  const relative = path.relative(root, file)
  if (path.isAbsolute(relative) || relative.split(path.sep).includes('..') || !/^(sessions|archived_sessions)[/\\]/.test(relative)) {
    throw new Error('Histórico Codex fora do perfil selecionado.')
  }
  return relative
}

export async function prepareDirectory(directory) {
  await noLinks(directory, true)
  await mkdir(directory, { recursive: true, mode: 0o700 })
}

export async function stateFile(root) {
  await noLinks(root, true)
  let entries
  try { entries = await readdir(root) } catch (error) { if (error.code === 'ENOENT') return; throw error }
  const files = entries.filter((name) => /^state_\d+\.sqlite$/.test(name)).sort((a, b) => Number(b.match(/\d+/)[0]) - Number(a.match(/\d+/)[0]))
  if (files[0]) {
    const file = path.join(root, files[0])
    await noLinks(file)
    for (const suffix of ['-wal', '-shm', '-journal']) await noLinks(file + suffix, true)
    if (!(await lstat(file)).isFile()) throw new Error('Índice Codex inválido.')
    return file
  }
}
