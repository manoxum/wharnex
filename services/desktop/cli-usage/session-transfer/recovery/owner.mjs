import { requireNoWindowsWriter } from './windows-owner.mjs'
import { open, readdir, readlink } from 'node:fs/promises'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { historyRelative } from '../paths.mjs'

const defaultSocket = fileURLToPath(new URL('../../../../../.harness/bridge/terminal.sock', import.meta.url))
const unavailable = () => new Error('Não foi possível religar o terminal original. A sessão foi preservada; atualize o serviço de terminais antes de tentar novamente.')
async function readBounded(file, limit) {
  const handle = await open(file, 'r')
  try {
    const bytes = Buffer.alloc(limit + 1), { bytesRead } = await handle.read(bytes, 0, bytes.length, 0)
    if (bytesRead > limit) return
    return bytes.subarray(0, bytesRead).toString('utf8')
  } finally { await handle.close() }
}

/** Exact profile/session identity from open native handles; never command lines, environment or prose. */
export async function recoverTerminalOwner(profile, project, sessionId, { procRoot = '/proc', socketPath = defaultSocket } = {}) {
  if (process.platform === 'win32') { await requireNoWindowsWriter(); return }
  let entries
  try { entries = await readdir(procRoot) } catch { throw unavailable() }
  if (entries.length > 8192) throw unavailable()
  const owners = []
  for (const pid of entries.filter((entry) => /^[0-9]+$/.test(entry))) {
    const root = path.join(procRoot, pid)
    try {
      // A longer process name cannot be the expected CLI. Ignore it before inspecting ownership evidence.
      const name = await readBounded(path.join(root, 'comm'), 32)
      if (name?.trim() !== 'codex' || await readlink(path.join(root, 'cwd')) !== project) continue
      const fds = await readdir(path.join(root, 'fd'))
      if (fds.length > 4096) throw unavailable()
      let rollout = false, writer
      for (const fd of fds) {
        const target = await readlink(path.join(root, 'fd', fd)).catch(() => '')
        if (target === path.join(profile, 'thread-writer-locks', `${sessionId}.lock`)) {
          writer = await readBounded(path.join(root, 'fdinfo', fd), 8192)
          if (writer === undefined) throw unavailable()
        }
        if (target.endsWith(`${sessionId}.jsonl`) || target.endsWith(`${sessionId}.jsonl.zst`)) {
          try { historyRelative(profile, target); rollout = true } catch { /* Different profile. */ }
        }
      }
      if (!rollout && !writer) continue
      if (!rollout || !writer) throw unavailable()
      const parent = (await readBounded(path.join(root, 'status'), 8192))?.match(/^PPid:\s*(\d+)$/m)?.[1]
      if (!parent || Number(parent) < 2) throw unavailable()
      if (!new RegExp(`^lock:\\s+\\S+\\s+FLOCK\\s+ADVISORY\\s+WRITE\\s+${pid}\\s+`, 'm').test(writer)) throw unavailable()
      owners.push({ parent: Number(parent) })
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'EACCES' || error?.code === 'ESRCH') continue
      throw error
    }
  }
  if (!owners.length) return
  if (owners.length !== 1) throw new Error('Mais de uma instância possui esta sessão CLI. A recuperação foi suspensa para preservar a conversa.')
  const reply = await locateOwner(socketPath, project, owners[0].parent)
  if (!reply.id) throw new Error('A conversa está aberta fora do terminal gerido por este Wharnex. O processo original e o histórico foram preservados.')
  if (!/^pty_[a-zA-Z0-9_-]{1,124}$/.test(reply.id)) throw unavailable()
  return reply.id
}

function locateOwner(socketPath, project, pid) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection(socketPath)
    let data = '', settled = false
    const finish = (error, reply) => {
      if (settled) return
      settled = true; socket.destroy()
      if (error) reject(error); else resolve(reply)
    }
    socket.setTimeout(1500, () => finish(unavailable()))
    socket.once('error', () => finish(unavailable()))
    socket.once('connect', () => socket.write(JSON.stringify({ type: 'locate_cli_owner', root: project, pid }) + '\n'))
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8')
      if (data.length > 2048) { finish(unavailable()); return }
      if (!data.includes('\n')) return
      try {
        const reply = JSON.parse(data.slice(0, data.indexOf('\n')))
        finish(reply.type === 'cli_owner' ? undefined : unavailable(), reply)
      } catch { finish(unavailable()) }
    })
    socket.once('close', () => finish(unavailable()))
  })
}
