import { describe, expect, it } from 'vitest'
import { internalTerminalInput } from './internalInput'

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
})
