const normalize = (path: string) => path.replaceAll('\\', '/')

export const legacyRegistryPath = (projectPath: string, chatId: string, fileName: string) =>
  `${normalize(projectPath).replace(/\/$/, '')}/.harness/cli-attachments/${chatId}/${fileName}`

export const isLegacyRegistryPath = (filePath: string, projectPath: string, chatId: string, fileName: string) =>
  normalize(filePath) === legacyRegistryPath(projectPath, chatId, fileName)

/** The backend stages the file; Desktop independently verifies its canonical owner. */
export function isRegistryPath(filePath: string, chatId: string, fileName: string, projectPath?: string) {
  const normalized = normalize(filePath)
  if (!normalized.startsWith('/') && !/^[A-Za-z]:\//.test(normalized)) return false
  const parts = normalized.split('/')
  if (parts.some((part) => part === '.' || part === '..')) return false
  if (parts.at(-3) !== 'cli-attachments' || parts.at(-2) !== chatId || parts.at(-1) !== fileName) return false
  if (projectPath && isLegacyRegistryPath(normalized, projectPath, chatId, fileName)) return true
  return parts.at(-5) === '.wharnex' && !!parts.at(-4)
}
