import { spawn } from 'node:child_process'

const portalPath = '/org/freedesktop/portal/desktop'
const signal = `${portalPath}: org.freedesktop.portal.Settings.SettingChanged ('org.freedesktop.appearance', 'accent-color', `

// Observe the fixed portal object. Only a matching signal triggers a fresh read.
export function observeLinuxAccent(onChange, start = spawn) {
  const child = start('gdbus', ['monitor', '--session', '--dest', 'org.freedesktop.portal.Desktop',
    '--object-path', portalPath], { stdio: ['ignore', 'pipe', 'ignore'] })
  let line = ''
  let truncated = false
  let stopped = false
  child.on('error', () => {})
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', chunk => {
    if (stopped) return
    const parts = chunk.split('\n')
    for (const [index, part] of parts.entries()) {
      if (line.length + part.length > 1024) truncated = true
      if (!truncated) line += part
      if (index === parts.length - 1) break
      if (!truncated && line.startsWith(signal)) onChange()
      line = ''
      truncated = false
    }
  })
  return () => {
    stopped = true
    child.kill()
  }
}
