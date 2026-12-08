import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { NativeSubagentSnapshot } from '../../../lib/engine/subagents'
import { TranscriptDialog } from './TranscriptDialog'
it('follows new transcript entries until the reader scrolls back, then resumes explicitly', () => {
  const snapshot = (text: string): NativeSubagentSnapshot => ({ agents: [], observedAt: 1, truncated: false,
    transcript: { agentId: 'a', truncated: false, messages: [{ role: 'assistant', text }] } })
  const onClose = vi.fn(), onSelect = vi.fn()
  const view = (text: string) => <TranscriptDialog agents={[]} selected="a" snapshot={snapshot(text)} onClose={onClose} onSelect={onSelect}/>
  const { rerender, unmount } = render(view('first'))
  const log = screen.getByRole('log', { name: 'Transcript do subagente' })
  Object.defineProperties(log, { scrollHeight: { configurable: true, value: 1000 }, clientHeight: { configurable: true, value: 200 } })
  rerender(view('second'))
  expect(log.scrollTop).toBe(1000)
  log.scrollTop = 100
  fireEvent.scroll(log)
  rerender(view('third'))
  expect(log.scrollTop).toBe(100)
  fireEvent.click(screen.getByRole('button', { name: 'Seguir em direto' }))
  expect(log.scrollTop).toBe(1000)
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(onClose).toHaveBeenCalledOnce()
  unmount()
})

it('shows the agent as a terminal stream in terminal mode and keeps following new output', () => {
  const snapshot = (text: string): NativeSubagentSnapshot => ({ agents: [], observedAt: 1, truncated: false,
    transcript: { agentId: 'a', truncated: false, messages: [
      { role: 'user', text: 'fazer X' },
      { role: 'tool_call', text: '{"file":"a.ts"}', tool: 'Write' },
      { role: 'tool_result', text: 'ok' },
      { role: 'assistant', text },
    ] } })
  const view = (text: string) => <TranscriptDialog agents={[]} selected="a" snapshot={snapshot(text)} onClose={vi.fn()} onSelect={vi.fn()}/>
  const { rerender, unmount } = render(view('primeiro'))
  expect(screen.queryByTestId('terminal-transcript')).toBeNull()
  const toggle = screen.getByRole('button', { name: 'Modo terminal' })
  fireEvent.click(toggle)
  expect(toggle.getAttribute('aria-pressed')).toBe('true')
  const terminal = screen.getByTestId('terminal-transcript')
  expect(terminal.textContent).toContain('❯ fazer X')
  expect(terminal.textContent).toContain('Write({"file":"a.ts"})')
  expect(terminal.textContent).toContain('● primeiro')
  const log = screen.getByRole('log', { name: 'Transcript do subagente' })
  Object.defineProperties(log, { scrollHeight: { configurable: true, value: 900 }, clientHeight: { configurable: true, value: 200 } })
  rerender(view('segundo'))
  expect(screen.getByTestId('terminal-transcript').textContent).toContain('● segundo')
  expect(log.scrollTop).toBe(900)
  fireEvent.click(toggle)
  expect(screen.queryByTestId('terminal-transcript')).toBeNull()
  unmount()
})
