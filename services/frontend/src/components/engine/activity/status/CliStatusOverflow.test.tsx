import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { bindCliWork, receiveCliWork } from '../../../../lib/engine/work/store'
import { EditorAssistantScope } from '../../../presentation/workbench/assistant'
import { CliTaskControl } from '../../work'
import { CliStatusOverflow } from './CliStatusOverflow'

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals() })

it('keeps metrics and the current task list accessible when a narrow chat becomes a side assistant', () => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 28))
  vi.stubGlobal('ResizeObserver', class {
    constructor(private measure: () => void) {}
    observe() { this.measure() }
    disconnect() {}
  })
  const scope = { engine: 'codex' as const, chatId: 'sidebar-task-list' }
  bindCliWork(scope, 'native-session')
  receiveCliWork(scope, 'native-session', {
    state: 'working', completed: false, at: new Date().toISOString(), cycleAt: '',
    summary: '', summaryTruncated: false, tasksAt: '', tasks: [
      { id: 'one', title: 'Implement sidebar metrics', status: 'completed', source: 'registry' },
      { id: 'two', title: 'Verify current changes', status: 'in_progress', source: 'registry' },
    ],
  })
  const items = [
    { id: 'account', label: 'Consumo da conta', content: <span>5h 100% · week 7%</span> },
    { id: 'cache', label: 'Cache do prompt', content: <span>frio</span> },
    { id: 'context', label: 'Uso do contexto', content: <span>22%</span> },
    { id: 'tasks', label: 'Tarefas da CLI', content: <CliTaskControl scope={scope}/> },
  ]
  const toolbar = (compact: boolean) => <EditorAssistantScope active={compact}><CliStatusOverflow items={items}/></EditorAssistantScope>
  const view = render(toolbar(false))
  expect(screen.getByRole('button', { name: 'Mais controlos da CLI' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: /Tarefas da CLI:/ })).toBeNull()
  view.rerender(toolbar(true))
  expect(screen.queryByRole('button', { name: 'Mais controlos da CLI' })).toBeNull()
  expect(screen.getByText('5h 100% · week 7%')).toBeTruthy()
  expect(screen.getByText('frio')).toBeTruthy()
  expect(screen.getByText('22%')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tarefas da CLI: 1 de 2 concluídas' }))
  expect(screen.getByText('Implement sidebar metrics')).toBeTruthy()
  expect(screen.getByText('Verify current changes')).toBeTruthy()
  expect(screen.getByText('Concluída')).toBeTruthy()
  expect(screen.getByText('A executar')).toBeTruthy()
})
