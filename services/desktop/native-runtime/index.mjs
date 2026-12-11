import { execFile } from 'node:child_process'
import { loadConfiguration, saveConfiguration, validateConfiguration } from './config.mjs'
import { probeRuntime } from './probe.mjs'

export function registerNativeRuntimeIPC({ ipcMain, trustedSender, env = process.env, probe = probeRuntime, run = execFile }) {
  const data = env.WHARNEX_DESK_DATA
  let cached, expires = 0, restarting
  const log = action => { try { console.info('[native-runtime] action='+action) } catch { /* Logging cannot interrupt runtime configuration. */ } }
  ipcMain.handle('wharnex:native-runtime:status', async (event, configuration) => {
    trustedSender(event)
    if (!data) return { supported:false }
    if (configuration !== undefined) return probe(validateConfiguration(configuration))
    if (!cached || Date.now() >= expires) {
      expires = Date.now()+5000
      cached = loadConfiguration(data).then(value => probe(validateConfiguration(value)))
      cached.catch(() => { cached = undefined })
    }
    return cached
  })
  ipcMain.handle('wharnex:native-runtime:save', async (event, configuration) => {
    trustedSender(event)
    if (!data) throw new Error('Native configuration requires Wharnex Desk.')
    await saveConfiguration(data,configuration)
    cached = undefined
    log('configuration-saved')
    return { ok:true, restartRequired:true }
  })
  ipcMain.handle('wharnex:native-runtime:restart', async (event) => {
    trustedSender(event)
    if (!data || !env.WHARNEX_DESK_LAUNCHER) throw new Error('Native launcher is unavailable.')
    if (!restarting) {
      log('services-restart-requested')
      restarting = new Promise((resolve,reject) => run(env.WHARNEX_DESK_LAUNCHER,['--restart'],{windowsHide:true,timeout:600000,maxBuffer:8192},error => {
        if (error) reject(new Error('Could not restart native services. Check the local launcher log.'))
        else resolve({ ok:true })
      })).finally(() => { restarting = undefined; cached = undefined })
    }
    return restarting
  })
}
