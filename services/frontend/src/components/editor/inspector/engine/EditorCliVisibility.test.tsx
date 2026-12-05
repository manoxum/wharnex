import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { InspectorEngineSurface } from './InspectorEngineSurface'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
vi.mock('../../../engine/CliTerminalPool', () => ({ CliTerminalPool: ({ visible }: { visible: boolean }) => <div data-testid="owned-cli" data-visible={String(visible)}>Agent terminal</div> }))
vi.mock('../../../chatgpt/surface/ChatGPTDesktopPane', () => ({ ChatGPTDesktopPane: () => null }))
it.each(['codex','claude'])('shows the owned %s engine in the visible editor companion and hides it with the companion', engine => {
  const props = { activeChat:{id:'chat',engine}, session:{id:'session'}, visible:true, globallySuspended:false } as unknown as Parameters<typeof InspectorEngineSurface>[0]
  const outlet=document.createElement('div')
  const view=render(<EditorAssistantScope active headerOutlet={outlet}><InspectorEngineSurface {...props}/></EditorAssistantScope>)
  const terminal=screen.getByTestId('owned-cli');expect(terminal.dataset.visible).toBe('true')
  view.rerender(<EditorAssistantScope active headerOutlet={null}><InspectorEngineSurface {...props}/></EditorAssistantScope>)
  expect(screen.getByTestId('owned-cli')).toBe(terminal);expect(terminal.dataset.visible).toBe('false')
  view.rerender(<EditorAssistantScope active headerOutlet={outlet}><InspectorEngineSurface {...props} globallySuspended/></EditorAssistantScope>)
  expect(terminal.dataset.visible).toBe('false')
})
