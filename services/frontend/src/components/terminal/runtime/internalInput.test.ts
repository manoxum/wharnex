import { describe, expect, it } from 'vitest'
import { internalTerminalInput, SINGLE_LINE_INTERNAL_INPUT_BYTES } from './internalInput'

describe('runtime terminal history identity', () => {
  it('uses one marked, leading-space entry and preserves arbitrary multiline command bytes', () => {
    const command = 'printf "%s\\n" "$(pwd)"\ncat <<\'END\'\nquotes \' " ç\nEND'
    const frame = internalTerminalInput(command)
    expect(frame.startsWith(' : WHARNEX_INTERNAL;')).toBe(true)
    expect(frame.endsWith('\r')).toBe(true)
    expect(frame.slice(0, -1)).not.toContain('\n')
    const encoded = /printf %s '([A-Za-z0-9+/=]+)'/.exec(frame)![1]
    expect(new TextDecoder().decode(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)))).toBe(command)
    expect(frame).not.toContain('$(pwd)')
  })

  it('sends a long command as short here-document lines so a canonical-mode terminal cannot truncate it', () => {
    // A Claude launch with the quota collector exceeded 4096 bytes and left new chats at the shell's "> " prompt.
    const command = `printf '%s' "${'ç'.repeat(3000)}"`
    const frame = internalTerminalInput(command)
    expect(frame.length).toBeGreaterThan(SINGLE_LINE_INTERNAL_INPUT_BYTES)
    const lines = frame.slice(0, -1).split('\r')
    expect(lines[0]).toBe(" : WHARNEX_INTERNAL; eval \"$(base64 -d <<'WHARNEX_INTERNAL_END'")
    expect(lines.at(-2)).toBe('WHARNEX_INTERNAL_END')
    expect(lines.at(-1)).toBe(')"')
    expect(Math.max(...lines.map((line) => line.length))).toBeLessThanOrEqual(80)
    expect(frame).not.toContain('\n')
    const encoded = lines.slice(1, -2).join('')
    expect(new TextDecoder().decode(Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0)))).toBe(command)
  })
})
