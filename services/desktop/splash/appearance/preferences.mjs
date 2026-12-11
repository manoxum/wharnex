import { openSync, readFileSync, closeSync, fstatSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { homedir } from 'node:os'

/** Read only the existing UI document; startup never depends on a running backend. */
export function readStartupPreferences({ root, environment = process.env, home = homedir(), stateDirectory, platform = process.platform } = {}) {
  const config = environment.XDG_CONFIG_HOME || (platform === 'win32' ? environment.APPDATA || join(home, 'AppData/Roaming') : platform === 'darwin' ? join(home, 'Library/Application Support') : join(home, '.config'))
  const directories = [stateDirectory, environment.HARNESS_STATE_FILE && dirname(environment.HARNESS_STATE_FILE), environment.WHARNESS_STATE_DIR,
    root && join(root, '.harness/state'), join(config, 'wharness')].filter(Boolean)
  for (const directory of directories) {
    let file
    try {
      file = openSync(join(directory, 'ui-preferences.json'), 'r')
      if (fstatSync(file).size > 65536) continue
      const preferences = JSON.parse(readFileSync(file, 'utf8'))
      if (preferences && typeof preferences === 'object' && !Array.isArray(preferences)) return preferences
    } catch { /* Missing or malformed preferences retain the native default. */ }
    finally { if (file !== undefined) closeSync(file) }
  }
  return {}
}
