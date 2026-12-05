import { desktopBridge } from '../../desktop/bridge/desktop'

export async function copyNativeFiles(projectPath: string, paths: string[], operation: 'copy' | 'cut') {
  const native = desktopBridge()?.clipboard
  if (!native?.copyFiles) return false
  const result = await native.copyFiles({ projectPath, paths, operation })
  if (!result.ok) throw new Error('Could not place files on the system clipboard')
  return true
}
export function canRevealNativeFile() { return Boolean(desktopBridge()?.clipboard?.revealFile) }
export async function revealNativeFile(projectPath: string, path: string) {
  const native = desktopBridge()?.clipboard
  if (!native?.revealFile) throw new Error('Reopen Wharnex Desktop to enable the system file manager')
  const result = await native.revealFile({ projectPath, paths: [path] })
  if (!result.ok) throw new Error('Could not reveal the item in the system file manager')
}
