import { desktopBridge } from '../../desktop/bridge/desktop'
export function absoluteWorkspacePath(root: string, path: string) {
  const separator = root.includes('\\') && !root.includes('/') ? '\\' : '/'
  return `${root.replace(/[\\/]+$/, '')}${path ? separator + path.replace(/\//g, separator) : ''}`
}
export async function copyEditorText(text: string) {
  const native = desktopBridge()?.clipboard
  if (native?.writeText) { const result = await native.writeText(text); if (!result.ok) throw new Error('Could not copy to the clipboard'); return }
  if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser')
  await navigator.clipboard.writeText(text)
}
