import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Terminal } from '@xterm/xterm'
import { useTerminalHumanControls } from '../../terminal/interaction'
import { ComposerQuestionControl } from './ComposerQuestionControl'
import { QuestionToolbar } from './QuestionToolbar'
import { useQuestionInteraction } from './useQuestionInteraction'

afterEach(() => vi.useRealTimers())

it('opens a queued Codex question from the composer and sends a human reply to the same PTY', async () => {
  vi.useFakeTimers()
  const terminal = { focus: vi.fn(), scrollToBottom: vi.fn(), input: vi.fn(), paste: vi.fn() }
  const native = { current: terminal as unknown as Terminal }
  const ready = { current: 'connected' }
  const visible = { current: true }
  function Chat() {
    const questions = useQuestionInteraction('composer-reply', 'codex', true, true)
    useTerminalHumanControls(questions.terminal, native, ready, visible)
    return <>
      <QuestionToolbar engine="codex" connected {...questions}/>
      <textarea aria-label="Rascunho do chat" defaultValue="Continuar trabalho"/>
      <ComposerQuestionControl chatId="composer-reply"/>
    </>
  }
  render(<Chat/>)
  expect(screen.queryByRole('form', { name: 'Responder diretamente à CLI' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Responder perguntas na CLI' }))
  expect(terminal.input).toHaveBeenCalledWith('\x1b[1;2D', true)
  fireEvent.click(screen.getByRole('button', { name: 'Opção seguinte' }))
  expect(terminal.input).toHaveBeenLastCalledWith('\x1b[B', true)
  fireEvent.change(screen.getByLabelText('Resposta à pergunta da CLI'), { target: { value: 'A primeira opção' } })
  fireEvent.click(screen.getByRole('button', { name: 'Responder' }))
  await act(async () => { await vi.advanceTimersByTimeAsync(150) })
  expect(terminal.paste).toHaveBeenCalledWith('A primeira opção')
  expect(terminal.input).toHaveBeenLastCalledWith('\r', true)
  expect(screen.getByLabelText('Resposta à pergunta da CLI')).toHaveProperty('value', '')
  expect(screen.getByLabelText('Rascunho do chat')).toHaveProperty('value', 'Continuar trabalho')
  fireEvent.click(screen.getByRole('button', { name: 'Recolher controlos de resposta' }))
  expect(screen.queryByRole('form', { name: 'Responder diretamente à CLI' })).toBeNull()
})
