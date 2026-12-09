import { useEffect, useState } from 'react'

export type NativeConfiguration = {
  dockerEnabled: boolean; dockerHost: string; dockerContext: string
  terminalShell: string; toolsDirectory: string; runnerImage: string
}
export type NativeStatus = {
  supported: boolean; platform?: string; configuration?: NativeConfiguration; contexts?: string[]
  docker?: { installed: boolean; available: boolean; version: string }
  terminal?: { available: boolean; shell: string; backend: string }
  codex?: { installed: boolean }; claude?: { installed: boolean }
}
export const NATIVE_RUNTIME_CHANGED = 'wharnex:native-runtime-changed'

/** Availability follows the daemon without altering the user's saved rail layout. */
export function useNativeDockerAvailable() {
  const bridge = window.wharnessDesktop?.nativeRuntime
  const [available, setAvailable] = useState(!bridge)
  useEffect(() => {
    if (!bridge) { setAvailable(true); return }
    let active = true
    let running = false
    const refresh = async () => {
      if (running) return
      running = true
      try {
        const status = await bridge.status()
        if (active) setAvailable(!status.supported || status.docker?.available === true)
      } catch { if (active) setAvailable(false) }
      finally { running = false }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 30000)
    window.addEventListener(NATIVE_RUNTIME_CHANGED, refresh)
    return () => { active = false; clearInterval(timer); window.removeEventListener(NATIVE_RUNTIME_CHANGED, refresh) }
  }, [bridge])
  return available
}
