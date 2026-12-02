import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { QuestionToolbar } from './QuestionToolbar'
import { useQuestionInteraction } from './useQuestionInteraction'
import { requestCliQuestions } from './requests'
import { ComposerQuestionControl } from './ComposerQuestionControl'

it('enables the composer question control only after its visible terminal can receive it', () => {
  const owner = renderHook(({ connected }) => useQuestionInteraction('readiness', 'codex', true, connected), { initialProps: { connected: false } })
  render(<ComposerQuestionControl chatId="readiness"/>)
  const button = screen.getByRole('button', { name: 'Responder perguntas na CLI' })
  expect(button).toHaveProperty('disabled', true)
  owner.rerender({ connected: true })
  expect(button).toHaveProperty('disabled', false)
  owner.rerender({ connected: false })
  expect(button).toHaveProperty('disabled', true)
})

it.each(['codex', 'claude'] as const)('opens the owned %s question with its native interaction', (engine) => {
  const { result } = renderHook(() => useQuestionInteraction('chat-owned', engine, true, true))
  const terminal = { focus: vi.fn().mockReturnValue(true), key: vi.fn().mockReturnValue(true), reply: vi.fn() }
  result.current.terminal.current = terminal
  act(() => { requestCliQuestions('other-chat') })
  expect(result.current.open).toBe(false)
  act(() => { requestCliQuestions('chat-owned') })
  expect(result.current.open).toBe(true)
  if (engine === 'codex') expect(terminal.key).toHaveBeenCalledWith('questions')
  else { expect(terminal.focus).toHaveBeenCalledOnce(); expect(terminal.key).not.toHaveBeenCalled() }
})

it('does not send a question shortcut to a hidden or disconnected chat', () => {
  const { result, rerender } = renderHook(({ visible, connected }) => useQuestionInteraction('hidden', 'codex', visible, connected), {
    initialProps: { visible: false, connected: true },
  })
  const key = vi.fn()
  result.current.terminal.current = { focus: vi.fn(), key, reply: vi.fn() }
  act(() => { requestCliQuestions('hidden') })
  rerender({ visible: true, connected: false })
  act(() => { requestCliQuestions('hidden') })
  expect(key).not.toHaveBeenCalled()
})

it('routes selection keys and text only through the active terminal handle', async () => {
  const terminal = { current: { focus: vi.fn(), key: vi.fn(), reply: vi.fn().mockResolvedValue(true) } }
  render(<QuestionToolbar engine="claude" open connected terminal={terminal} onOpen={vi.fn()} onClose={vi.fn()} fullscreen={false}/>)
  fireEvent.click(screen.getByRole('button', { name: 'Opção seguinte' }))
  expect(terminal.current.key).toHaveBeenCalledWith('down')
  fireEvent.change(screen.getByLabelText('Resposta à pergunta da CLI'), { target: { value: 'escolho esta opção' } })
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  await waitFor(() => expect(screen.getByLabelText('Resposta à pergunta da CLI')).toHaveProperty('value', ''))
  expect(terminal.current.reply).toHaveBeenCalledWith('escolho esta opção')
})

it('keeps the text visible on a failed reply', async () => {
  const terminal = { current: { focus: vi.fn(), key: vi.fn(), reply: vi.fn().mockRejectedValue(new Error('sem ligação')) } }
  render(<QuestionToolbar engine="codex" open connected terminal={terminal} onOpen={vi.fn()} onClose={vi.fn()} fullscreen={false}/>)
  fireEvent.change(screen.getByLabelText('Resposta à pergunta da CLI'), { target: { value: 'guardar resposta' } })
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('sem ligação'))
  expect(screen.getByLabelText('Resposta à pergunta da CLI')).toHaveProperty('value', 'guardar resposta')
})

it('keeps the terminal free of question controls until opened from the composer', () => {
  const terminal = { current: { focus: vi.fn(), key: vi.fn(), reply: vi.fn() } }
  const { container } = render(<QuestionToolbar engine="codex" open={false} connected terminal={terminal} onOpen={vi.fn()} onClose={vi.fn()} fullscreen={false}/>)
  expect(container.childElementCount).toBe(0)
})
