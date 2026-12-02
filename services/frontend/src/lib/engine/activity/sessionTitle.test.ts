import { expect, it, vi } from 'vitest'
import { createCliActivityReader } from './terminalActivity'
const ID = '123e4567-e89b-12d3-a456-426614174000'
it('reads only status/session metadata, retaining activity for full and truncated native UUID titles', () => {
  const report = vi.fn(), session = vi.fn()
  const read = createCliActivityReader('codex', report, session)
  read(`\x1b]0;Working | ${ID}\x07`)
  expect(session).toHaveBeenLastCalledWith(ID)
  expect(report).toHaveBeenLastCalledWith('working')
  read(`\x1b]0;Ready | ${ID.slice(0, 29)}...\x07`)
  expect(session).toHaveBeenLastCalledWith(ID.slice(0, 29))
  expect(report).toHaveBeenLastCalledWith('idle')
  read(`assistant said Ready | ${ID}`)
  read(`\x1b]0;User supplied thread title | ${ID}\x07`)
  expect(session).toHaveBeenCalledTimes(2)
})
