import { execFile } from 'node:child_process'

const number = '([-+]?\\d*\\.?\\d+(?:e[-+]?\\d+)?)'
const tuple = new RegExp(`^\\(\\s*<{1,2}\\(\\s*${number}\\s*,\\s*${number}\\s*,\\s*${number}\\s*\\)>{1,2}\\s*,\\s*\\)$`, 'i')
export function portalAccentColor(output) {
  if (typeof output !== 'string' || output.length > 1024) return undefined
  const match = tuple.exec(output.trim())
  if (!match) return undefined
  const channels = match.slice(1).map(Number)
  if (channels.some(value => !Number.isFinite(value) || value < 0 || value > 1)) return undefined
  return `#${channels.map(value => Math.round(value * 255).toString(16).padStart(2, '0')).join('')}`
}

// Fixed read-only portal request; no shell, arbitrary DBus method or renderer input.
export function readLinuxAccent(run = execFile) {
  return new Promise(resolve => {
    run('gdbus', ['call', '--session', '--dest', 'org.freedesktop.portal.Desktop',
      '--object-path', '/org/freedesktop/portal/desktop', '--method',
      'org.freedesktop.portal.Settings.Read', 'org.freedesktop.appearance', 'accent-color'],
    { timeout: 1500, maxBuffer: 4096, windowsHide: true }, (error, stdout) => resolve(error ? undefined : portalAccentColor(stdout)))
  })
}
