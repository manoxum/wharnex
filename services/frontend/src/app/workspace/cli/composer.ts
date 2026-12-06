import { submitCliComposerMessage } from '../../../lib/engine'
import { observeCliActivity } from '../../../lib/engine/activity'
import { api } from '../../../lib/transport'
import { desktopBridge } from '../../../lib/desktop'

type Input = Omit<Parameters<typeof submitCliComposerMessage>[0],
  'saveAttachment' | 'persistAttachments' | 'writeTerminal' | 'knownProjects' | 'projectTasks' | 'observe'>

/** Compose the human CLI submission with project transport and durable attachments. */
export function submitWorkspaceCliPrompt(input: Input) {
  const sessionId = input.session.id
  return submitCliComposerMessage({
    ...input,
    trackWork: true,
    observe: observeCliActivity,
    saveAttachment: async (chatId, file) => (await api.cliAttachment(sessionId, chatId, file)).path,
    persistAttachments: async (cacheKey, messageId, attachments) => {
      const bridge = desktopBridge()
      if (!bridge) throw new Error('Desktop indisponível para guardar os anexos do histórico.')
      return (await bridge.attachments.persist({ cacheKey, messageId, attachments })).attachments
    },
    writeTerminal: (terminalId, data) => api.terminalInput(sessionId, terminalId, data),
    knownProjects: async () => (await api.knownProjects(sessionId)).projects || [],
    projectTasks: async () => (await api.projectTodos(sessionId)).todos || [],
  })
}
