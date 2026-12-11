import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { NATIVE_RUNTIME_CHANGED } from './index'
import { WorkspaceNavigation } from '../../../components/workspace/shell/navigation/WorkspaceNavigation'

afterEach(()=>{delete window.wharnessDesktop})
it('hides pinned and ordinary Docker tools while offline and restores them when the daemon connects',async()=>{
 const status=vi.fn().mockResolvedValue({supported:true,docker:{available:false}})
 Object.defineProperty(window,'wharnessDesktop',{configurable:true,value:{nativeRuntime:{status}}})
 const props={side:'left' as const,tools:['docker' as const,'git' as const],pinnedTools:['docker' as const],drawer:'' as const,terminalOpen:false,pendingCommitCount:0,savedChatCount:0,onToggle:vi.fn(),onToggleTerminal:vi.fn()}
 render(<WorkspaceNavigation {...props}/> )
 await waitFor(()=>expect(status).toHaveBeenCalled())
 expect(screen.queryByRole('button',{name:'Docker'})).toBeNull()
 expect(screen.getByRole('button',{name:'Git do projeto'})).toBeTruthy()
 status.mockResolvedValue({supported:true,docker:{available:true}})
 await act(async()=>window.dispatchEvent(new Event(NATIVE_RUNTIME_CHANGED)))
 expect(await screen.findByRole('button',{name:'Docker'})).toBeTruthy()
 status.mockRejectedValue(new Error('offline'))
 await act(async()=>window.dispatchEvent(new Event(NATIVE_RUNTIME_CHANGED)))
 await waitFor(()=>expect(screen.queryByRole('button',{name:'Docker'})).toBeNull())
})
