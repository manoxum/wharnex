import { lazy, Suspense, useRef, useState } from 'react'
import { isCliEngine } from '../../lib/engine'
import { limitHoldFromNotice } from '../../lib/engine/holds'
import { cliAccountUsageSnapshot } from '../../lib/engine/consumption'
import type { WorkspaceChat } from '../../lib/chat/history/workspaceMemory'
import type { Session } from '../../types'

const CliTerminal = lazy(() => import('./CliTerminal').then((module) => ({ default: module.CliTerminal })))
type Resident = { key: string; chat: WorkspaceChat; session: Session; patch?: (patch: Partial<WorkspaceChat>) => void }
type Props = {
  activeChat?: WorkspaceChat; chats?: WorkspaceChat[]; session: Session; visible: boolean; sessionBound: boolean
  onChatPatch?: Resident['patch']
}
const identity = (chat: WorkspaceChat) => `${chat.id}:${chat.engine}:${chat.cliAccount || 'default'}`

/** Keep each visited CLI emulator and its stream alive; a raw PTY tail cannot reconstruct its screen. */
export function CliTerminalPool({ activeChat, chats, session, visible, sessionBound, onChatPatch }: Props) {
  const liveChats = useRef(chats)
  liveChats.current = chats || (activeChat ? [activeChat] : [])
  const [residents, setResidents] = useState<Resident[]>([])
  const retained = residents.flatMap((entry) => {
    if (entry.session.project_path !== session.project_path) return []
    const chat = chats ? chats.find((item) => item.id === entry.chat.id) : activeChat?.id === entry.chat.id ? activeChat : entry.chat
    if (!chat || !isCliEngine(chat.engine) || identity(chat) !== identity(entry.chat) || chat.sessionId !== entry.chat.sessionId) return []
    return [chat === entry.chat ? entry : { ...entry, chat }]
  })
  const activeKey = activeChat && isCliEngine(activeChat.engine) && sessionBound ? identity(activeChat) : ''
  const index = retained.findIndex((entry) => entry.key === activeKey)
  if (activeKey && activeChat && (visible || index >= 0)) {
    const current = { key: activeKey, chat: activeChat, session, patch: onChatPatch }
    if (index < 0) retained.push(current)
    else if (retained[index].chat !== activeChat || retained[index].session !== session || retained[index].patch !== onChatPatch) retained[index] = current
  }
  // Reconcile props before committing children, so switching never briefly mounts a second copy.
  if (retained.length !== residents.length || retained.some((entry, i) => entry !== residents[i])) setResidents(retained)

  return <>{retained.map((entry) => {
    const selected = visible && entry.key === activeKey
    const chat = entry.chat
    if (!isCliEngine(chat.engine)) return null
    const engine = chat.engine
    return <div key={entry.key} hidden={!selected} inert={!selected} data-cli-chat={chat.id}
      className={selected ? 'flex h-full min-h-0 w-full flex-1 flex-col' : 'hidden'}>
      <Suspense fallback={null}><CliTerminal chatId={chat.id} title={chat.title} session={entry.session} engine={chat.engine} visible={selected}
        permission={chat.cliPermission} accountId={chat.cliAccount} model={chat.cliModel} effort={chat.cliEffort} subagentModel={chat.cliSubagentModel} subagentEffort={chat.cliSubagentEffort}
        sessionId={chat.cliSessionId} sessionStarted={chat.cliSessionStarted} resumeRequired={chat.cliResumeRequired} updateRequest={chat.cliUpdateRequest} recoverRequest={chat.cliRecoverRequest} restartRequest={chat.cliRestartRequest}
        handoff={chat.cliHandoff} onHandoffConsumed={() => entry.patch?.({ cliHandoff: '' })} terminalId={chat.cliTerminalId}
        onTerminalId={(cliTerminalId) => entry.patch?.({ cliTerminalId, ...(cliTerminalId ? { cliSessionStarted: true } : {}) })}
        onReserveSession={(cliSessionId) => entry.patch?.({ cliSessionId })}
        onNativeSession={(metadata) => {
          const title = metadata.title.trim()
          if (chat.cliSessionId === metadata.session_id && chat.cliResumeRequired && (!title || title === chat.title)) return
          entry.patch?.({ cliSessionId: metadata.session_id, cliResumeRequired: true,
            ...(title ? { title, naming: { state: 'definitive', attempts: chat.naming?.attempts || 0 } } : {}),
          })
        }}
        onUsageLimit={(limit) => {
          const current = liveChats.current?.find((item) => item.id === chat.id)
          if (!current || identity(current) !== entry.key) return
          const notice = limitHoldFromNotice(limit, { ...chat, engine }, Date.now(), cliAccountUsageSnapshot(engine, chat.cliAccount || 'default').usage)
          if (notice) entry.patch?.({ cliLimitNotice: notice, cliHold: { kind: 'limit', engine, accountId: chat.cliAccount || 'default', since: Date.now(), ...notice } })
        }} onError={(message) => console.error(message)}/></Suspense>
    </div>
  })}</>
}
