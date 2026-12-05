import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProjectTaskCardShell } from '../ProjectTaskCardShell'
import { TaskRequestCopy } from '../inspection/TaskRequestCopy'

const props = { disposition: 'queue' as const, failed: false, source: 'chat' as const, sourceLabel: 'Chat', sourceIcon: <span>AI</span>, stateLabel: 'Na fila', title: 'Rever estrutura do projeto', updatedAt: '2026-12-04', updatedLabel: '04/12', prompt: 'Contexto da tarefa', rootRequestId: 'req_long', metadata: <span>2 requisições</span>, renderDetails: () => <div>Planos e logs</div> }

describe('Task reading and inspection', () => {
  it('provides one task inspection action and a separate conversation action', () => {
    const inspect = vi.fn(), chat = vi.fn()
    render(<ProjectTaskCardShell {...props} onInspect={inspect} onGoToChat={chat}/>)
    const inspectButton = screen.getByRole('button', { name: `Detalhes de ${props.title}` })
    fireEvent.click(inspectButton)
    expect(inspect).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: /Ver chat|View chat/ }))
    expect(chat).toHaveBeenCalledOnce()
    expect(screen.queryByRole('group', { name: 'Details' })).toBeNull()
    expect(screen.queryByText('Planos e logs')).toBeNull()
  })

  it('retains full request, metadata and logs for a standalone supporting card', () => {
    const prompt = 'Long historical context '.repeat(4000)
    const view = render(<ProjectTaskCardShell {...props} prompt={prompt}/>)
    const preview = view.container.querySelector('article > p')!
    expect(preview.textContent).toBe(prompt.slice(0, 320) + '…')
    expect(screen.queryByText('Planos e logs')).toBeNull()
    const disclosure = view.container.querySelector('details')!
    disclosure.open = true; fireEvent(disclosure, new Event('toggle'))
    expect(preview.textContent).toBe(prompt)
    expect(screen.getByText('req_long')).toBeTruthy()
    expect(screen.getByText('2 requisições')).toBeTruthy()
    expect(screen.getByText('Planos e logs')).toBeTruthy()
  })

  it('exposes selection, status, source and a machine-readable date independently', () => {
    const view = render(<ProjectTaskCardShell {...props} selected onInspect={vi.fn()}/>)
    expect(screen.getByRole('button', { pressed: true })).toBeTruthy()
    expect(screen.getByText('Na fila')).toBeTruthy()
    expect(view.container.querySelector('[data-task-source]')?.textContent).toContain('Chat')
    expect(view.container.querySelector('time')?.dateTime).toBe('2026-12-04')
  })

  it('bounds the inspector request until the operator expands it', () => {
    const prompt = 'Request body '.repeat(5000)
    const view = render(<TaskRequestCopy description={prompt}/>)
    expect(view.container.querySelector('p')?.textContent?.length).toBe(481)
    fireEvent.click(screen.getByRole('button', { expanded: false }))
    expect(view.container.querySelector('p')?.textContent).toBe(prompt)
    fireEvent.click(screen.getByRole('button', { expanded: true }))
    expect(view.container.querySelector('p')?.textContent?.length).toBe(481)
  })
})
