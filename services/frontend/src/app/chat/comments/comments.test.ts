import { expect, it, vi } from 'vitest'
import { newWorkspaceChat } from '../../../lib/chat/history/workspaceMemory'
import type { Session } from '../../../types'
import { sendTaskComment } from './index'

const session: Session = { id: 'session', project_path: '/project', state: 'ready', execution_mode: 'protected', automation_mode: 'manual', created_at: '',
  context: { id: 'context', manifest: { id: 'context', project_root: '/project', sha256: '', files: [], excluded: [], text_truncated: false } } }
it('queues a comment on the chat pending plan request', async () => {
  const queueComment = vi.fn().mockResolvedValue({ queued: true })
  const chat = { ...newWorkspaceChat(session.id, 'Chat', 'chat'), pendingPlan: { requestId: 'req_pending' } } as never
  const item = await sendTaskComment({ chatgpt: { queueComment } }, session, chat, 'Inclua também o teste.', [])
  expect(queueComment).toHaveBeenCalledWith(expect.objectContaining({ requestId: 'req_pending', text: 'Inclua também o teste.' }))
  expect(item.meta).toBe('Comentário em fila para a tarefa ativa')
})
it('refuses a comment when no task is active', async () => {
  const queueComment = vi.fn()
  await expect(sendTaskComment({ chatgpt: { queueComment } }, session, newWorkspaceChat(session.id, 'Chat', 'chat'), 'Guidance', [])).rejects.toThrow(/ativa/)
  expect(queueComment).not.toHaveBeenCalled()
})
