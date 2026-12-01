import { access, readdir } from 'node:fs/promises'
import { constants } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const executable = (file) => access(file, constants.X_OK).then(() => true, () => false)

/**
 * Finds a CLI binary. The Desktop may be launched without the shell's PATH (nvm, npm-global), so the usual
 * install locations are searched too. WHARNEX_<NAME>_BIN overrides everything.
 */
export async function resolveCliBinary(name, { env = process.env, home = os.homedir() } = {}) {
  const override = env[`WHARNEX_${name.toUpperCase()}_BIN`]
  if (override && await executable(override)) return override
  const dirs = [...String(env.PATH || '').split(path.delimiter), path.join(home, '.local', 'bin'), path.join(home, '.npm-global', 'bin'), '/usr/local/bin', '/usr/bin']
  try {
    const versions = await readdir(path.join(home, '.nvm', 'versions', 'node'))
    dirs.push(...versions.sort().reverse().map((version) => path.join(home, '.nvm', 'versions', 'node', version, 'bin')))
  } catch { /* no nvm */ }
  for (const dir of dirs.filter(Boolean)) {
    const file = path.join(dir, name)
    if (await executable(file)) return file
  }
  return undefined
}
