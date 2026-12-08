import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ComponentProps } from 'react'
import type { ChatPanel } from '../../../chat/panel/ChatPanel'
import type { Session } from '../../../../types'
const capture = vi.hoisted(() => vi.fn())
vi.mock('../../../chat/panel/ChatPanel', () => ({ ChatPanel: (props: ComponentProps<typeof ChatPanel>) => {
  capture(props)
  return <button onClick={() => void props.onSend('Rever pesquisa', [], [], { context: false, prompt: false, result: false, error: false }, 'direct')}>Guardar tarefa</button>
} }))
import { TaskComposer } from './TaskComposer'

it('isolates task capture from active CLI execution controls and sends only to task creation', () => {
  const onSend = vi.fn(), onClose = vi.fn()
  const inherited = { engine: 'codex', resolvedEngine: 'codex', taskInFlight: true, preparedAttachmentCount: 2, onBeforeSend: vi.fn(), onSend: vi.fn(), onComment: vi.fn(), cliHold: { reason: 'quota' } } as unknown as ComponentProps<typeof ChatPanel>
  render(<TaskComposer session={{ id: 's' } as Session} chatProps={inherited} busy={false} onSend={onSend} onClose={onClose}/>)
  const props = capture.mock.lastCall![0] as ComponentProps<typeof ChatPanel>
  expect(props.engine).toBe('whx')
  expect(props.resolvedEngine).toBe('whx')
  expect(props.compactComposer).toBe(true)
  expect(props.onBeforeSend).toBeUndefined()
  expect(props.onComment).toBeUndefined()
  expect(props.taskInFlight).toBeUndefined()
  expect(props.preparedAttachmentCount).toBeUndefined()
  expect(props.cliHold).toBeUndefined()
  fireEvent.click(screen.getByRole('button', { name: 'Guardar tarefa' }))
  expect(onSend).toHaveBeenCalledWith('Rever pesquisa', [], [], { context: false, prompt: false, result: false, error: false }, 'direct')
  expect(inherited.onSend).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Fechar nova ideia' }))
  expect(onClose).toHaveBeenCalledOnce()
})
