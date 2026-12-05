import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { api } from '../../../../../lib/transport/http/api'
import '../setup'
import '../../../../project/tasks/ProjectTasksDrawer'
import { props } from '../fixtures'

it('keeps the FIFO discoverable even while it is empty and renders queued work in order', async () => {
    const empty = props()
    vi.spyOn(api, 'projectTasks').mockResolvedValue({ tasks: [] })
    vi.spyOn(api, 'executionConcurrency').mockResolvedValue({ concurrency: 1, max: 8 })
    const rendered = render(empty.element)
    fireEvent.click(screen.getByRole('button', { name: 'Tarefas do projeto' }))
    expect(await screen.findByText(/Sem execuções ativas ou recentes/, {}, { timeout: 3000 })).toBeTruthy()
    rendered.rerender(<empty.Harness executionFIFO={[
      { key: 'one', chatId: 'chat-1', chatTitle: 'Principal', planId: 'plan-one', status: 'running', addedAt: 1 },
      { key: 'two', chatId: 'chat-2', chatTitle: 'Paralelo', planId: 'plan-two', status: 'queued', position: 2, addedAt: 2 },
    ]} />)
    expect(screen.getByText('plan-one')).toBeTruthy()
    expect(screen.getByText('plan-two')).toBeTruthy()
    expect(screen.getByText('#02')).toBeTruthy()
    expect(screen.getAllByText('Em execução').length).toBeGreaterThan(0)
    expect(screen.getByText('Na fila')).toBeTruthy()
  })

it('exposes the per-project execution concurrency next to the queue it governs', async () => {
    vi.spyOn(api, 'executionConcurrency').mockResolvedValue({ concurrency: 1, max: 8 })
    const update = vi.spyOn(api, 'updateExecutionConcurrency').mockResolvedValue({ concurrency: 3, max: 8 })
    vi.spyOn(api, 'projectTasks').mockResolvedValue({ tasks: [] })
    render(props().element)
    fireEvent.click(screen.getByRole('button', { name: 'Tarefas do projeto' }))
    const input = await screen.findByLabelText('Execuções simultâneas por projeto', {}, { timeout: 3000 })
    expect(input.tagName).toBe('SELECT')
    expect((input as HTMLSelectElement).value).toBe('1')
    fireEvent.change(input, { target: { value: '3' } })
    await waitFor(() => expect(update).toHaveBeenCalledWith(3))
    await waitFor(() => expect((screen.getByLabelText('Execuções simultâneas por projeto') as HTMLSelectElement).value).toBe('3'))
  })
