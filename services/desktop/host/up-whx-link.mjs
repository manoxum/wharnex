// up-whx-link: runs the Desktop's Electron process inside its own network
// namespace (pasta/passt, unprivileged) so host interface churn never reaches
// Chromium's network-change notifier. Without it every address/link change on
// the host aborts in-flight ChatGPT requests with net::ERR_NETWORK_CHANGED.
// See adr/ADR-0072-up-whx-link-network-isolation.md.

import { execFileSync } from 'node:child_process'
import { accessSync, constants, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { UP_LINK_DNS, upLinkCommand } from './up-whx-link-process.mjs'
import { hostAccessPorts } from './up-whx-link-host-access.mjs'

export { UP_LINK_DNS, UP_LINK_ENTER_SCRIPT, UP_LINK_OUTER_SCRIPT, upLinkCommand } from './up-whx-link-process.mjs'

export const UP_LINK_PASTA = '/opt/wharnex/libexec/wharnex-up-link-pasta'
export const UP_LINK_UNSHARE = '/opt/wharness/libexec/wharnex-up-link-unshare'
const REQUIRED_TOOLS = ['pasta', 'ip', 'mount']
const PREFLIGHT_TIMEOUT_MS = 15_000
const PREFLIGHT_ATTEMPTS = 2

export function upLinkMode(env = process.env) {
  const value = String(env.WHARNESS_UP_LINK || '').trim().toLowerCase()
  if (['off', '0', 'false', 'disabled'].includes(value)) return 'off'
  if (value === 'auto') return 'auto'
  if (value === 'required') return 'required'
  return 'required'
}

// The Desktop reaches the host only through these loopback endpoints; each
// port is forwarded from the namespace loopback to the host loopback.
export function upLinkPorts(env = process.env) {
  const ports = new Set()
  for (const key of ['WHARNESS_API_URL', 'WHARNESS_FRONTEND_URL']) {
    try {
      const url = new URL(String(env[key] || ''))
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) continue
      const port = Number(url.port || (url.protocol === 'https:' ? 443 : 80))
      if (Number.isInteger(port) && port > 0 && port < 65536) ports.add(port)
    } catch { /* not a URL: nothing to forward */ }
  }
  return [...ports].sort((a, b) => a - b)
}

// Mirrors pasta's own default-interface heuristic (lowest-metric default
// route) so the onlink repair route in UP_LINK_ENTER_SCRIPT targets the same
// gateway pasta assigned to the namespace.
function defaultGateway(env) {
  try {
    const out = execFileSync('ip', ['-4', 'route', 'show', 'default'], { env, stdio: ['ignore', 'pipe', 'ignore'] }).toString()
    let best = null
    for (const line of out.split('\n')) {
      const via = line.match(/via (\S+)/)
      if (!via) continue
      const metric = Number(line.match(/metric (\d+)/)?.[1] ?? 0)
      if (!best || metric < best.metric) best = { gateway: via[1], metric }
    }
    return best?.gateway || ''
  } catch { return '' }
}

function onPath(tool, env) {
  for (const dir of String(env.PATH || '').split(path.delimiter).filter(Boolean)) {
    try { accessSync(path.join(dir, tool), constants.X_OK); return true } catch { /* keep looking */ }
  }
  return false
}

function upLinkUnshare(env, unsharePath) {
  const configured = String(env.WHARNESS_UP_LINK_UNSHARE || '').trim()
  if (configured) return configured
  // Keep the production default on UP_LINK_UNSHARE while allowing focused
  // availability checks to substitute a path that is independent of the host.
  try { accessSync(unsharePath, constants.X_OK); return unsharePath } catch { return 'unshare' }
}

function executable(command, env) {
  if (path.isAbsolute(command)) {
    try { accessSync(command, constants.X_OK); return true } catch { return false }
  }
  return onPath(command, env)
}

function defaultPreflight(plan, env) {
  const probe = upLinkCommand({ ...plan, command: 'true' })
  try {
    execFileSync(probe.command, probe.args, { env, stdio: ['ignore', 'ignore', 'pipe'], timeout: PREFLIGHT_TIMEOUT_MS })
  } catch (error) {
    const detail = String(error?.stderr || '').trim().split('\n').filter((line) => !/No routable interface for IPv6/.test(line)).pop() || ''
    throw new Error(`${error?.signal ? `signal ${error.signal}` : `exit ${error?.status ?? '?'}`}${detail ? ` (${detail})` : ''}`)
  }
}

// Decides whether the Desktop launches through the up-link. When it does, the
// Linux sandbox mode is switched to user namespaces in `env`: a setuid helper
// cannot gain privileges inside a user namespace.
export function prepareUpLink(env, { runtimeDir, platform = process.platform, preflight = defaultPreflight, uid = process.getuid?.(), gid = process.getgid?.(), unsharePath = UP_LINK_UNSHARE, pastaPath = UP_LINK_PASTA } = {}) {
  const mode = upLinkMode(env)
  if (platform !== 'linux') return { active: false, mode, reason: 'unsupported-platform' }
  if (mode !== 'required') throw new Error('up-whx-link é obrigatório no Linux; WHARNESS_UP_LINK=auto/off não é permitido.')
  const fail = (reason) => {
    const remedy = reason.startsWith('missing ') && reason.includes('pasta') ? ' (install passt; Debian/Ubuntu 24.04+: sudo apt install passt)' : ''
    throw new Error(`up-whx-link is required but unavailable: ${reason}${remedy}`)
  }
  const missing = REQUIRED_TOOLS.filter((tool) => !onPath(tool, env))
  const unshareCommand = upLinkUnshare(env, unsharePath)
  if (!executable(unshareCommand, env)) missing.push(unshareCommand)
  if (missing.length) fail(`missing ${missing.join(', ')}`)
  const pastaCommand = existsSync(pastaPath) ? pastaPath : 'pasta'
  if (!executable(pastaCommand, env)) fail(`pasta helper is not executable: ${pastaCommand}; run make up-link-host-install`)
  const gatewayPorts = upLinkPorts(env); if (!gatewayPorts.length) fail('no loopback endpoint to forward')
  const ports = [...new Set([...gatewayPorts, ...hostAccessPorts(env)])].sort((a, b) => a - b)
  mkdirSync(runtimeDir, { recursive: true })
  const resolvPath = path.join(runtimeDir, 'up-whx-link.resolv.conf')
  writeFileSync(resolvPath, `nameserver ${UP_LINK_DNS}\noptions edns0 trust-ad\n`, { mode: 0o644 })
  const gateway = defaultGateway(env)
  const plan = { active: true, mode, reason: '', ports, resolvPath, uid, gid, unshareCommand, gateway, pastaCommand }
  // The launch often follows a stack (re)start whose host network is still
  // settling, so one transient failure is retried before giving up.
  for (let attempt = 1; attempt <= PREFLIGHT_ATTEMPTS; attempt++) {
    try {
      preflight(plan, env)
      break
    } catch (error) {
      if (attempt < PREFLIGHT_ATTEMPTS) continue
      fail(`preflight failed: ${String(error?.message || error).split('\n')[0]}`)
    }
  }
  env.WHARNESS_LINUX_SANDBOX_MODE = 'userns'
  return plan
}

export function writeUpLinkState(runtimeDir, plan) {
  const state = { active: plan.active, mode: plan.mode, reason: plan.reason || '', ports: plan.ports || [], at: new Date().toISOString() }
  writeFileSync(path.join(runtimeDir, 'up-whx-link.state'), `${JSON.stringify(state)}\n`, { mode: 0o600 })
}

// Launch-time entry point: decides, records and reports the up-link.
export function startUpLink(env, runtimeDir) {
  const plan = prepareUpLink(env, { runtimeDir })
  writeUpLinkState(runtimeDir, plan)
  console.log(`[up-whx-link] ${plan.active ? `active ports=${plan.ports.join(',')}` : `inactive reason=${plan.reason}`}`)
  return plan
}

export function upLinkTarget(plan, command, args) {
  if (process.platform === 'linux' && !plan.active) throw new Error('Desktop bloqueado: up-whx-link inativo.')
  return plan.active ? upLinkCommand({ ...plan, command, args }) : { command, args }
}
