import { lstat, readdir, readFile, writeFile, rename, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { zstdDecompressSync } from 'node:zlib'
import path from 'node:path'
import { historyRelative, MAX_BYTES, noLinks, prepareDirectory, UUID } from './paths.mjs'

async function bytes(file) {
  await noLinks(file)
  const info = await lstat(file)
  if (!info.isFile() || info.size > MAX_BYTES) throw new Error('Histórico Codex inválido ou superior a 64 MiB.')
  return readFile(file)
}

export async function metadata(file) {
  const raw = await bytes(file)
  const decoded = file.endsWith('.zst') ? zstdDecompressSync(raw, { maxOutputLength: MAX_BYTES }) : raw
  let line
  try { line = JSON.parse(decoded.subarray(0, decoded.indexOf(10) < 0 ? decoded.length : decoded.indexOf(10)).toString('utf8')) }
  catch { throw new Error('Metadados de sessão Codex inválidos.') }
  if (line.type !== 'session_meta' || !UUID.test(line.payload?.id)) throw new Error('Metadados de sessão Codex inválidos.')
  return line.payload
}

export async function inventory(root) {
  const files = new Map()
  let visited = 0
  const walk = async (directory) => {
    await noLinks(directory, true)
    let entries
    try { entries = await readdir(directory, { withFileTypes: true }) } catch (error) { if (error.code === 'ENOENT') return; throw error }
    for (const entry of entries) {
      if (++visited > 20_000) throw new Error('Demasiados ficheiros no histórico Codex.')
      const file = path.join(directory, entry.name)
      if (entry.isSymbolicLink()) throw new Error('Symlink no histórico CLI.')
      if (entry.isDirectory()) await walk(file)
      else {
        const match = entry.name.match(/([0-9a-f-]{36})\.jsonl(?:\.zst)?$/i)
        if (match && UUID.test(match[1]) && (!files.has(match[1]) || file.endsWith('.jsonl'))) files.set(match[1], file)
      }
    }
  }
  await walk(path.join(root, 'sessions'))
  await walk(path.join(root, 'archived_sessions'))
  return files
}

export async function legacySession(files, wanted, project) {
  let selected
  for (const file of files.values()) {
    const meta = await metadata(file)
    if (meta.cwd !== project || (wanted && meta.id !== wanted)) continue
    const updated = (await lstat(file)).mtimeMs
    if (!selected || updated > selected.updated) selected = { id: meta.id, rollout_path: file, updated }
  }
  if (!selected) throw new Error('Conversa Codex não encontrada; a conta não foi alterada.')
  const meta = await metadata(selected.rollout_path)
  if (meta.history_mode === 'paginated') throw new Error('O índice SQLite da conversa paginada não está disponível.')
  return selected
}

export async function copyLineage(source, destination, mainPath, files, expectedID) {
  const selected = new Map()
  const visit = async (file, main = false) => {
    const relative = historyRelative(source, file)
    if (selected.has(relative)) return
    if (selected.size >= 128) throw new Error('Demasiados segmentos na conversa Codex.')
    const meta = await metadata(file)
    if (main && meta.id !== expectedID) throw new Error('O índice Codex aponta para outra conversa.')
    selected.set(relative, { file, owner: meta.id })
    const ancestor = meta.history_base?.thread_id
    if (ancestor) {
      if (!UUID.test(ancestor) || !files.has(ancestor)) throw new Error('Um segmento do histórico Codex está em falta.')
      await visit(files.get(ancestor))
    }
  }
  await visit(mainPath, true)
  const contents = []
  let total = 0
  for (const [relative, item] of selected) {
    const raw = await bytes(item.file)
    total += raw.length
    if (total > MAX_BYTES) throw new Error('A conversa Codex excede 64 MiB.')
    const target = path.join(destination, relative)
    await noLinks(target, true)
    contents.push({ target, raw })
  }
  for (const { target, raw } of contents) {
    await prepareDirectory(path.dirname(target))
    const temporary = path.join(path.dirname(target), `.wharnex-transfer-${randomUUID()}`)
    try {
      await writeFile(temporary, raw, { flag: 'wx', mode: 0o600 })
      await rename(temporary, target)
    } finally { await rm(temporary, { force: true }) }
  }
  return [...new Set([...selected.values()].map((item) => item.owner))]
}
