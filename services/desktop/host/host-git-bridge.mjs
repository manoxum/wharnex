import { projectStateDirectory } from '../project/state/location.mjs'
import { existsSync } from 'node:fs'
import { createConnection } from 'node:net'
import { homedir } from 'node:os'
import path from 'node:path'

export async function startHostGitBridge(projectRoot, run, stateDirectory = projectStateDirectory) {
  const binaryPath = path.resolve(projectRoot, 'dist/bin/wharnex-host-pty')
  const socketPath = path.join(await stateDirectory(projectRoot), 'bridge/host-git.sock')
  if (!existsSync(binaryPath)) throw new Error(`Host Git bridge is missing: ${binaryPath}. Run make build.`)
  if (await socketConnected(socketPath)) return { child: null, socketPath }
  const child = run('hostpty', binaryPath, ['--socket', '', '--git-socket', socketPath], projectRoot, {
    // Desktop launchers may omit HOME; Git and gh still need the host user's
    // configuration directory to resolve their existing credential helpers.
    HOME: process.env.HOME || homedir(),
    HARNESS_HOST_GIT_SOCKET: socketPath,
    // A launch from a human PTY inherits this legacy daemon variable.
    HARNESS_HOST_PTY_SOCKET: '',
  })
  return { child, socketPath }
}

export async function waitForUnixSocket(socketPath, label) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const connected = await socketConnected(socketPath)
    if (connected) return
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`${label} did not become ready: ${socketPath}`)
}

function socketConnected(socketPath) {
  return new Promise((resolve) => {
    const socket = createConnection(socketPath)
    socket.setTimeout(500)
    socket.once('connect', () => { socket.end(); resolve(true) })
    socket.once('error', () => resolve(false))
    socket.once('timeout', () => { socket.destroy(); resolve(false) })
  })
}
