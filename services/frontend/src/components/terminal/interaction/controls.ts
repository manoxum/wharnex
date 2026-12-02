import { useImperativeHandle, type Ref, type RefObject } from 'react'
import type { Terminal } from '@xterm/xterm'

const KEYS = { questions: '\x1b[1;2D', up: '\x1b[A', down: '\x1b[B', left: '\x1b[D', right: '\x1b[C',
  tab: '\t', previous: '\x1b[Z', space: ' ', enter: '\r', escape: '\x1b' } as const
export type TerminalHumanKey = keyof typeof KEYS
export type TerminalHumanHandle = {
  focus: () => boolean
  key: (key: TerminalHumanKey) => boolean
  reply: (text: string) => Promise<boolean>
}

/** Human controls enter the same ordered PTY input queue as physical keyboard input. */
export function useTerminalHumanControls(controlRef: Ref<TerminalHumanHandle> | undefined, terminalRef: RefObject<Terminal | null>,
  ready: RefObject<string>, visible: RefObject<boolean>) {
  useImperativeHandle(controlRef, () => {
    const focus = () => {
      const terminal = terminalRef.current
      if (!terminal || ready.current !== 'connected' || !visible.current) return false
      terminal.scrollToBottom(); terminal.focus()
      return true
    }
    return {
      focus,
      key: (key) => {
        if (!Object.hasOwn(KEYS, key) || !focus()) return false
        terminalRef.current!.input(KEYS[key], true)
        return true
      },
      reply: async (text) => {
        if (!text.trim()) return false
        const control = [...text].some((character) => { const code = character.charCodeAt(0); return (code < 32 && code !== 9 && code !== 10) || code === 127 })
        if (new TextEncoder().encode(text).length > 64 * 1024 || control) {
          throw new Error('A resposta deve ter até 64 KiB e não pode conter caracteres de controlo.')
        }
        if (!focus()) return false
        const terminal = terminalRef.current!
        terminal.paste(text)
        // Let the TUI consume its paste event before delivering the explicit submit.
        await new Promise((resolve) => setTimeout(resolve, 150))
        if (terminalRef.current !== terminal || ready.current !== 'connected' || !visible.current) return false
        terminal.input('\r', true)
        return true
      },
    }
  }, [terminalRef, ready, visible])
}
