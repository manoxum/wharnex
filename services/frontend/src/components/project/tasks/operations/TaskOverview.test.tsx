import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ManagedPanelChrome } from '../../../workspace/shell/panels/ManagedPanelChrome'
import { ProjectTaskTabs } from '../ProjectTaskTabs'
import { TaskOverview } from './TaskOverview'

describe('TaskOverview', () => {
  it('keeps search and source filters in an adaptive, named control group', () => {
    render(<TaskOverview counts={{ queue: 0, completed: 0 }} runningCount={0} attentionCount={0} query="" source="all" onQuery={vi.fn()} onSource={vi.fn()} onClose={vi.fn()}/>)

    const group = screen.getByRole('group', { name: 'Pesquisa e origem das tarefas' })
    expect(group.className).toContain('auto-fit')
    expect(group.className).toContain('minmax(min(100%,11rem),1fr)')
    expect(screen.getByRole('textbox', { name: 'Pesquisar tarefas' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Filtrar tarefas por origem' })).toBeTruthy()
  })
})


it('keeps counts and filters together and panel actions in the task tabs', () => {
  const query = vi.fn(), source = vi.fn(), tab = vi.fn()
  const view = render(<ManagedPanelChrome label="Tasks" options={<button>Task options</button>}>
    <section><TaskOverview counts={{queue:98,completed:4}} runningCount={2} attentionCount={10} query="" source="all" onQuery={query} onSource={source} onClose={vi.fn()}/>
      <ProjectTaskTabs value="queue" counts={{queue:98,completed:4,archived:0}} onChange={tab}/>
    </section>
  </ManagedPanelChrome>)
  const overview = view.container.querySelector('[data-task-overview]') as HTMLElement
  expect(within(overview).getByLabelText('Resumo operacional')).toBeTruthy()
  fireEvent.change(within(overview).getByRole('textbox'), {target:{value:'deploy'}})
  fireEvent.change(within(overview).getByRole('combobox'), {target:{value:'worker'}})
  expect(query).toHaveBeenCalledWith('deploy')
  expect(source).toHaveBeenCalledWith('worker')
  const row = view.container.querySelector('[data-panel-tab-row]') as HTMLElement
  expect(within(row).getByRole('button',{name:'Task options'})).toBeTruthy()
  fireEvent.click(screen.getByRole('tab',{name:/Concluídas/}))
  expect(tab).toHaveBeenCalledWith('completed')
  expect(view.container.querySelector('[data-panel-inline-fallback]')).toHaveProperty('hidden',true)
})
