import { newWorkspaceChat } from '../../chat/history/workspaceMemory'
import type { AttentionItem } from './attentionCenter'

export const nativeChatFixture = { ...newWorkspaceChat('session', 'Segundo chat', 'background'), engine: 'codex' as const }
export const completionItemFixture = (): AttentionItem => ({
  id: 'background:task-completed:request', chatId: 'background', chatTitle: 'Segundo chat', requestId: 'request',
  title: 'Tarefa concluída', detail: 'Consulte o resultado.', tone: 'success', kind: 'task-completed', occurredAt: '2026-10-15T10:00:01Z',
})
