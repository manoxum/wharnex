import { act, renderHook } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import type { Terminal } from '@xterm/xterm'
import { useTerminalHumanControls, type TerminalHumanHandle } from './controls'

afterEach(() => { vi.useRealTimers() })
function setup() {
  const terminal = { focus: vi.fn(), scrollToBottom: vi.fn(), input: vi.fn(), paste: vi.fn() }
  const ref = { current: terminal as unknown as Terminal | null }
  const ready = { current: 'connected' }
  const visible = { current: true }
  const handle = createRef<TerminalHumanHandle>()
  const hook = renderHook(() => useTerminalHumanControls(handle, ref, ready, visible))
  return { ...hook, terminal, ref, ready, visible, handle }
}

it('opens Codex questions through the PTY and moves its viewport to the live cursor', () => {
  const context = setup()
  expect(context.handle.current?.key('questions')).toBe(true)
  expect(context.terminal.input).toHaveBeenCalledWith('\x1b[1;2D', true)
  expect(context.terminal.focus).toHaveBeenCalledOnce()
  expect(context.terminal.scrollToBottom).toHaveBeenCalledOnce()
})

it('pastes a free-text reply, then submits after the native paste has been consumed', async () => {
  vi.useFakeTimers()
  const context = setup()
  const result = context.handle.current!.reply('minha resposta\nsegunda linha')
  expect(context.terminal.paste).toHaveBeenCalledWith('minha resposta\nsegunda linha')
  expect(context.terminal.input).not.toHaveBeenCalled()
  await act(async () => { await vi.advanceTimersByTimeAsync(150) })
  expect(await result).toBe(true)
  expect(context.terminal.input).toHaveBeenCalledWith('\r', true)
})

it.each(['hidden', 'disconnected', 'replaced'] as const)('does not confirm a reply after its terminal becomes %s', async (state) => {
  vi.useFakeTimers()
  const context = setup()
  const result = context.handle.current!.reply('answer')
  if (state === 'hidden') context.visible.current = false
  if (state === 'disconnected') context.ready.current = 'connecting'
  if (state === 'replaced') context.ref.current = null
  await act(async () => { await vi.advanceTimersByTimeAsync(150) })
  expect(await result).toBe(false)
  expect(context.terminal.input).not.toHaveBeenCalled()
})

it('rejects control sequences and oversized replies without sending anything', async () => {
  const context = setup()
  await expect(context.handle.current!.reply('answer\x1b[31m')).rejects.toThrow('controlo')
  await expect(context.handle.current!.reply('a'.repeat(65537))).rejects.toThrow('64 KiB')
  expect(context.terminal.paste).not.toHaveBeenCalled()
  context.visible.current = false
  expect(context.handle.current!.key('enter')).toBe(false)
})
