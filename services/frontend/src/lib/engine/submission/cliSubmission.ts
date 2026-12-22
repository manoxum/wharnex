import { beginCliWorkRequest, cliWorkPrompt, prepareCliWorkSubmission, ensureCliRegistry, type CliWorkRegistryRef } from '../work'
import type { ChatAttachmentInfo, ChatItem, Session } from '../../../types'
import { encodeChatAttachments } from '../../chat/attachments'
import type { WorkspaceChat } from '../../chat'
import { cliDirectiveText } from './cliDirectives'
import { sendCliAttachmentPrompt, stageCliAttachments } from './cliAttachmentPaste'
import { isCliEngine } from '../resolve'
import type { CliSubmitConfirmation } from './cliSubmitConfirmation'

type ProjectReference = { name: string; project_path: string }
type ProjectTask = { id: string; body: string }

type Submission = {
  chat: WorkspaceChat
  session: Pick<Session, 'id' | 'project_path'> & { context: { related_projects?: ProjectReference[] } }
  message: string
  attachments: File[]
  projectFiles: string[]
  currentTerminalId: (chatId: string) => string | undefined
  saveAttachment: (chatId: string, file: { name: string; mime?: string; contentBase64: string }) => Promise<string>
  persistAttachments: (chatId: string, messageId: string, files: Awaited<ReturnType<typeof encodeChatAttachments>>) => Promise<ChatAttachmentInfo[]>
  writeTerminal: (terminalId: string, data: string) => Promise<unknown>
  knownProjects: () => Promise<ProjectReference[]>
  projectTasks: () => Promise<ProjectTask[]>
  updateChat: (chatId: string, projectPath: string, patch: Partial<WorkspaceChat>) => void
  appendChatItem: (chat: WorkspaceChat, projectPath: string, item: ChatItem) => void
  setError: (message: string) => void
  onAccepted?: () => void
  trackWork?: boolean
  /** Live lifecycle of the chat's CLI; when observable, an idle CLI must be seen accepting the prompt. */
  observe?: (chatId: string) => CliSubmitConfirmation | undefined
}

/** Sends attachments through the selected CLI's native paste contract. */
export async function submitCliComposerMessage(input: Submission) {
  if (!isCliEngine(input.chat.engine)) throw new Error('Engine CLI inválido.')
  let terminalId = input.chat.cliTerminalId || ''
  for (let attempt = 0; !terminalId && attempt < 80; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 150))
    terminalId = input.currentTerminalId(input.chat.id) || ''
  }
  if (!terminalId) {
    input.setError('O terminal da CLI não ficou pronto. Tente novamente.')
    throw new Error('Terminal da CLI indisponível.')
  }

  const messageId = crypto.randomUUID()
  let persistedAttachments: ChatAttachmentInfo[] = []
  let attachments: Awaited<ReturnType<typeof stageCliAttachments>>
  try {
    const encoded = await encodeChatAttachments(input.attachments)
    // History persistence and CLI staging write independent copies; neither waits for the other.
    const [persisted, staged] = await Promise.all([
      encoded.length ? input.persistAttachments(input.chat.id, messageId, encoded) : Promise.resolve([]),
      stageCliAttachments(input.chat.engine, encoded, (file) => input.saveAttachment(input.chat.id, file)),
    ])
    persistedAttachments = persisted
    attachments = staged
  } catch (failure) {
    input.setError(`Não foi possível guardar os anexos para a CLI: ${failure instanceof Error ? failure.message : 'erro desconhecido'}`)
    throw failure
  }

  if (input.chat.cliHold) input.updateChat(input.chat.id, input.session.project_path, { cliHold: undefined })
  let sent = false
  let dispatchStarted = false
  let tracking: ReturnType<typeof beginCliWorkRequest> | undefined
  let registry: CliWorkRegistryRef | undefined
  try {
    const scope = { chatId: input.chat.id, engine: input.chat.engine, accountId: input.chat.cliAccount }
    // Directive lookups and work-tracking preparation are independent reads; run them together.
    const preparation = input.trackWork ? (async () => {
      tracking = await prepareCliWorkSubmission(scope, input.session.id, input.chat.cliSessionId)
      registry = await ensureCliRegistry(scope, input.session.project_path, input.saveAttachment)
    })() : Promise.resolve()
    const [known, tasks] = await Promise.all([
      input.knownProjects().catch(() => []),
      /@\{\[todo\]|@todo:/i.test(input.message) ? input.projectTasks().catch(() => []) : Promise.resolve([]),
      preparation,
    ])
    let imageIndex = 0
    const uploads = attachments.map(({ name, path, native }) => ({ name, path, native,
      ...(native && path ? { nativeReference: `[Image #${++imageIndex}]` } : {}),
    }))
    const text = cliDirectiveText(input.message, {
      projectPath: input.session.project_path,
      todos: tasks,
      projects: [...(input.session.context.related_projects || []).map((project) => ({ name: project.name, projectPath: project.project_path })), ...known.map((project) => ({ name: project.name, projectPath: project.project_path }))],
      uploads,
    })
    const projectPaths = input.projectFiles.map((file) => `${input.session.project_path.replace(/\/$/, '')}/${file}`)
    dispatchStarted = true
    sent = await sendCliAttachmentPrompt((data) => input.writeTerminal(terminalId, data), tracking ? cliWorkPrompt(text, tracking.fresh, registry) : text, projectPaths, attachments, input.chat.engine, input.observe?.(input.chat.id))
    if (!sent) tracking?.rollback()
  } catch (failure) {
    tracking?.rollback()
    if (dispatchStarted) {
      input.updateChat(input.chat.id, input.session.project_path, { cliRecoverRequest: Date.now() })
      input.setError('A sessão da CLI tinha terminado e está a ser retomada. Envie a mensagem novamente.')
    } else input.setError(`Não foi possível preparar as tarefas da CLI: ${failure instanceof Error ? failure.message : 'erro desconhecido'}`)
    throw failure
  }

  if (sent) input.appendChatItem(input.chat, input.session.project_path, {
    id: messageId, role: 'user', source: 'user',
    text: input.message, attachments: persistedAttachments,
    createdAt: new Date().toISOString(),
  })
  input.onAccepted?.()
}
