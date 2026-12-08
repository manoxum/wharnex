import { fireEvent, renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { monaco } from '../../../../lib/editor/runtime/monaco'
import { useEditorNavigation } from './useEditorNavigation'

vi.mock('../../../../lib/editor/runtime/monaco', () => ({
  monaco: { editor: { getEditors: vi.fn() } },
}))

it('loads the focused Monaco selection into project search', () => {
  const node = document.createElement('div')
  const workspace = { current: document.createElement('section') }
  workspace.current.className = 'editor-workspace'
  workspace.current.append(node)
  document.body.append(workspace.current)
  vi.mocked(monaco.editor.getEditors).mockReturnValue([{
    getDomNode: () => node,
    hasTextFocus: () => true,
    getSelection: () => ({ isEmpty: () => false }),
    getModel: () => ({ getValueInRange: () => ' exact selection ' }),
  } as unknown as ReturnType<typeof monaco.editor.getEditors>[number]])
  const { result } = renderHook(() => useEditorNavigation({
    active: true, sessionId: 'session', workspace, openNonce: 0, onOpen: vi.fn(), onOpenAt: vi.fn(),
  }))
  fireEvent.keyDown(node, { key: 'F', ctrlKey: true, shiftKey: true })
  expect(result.current.search).toEqual({ mode: 'project', query: ' exact selection ' })
  workspace.current.remove()
})
