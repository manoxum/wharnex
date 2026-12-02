import { spawn } from 'node:child_process'
import readline from 'node:readline'
import { resolveCliBinary } from './binaries.mjs'

const METHODS = new Set(['account/read', 'account/rateLimits/read', 'model/list'])

/** Runs one bounded, read-only request through the account's own Codex CLI process. */
export function requestCodexAppServer(home, method, params = {}, options = {}) {
  if (!METHODS.has(method)) return Promise.resolve(undefined)
  const { spawnProcess = spawn, binary, timeoutMs = 6000, env = process.env } = options
  return new Promise((resolve) => {
    let child
    let lines
    let done = false
    const finish = (result) => {
      if (done) return
      done = true
      clearTimeout(timer)
      lines?.close()
      try { child?.kill() } catch { /* already gone */ }
      resolve(result)
    }
    const timer = setTimeout(() => finish(undefined), timeoutMs)
    Promise.resolve(binary ?? resolveCliBinary('codex', { env })).then((file) => {
      if (!file) return finish(undefined)
      try {
        child = spawnProcess(file, ['app-server'], { env: { ...env, CODEX_HOME: home }, stdio: ['pipe', 'pipe', 'ignore'] })
        child.on('error', () => finish(undefined))
        child.on('exit', () => finish(undefined))
        lines = readline.createInterface({ input: child.stdout })
        lines.on('line', (line) => {
          let message
          try { message = JSON.parse(line) } catch { return }
          if (message?.id === 1) {
            if (message.error) return finish(undefined)
            send({ method: 'initialized' })
            send({ id: 2, method, params })
            return
          }
          if (message?.id === 2) finish(message.error ? undefined : message.result)
        })
        const send = (payload) => child.stdin.write(`${JSON.stringify(payload)}\n`)
        send({ id: 1, method: 'initialize', params: { clientInfo: { name: 'wharnex', title: 'Wharnex', version: '1' } } })
      } catch { finish(undefined) }
    }, () => finish(undefined))
  })
}
