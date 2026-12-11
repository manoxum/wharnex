/** The backend stages the file; Desktop independently verifies its canonical owner. */
export function isRegistryPath(filePath: string, chatId: string, fileName: string) {
  const normalized = filePath.replaceAll('\\', '/')
  if (!normalized.startsWith('/') && !/^[A-Za-z]:\//.test(normalized)) return false
  const parts = normalized.split('/')
  if (parts.some((part) => part === '.' || part === '..')) return false
  return parts.at(-5) === '.wharnex' && !!parts.at(-4) && parts.at(-3) === 'cli-attachments' && parts.at(-2) === chatId && parts.at(-1) === fileName
}
