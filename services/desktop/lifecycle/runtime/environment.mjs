import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { rebaseRuntimePath } from '../../project/state/location.mjs'

export function desktopRuntimeEnvironment(projectRoot, stateDir) {
  const env = { ...process.env }
  for (const key of ['WHARNESS_DESKTOP_USER_DATA_DIR', 'WHARNESS_DESKTOP_PROFILE_ROOT', 'WHARNESS_RUNTIME_DIR']) {
    if (env[key]) env[key] = rebaseRuntimePath(projectRoot, stateDir, env[key])
  }
  if (process.platform !== 'linux') return env
  if (env.WHARNESS_LINUX_SANDBOX_MODE && env.WHARNESS_ELECTRON_BINARY) return env
  const manager = path.join(projectRoot, 'scripts/electron-runtime.sh')
  const options = {
    cwd: projectRoot,
    env: { ...env, WHARNESS_ROOT: projectRoot },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  }
  env.WHARNESS_LINUX_SANDBOX_MODE = execFileSync(manager, ['mode'], options).trim()
  env.WHARNESS_ELECTRON_BINARY = execFileSync(manager, ['path'], options).trim()
  return env
}
