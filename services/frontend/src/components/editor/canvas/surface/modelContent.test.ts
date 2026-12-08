import type { editor } from 'monaco-editor'
import { expect, it, vi } from 'vitest'
import { syncEditorModelText } from './modelContent'

it('leaves the cursor alone when the draft only differs in line endings', () => {
  const model = { getValue: () => '\uFEFFfirst\r\nsecond\r\n', getEOL: () => '\r\n', setValue: vi.fn() }
  const instance = { getModel: () => model, saveViewState: vi.fn(), restoreViewState: vi.fn() }
  syncEditorModelText(instance as unknown as editor.ICodeEditor, '\uFEFFfirst\nsecond\n')
  expect(model.setValue).not.toHaveBeenCalled()
  expect(instance.restoreViewState).not.toHaveBeenCalled()
})

it('restores the cursor and scroll state after an external content update', () => {
  const state = { cursorState: [], viewState: { scrollTop: 230 } }
  const model = { getValue: () => 'before', getEOL: () => '\n', setValue: vi.fn() }
  const instance = { getModel: () => model, saveViewState: () => state, restoreViewState: vi.fn() }
  syncEditorModelText(instance as unknown as editor.ICodeEditor, 'after')
  expect(model.setValue).toHaveBeenCalledWith('after')
  expect(instance.restoreViewState).toHaveBeenCalledWith(state)
})
