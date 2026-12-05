import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AgentSurfaceTabs } from '../AgentSurfaceTabs'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
import { EditorConversationPicker } from './EditorConversationPicker'
import type { ChatPanelProps } from '../../../chat/panel/panelTypes'
afterEach(cleanup)
const navigation = { singlePane: true, chatSelected: true, inspectorTab: 'chatgpt' as const, conflict: false, onChat: vi.fn(), onInspector: vi.fn(), attention: () => [], tone: () => undefined, title: (_: unknown, label: string) => label }
it('omits WHX-only navigation from CLI engines', () => {
  const { container } = render(<AgentSurfaceTabs {...navigation} cli/> )
  expect(container.childElementCount).toBe(0)
})
it('offers labelled WHX views without a companion terminal action', () => {
  render(<EditorAssistantScope active><AgentSurfaceTabs {...navigation}/></EditorAssistantScope>)
  fireEvent.click(screen.getByRole('button', { name: 'Assistant view' }))
  expect(screen.queryByRole('button', { name: 'Execution' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Files' }))
  expect(navigation.onInspector).toHaveBeenCalledWith('files')
})
it('switches and restores conversations through a searchable title menu', () => {
  const select = vi.fn(), restore = vi.fn()
  const chat = { chats: [{ id: 'one', title: 'Current chat' }, { id: 'two', title: 'Review API' }], archivedChats: [{ id: 'old', title: 'Archived work' }], activeChatId: 'one', onSelectChat: select, onRestoreChat: restore } as unknown as ChatPanelProps
  render(<EditorConversationPicker chat={chat}/>)
  expect(screen.queryByRole('combobox')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Switch assistant conversation' }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'API' } })
  fireEvent.click(screen.getByRole('button', { name: 'Review API' }))
  expect(select).toHaveBeenCalledWith('two')
  fireEvent.click(screen.getByRole('button', { name: 'Switch assistant conversation' }))
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Archived' } })
  fireEvent.click(screen.getByRole('button', { name: 'Archived work' }))
  expect(restore).toHaveBeenCalledWith('old')
})
