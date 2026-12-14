export async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return
  } catch { /* Older or restricted clipboard implementations use the native copy event. */ }
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    if (!document.execCommand('copy')) throw new Error('Não foi possível copiar. Verifique o acesso à área de transferência.')
  } finally { textarea.remove() }
}
