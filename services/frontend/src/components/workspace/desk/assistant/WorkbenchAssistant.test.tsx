import { useEffect } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { WorkbenchDesk } from '../WorkbenchDesk'
import { useWorkbenchAssistant } from './useWorkbenchAssistant'
import { useEditorAssistant } from '../../../presentation/workbench/assistant'
import { WORKSPACE_DRAWERS } from '../../../../lib/workspace/layout/workspaceDrawer'
import type { Drawer } from '../../../../lib/workspace/layout/workspaceDrawer'

it('keeps one conversation, draft and terminal mounted while navigating tools, hiding and reopening', () => {
  const mount = vi.fn(), unmount = vi.fn()
  function Chat() {
    const compact = useEditorAssistant()
    useEffect(() => { mount(); return unmount }, [])
    return <><span data-testid="assistant-scope">{String(compact)}</span><textarea aria-label="Shared draft" defaultValue="Unsent prompt"/></>
  }
  function Desk({tool,side='left',mode='agent'}: {tool:Drawer; side?:string;mode?:'agent'|'editor'}) {
    const assistant = useWorkbenchAssistant(mode,side==='left'?tool:'',side==='right'?tool:'',false,false)
    const panel = <aside data-panel-primary="true" data-panel-side={side} data-panel-tool={tool}>Current tool: {tool}</aside>
    return <WorkbenchDesk mode={mode} activeTool={assistant.tool} assistant={assistant.visible} allowAssistant={assistant.allowed} onToggleAssistant={assistant.toggle}
      editor={<input aria-label="Editor draft" defaultValue="Saved code"/>} agent={<Chat/>} utility={<input aria-label="Terminal draft" defaultValue="Owned PTY"/>} left={side==='left'?panel:null} right={side==='right'?panel:null}/>
  }
  const view = render(<Desk tool="docker"/>), draft = screen.getByRole('textbox',{name:'Shared draft'}), terminal = screen.getByLabelText('Terminal draft')
  fireEvent.change(draft,{target:{value:'Keep this prompt'}})
  for (const tool of ['git','cli-accounts','database','tasks','ui-testing','knowledge'] as Drawer[]) {
    view.rerender(<Desk tool={tool}/>)
    expect(screen.getByRole('textbox',{name:'Shared draft'})).toBe(draft)
    expect(screen.getByTestId('assistant-scope').textContent).toBe('true')
    expect(screen.getByLabelText('Terminal draft')).toBe(terminal)
  }
  fireEvent.click(screen.getByRole('button',{name:'Ocultar assistente'}))
  expect(screen.getByRole('button',{name:'Mostrar assistente'})).toBeTruthy()
  view.rerender(<Desk tool="library" side="right"/>)
  fireEvent.click(screen.getByRole('button',{name:'Mostrar assistente'}))
  expect(screen.getByRole('textbox',{name:'Shared draft'})).toBe(draft)
  expect(draft).toHaveProperty('value','Keep this prompt')
  view.rerender(<Desk tool="project" mode="editor"/>)
  expect(screen.getByRole('textbox',{name:'Shared draft'})).toBe(draft)
  expect(mount).toHaveBeenCalledTimes(1)
  expect(unmount).not.toHaveBeenCalled()
})

it('leaves the full Assistant destination unchanged and respects focus and zen modes', () => {
  function Harness({tool='',focus=false,zen=false,split=false}:{tool?:Drawer;focus?:boolean;zen?:boolean;split?:boolean}) {
    const assistant=useWorkbenchAssistant('agent',tool,'',focus,zen,split)
    return <output>{JSON.stringify({compact:assistant.compact,allowed:assistant.allowed,engineMode:assistant.engineMode,tool:assistant.tool})}</output>
  }
  const view=render(<Harness/>)
  expect(screen.getByRole('status').textContent).toContain('"compact":false')
  view.rerender(<Harness tool="docker"/>)
  expect(screen.getByRole('status').textContent).toContain('"engineMode":"editor"')
  view.rerender(<Harness tool="docker" focus/>)
  expect(screen.getByRole('status').textContent).toContain('"allowed":false')
  view.rerender(<Harness tool="docker" split/>)
  expect(screen.getByRole('status').textContent).toContain('"engineMode":"agent"')
  view.rerender(<Harness tool="docker" zen/>)
  expect(screen.getByRole('status').textContent).toContain('"allowed":false')
})

it.each(WORKSPACE_DRAWERS.filter(tool => tool !== 'project'))('offers the shared assistant in the %s destination, including More tools', tool => {
  function Harness() { const assistant=useWorkbenchAssistant('agent',tool,'',false,false); return <output>{assistant.tool}:{String(assistant.compact)}</output> }
  render(<Harness/>)
  expect(screen.getByRole('status').textContent).toBe(`${tool}:true`)
})
