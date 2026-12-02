import type { CliEngine } from '../contracts'
import { cliPromptBody, CLI_SUBMIT_DELAY_MS } from '../runtime'

type StagedAttachment = { name: string; path: string; native: boolean; paste?: string }
const imagePath = /\.(?:png|jpe?g|webp|gif|bmp|tiff?|ico|avif)$/i
const textFile = (file: DesktopUserAttachment) => file.mime?.startsWith('text/') || /\.(?:txt|md|json|ya?ml|xml|csv|log)$/i.test(file.name)
const cleanPaste = (text: string) => text.replace(/\p{Cc}/gu, (character) => character === '\n' || character === '\t' ? character : character === '\r' ? '\n' : '')

/** Stage only files that require a filesystem path; Codex receives text itself as a native paste. */
export async function stageCliAttachments(engine: CliEngine, files: DesktopUserAttachment[], save: (file: DesktopUserAttachment) => Promise<string>): Promise<StagedAttachment[]> {
  return Promise.all(files.map(async (file) => {
    if (engine === 'codex' && textFile(file)) {
      try {
        const bytes = Uint8Array.from(atob(file.contentBase64), (character) => character.charCodeAt(0))
        const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        return { name: file.name, path: '', native: true, paste: `${cleanPaste(file.name)}:\n${cleanPaste(text)}\n` }
      } catch { /* Non-UTF-8 documents remain explicit file references. */ }
    }
    const path = await save(file)
    const native = engine === 'codex' && imagePath.test(path)
    return { name: file.name, path, native, ...(native ? { paste: JSON.stringify(path) } : {}) }
  }))
}

/** Each bracketed image paste must contain just its quoted path for Codex to recognise an attachment. */
export async function sendCliAttachmentPrompt(write: (data: string) => Promise<unknown>, text: string, projectPaths: string[], attachments: StagedAttachment[], engine: CliEngine) {
  const pastes = attachments.flatMap((file) => file.paste === undefined ? [] : [file.paste])
  const references = attachments.filter((file) => !file.native).map((file) => file.path)
  for (const path of projectPaths) {
    if (engine === 'codex' && imagePath.test(path)) pastes.push(JSON.stringify(path))
    else references.push(path)
  }
  const body = cliPromptBody(text, references)
  if (!body && !pastes.length) return false
  for (const paste of pastes) await boundedWrite(write, `\x1b[200~${paste}\x1b[201~`)
  if (body) await boundedWrite(write, body)
  await new Promise((resolve) => setTimeout(resolve, CLI_SUBMIT_DELAY_MS))
  await write('\r')
  return true
}

/** Stay below the PTY's byte limit without splitting UTF-16 surrogate pairs or ending the paste. */
async function boundedWrite(write: (data: string) => Promise<unknown>, text: string) {
  let chunk = ''
  for (const character of text) {
    chunk += character
    if (chunk.length >= 16_000) { await write(chunk); chunk = '' }
  }
  if (chunk) await write(chunk)
}
