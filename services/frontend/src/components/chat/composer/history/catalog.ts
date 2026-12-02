import type { ChatItem } from '../../../../types'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { storedAttachmentFile } from '../../../../lib/project/context/projectTodoForwarding'

export type PromptDraft = {
  text: string; files: File[]; projectFiles: string[]; caret: number
  adjustment?: { planId: string; requestId: string; fileName: string; summary: string }
}
export type PromptEntry = { id: string; text: string; load: () => Promise<PromptDraft> }
type Remembered = { draft: PromptDraft; baseline: Set<string>; id?: string }
const recent = new Map<string, Remembered[]>()
const MAX_BYTES = 64 * 1024 * 1024
const humanPrompts = (items: ChatItem[]) => items.filter((item) => item.role === 'user' && (!item.source || item.source === 'user') && (!item.presentation || item.presentation === 'message'))

export function rememberPrompt(scope: string, draft: PromptDraft, items: ChatItem[]) {
  const records = recent.get(scope) || []
  records.push({ draft: { ...draft, files: [...draft.files], projectFiles: [...draft.projectFiles], adjustment: undefined }, baseline: new Set(items.map((item) => item.id)) })
  recent.delete(scope)
  recent.set(scope, records.slice(-50))
  while (recent.size > 8) recent.delete(recent.keys().next().value!)
  // File objects are held only in memory; durable attachments remain the source after eviction.
  let bytes = [...recent.values()].flat().reduce((sum, record) => sum + record.draft.files.reduce((size, file) => size + file.size, 0), 0)
  for (const [key, values] of recent) {
    while (values.length && bytes > MAX_BYTES) {
      const removed = values.shift()!
      bytes -= removed.draft.files.reduce((size, file) => size + file.size, 0)
    }
    if (!values.length) recent.delete(key)
  }
}

export function promptEntries(scope: string, items: ChatItem[]): PromptEntry[] {
  const prompts = humanPrompts(items)
  const records = recent.get(scope) || []
  const claimed = new Set(records.flatMap((record) => record.id ? [record.id] : []))
  for (const record of records) {
    if (record.id) continue
    const match = prompts.find((item) => !record.baseline.has(item.id) && !claimed.has(item.id) && item.text === record.draft.text &&
      (item.attachments || []).map((file) => `${file.name}:${file.size}`).join('|') === record.draft.files.map((file) => `${file.name}:${file.size}`).join('|'))
    if (match) { record.id = match.id; claimed.add(match.id) }
  }
  const entries = prompts.map((item): PromptEntry => ({
    id: item.id, text: item.text,
    load: async () => {
      const cached = records.find((record) => record.id === item.id)
      if (cached) return cached.draft
      const files = await Promise.all((item.attachments || []).map(async (file) => {
        try {
          const bridge = desktopBridge()
          if (!file.storageRef || !bridge?.attachments?.read) throw new Error('unavailable')
          return storedAttachmentFile(await bridge.attachments.read({ storageRef: file.storageRef }), file.mime)
        } catch { throw new Error(`Não foi possível recuperar o anexo «${file.name}». O rascunho foi preservado.`) }
      }))
      return { text: item.text, files, projectFiles: [], caret: item.text.length }
    },
  }))
  for (const [index, record] of records.entries()) {
    if (!record.id) entries.push({ id: `pending-${index}`, text: record.draft.text, load: async () => record.draft })
  }
  return entries
}
