import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ChatPanel } from '../../../chat/panel/ChatPanel'
import { chatActions, session, panelRef, typeInComposer, composerText } from '../../../chat/panel/testing/panelTestFixtures'
import { clearEphemeralComposerDrafts, newWorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'
import { WorkbenchDesk } from '../WorkbenchDesk'
import { submitWorkspaceCliPrompt } from '../../../../app/workspace/cli'
import { api } from '../../../../lib/transport/http/api'
import type { WorkspaceChat } from '../../../../lib/chat/history/workspaceMemory'

afterEach(() => { vi.restoreAllMocks(); clearEphemeralComposerDrafts() })

it.each(['codex','claude'] as const)('submits %s through the same CLI input transport in the full chat, editor and other tools', async engine => {
  vi.spyOn(api,'knownProjects').mockResolvedValue({projects:[]} as never)
  vi.spyOn(api,'gitOverview').mockResolvedValue({available:false,repositories:[]} as never)
  vi.spyOn(api,'cliAttachment').mockResolvedValue({path:'/home/user/.wharnex/demo/cli-attachments/shared-submission/20261205-211500.000-wharnex-tasks.json'} as never)
  const write = vi.spyOn(api,'terminalInput').mockResolvedValue({status:'ok'} as never)
  const chat: WorkspaceChat = {...newWorkspaceChat(session.id,'Chat','shared-submission'),id:'shared-submission',engine,cliTerminalId:'owned-pty'}
  const ref = panelRef()
  const send = vi.fn(async (message:string,attachments:File[],projectFiles:string[]) => submitWorkspaceCliPrompt({chat,session:{...session,context:{...session.context,related_projects:[]}},message,attachments,projectFiles,currentTerminalId:()=>chat.cliTerminalId,updateChat:vi.fn(),appendChatItem:vi.fn(),setError:vi.fn()}))
  const agent = <ChatPanel ref={ref} session={session} items={[]} chats={[chat]} activeChatId={chat.id} engine={engine} resolvedEngine={engine} busy={false} onSend={send} {...chatActions}/>
  const props = {assistant:true,onToggleAssistant:vi.fn(),editor:null,agent,utility:null,left:null,right:null}
  const view = render(<WorkbenchDesk {...props} mode="agent"/>)
  for (const [index,tool] of ['', 'editor', 'docker', 'database', 'cli-accounts'].entries()) {
    view.rerender(<WorkbenchDesk {...props} mode={tool==='editor'?'editor':'agent'} activeTool={tool==='editor'?'':tool}/>)
    const prompt = `Same prompt ${index}`
    typeInComposer(ref,prompt,prompt.length)
    fireEvent.submit(view.container.querySelector('form')!)
    await waitFor(() => expect(send).toHaveBeenCalledTimes(index+1))
    await send.mock.results[index].value
    await waitFor(() => expect(write.mock.calls.some(([id,terminal,data])=>id===session.id && terminal==='owned-pty' && data.includes(prompt))).toBe(true))
    expect(composerText(ref)).toBe('')
    expect(screen.queryByText(/não.*terminal/i)).toBeNull()
  }
})
