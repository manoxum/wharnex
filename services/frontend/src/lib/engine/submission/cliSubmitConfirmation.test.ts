import { describe, expect, it } from 'vitest'
import type { CliActivity } from '../activity'
import { sendCliAttachmentPrompt } from './cliAttachmentPaste'
import { reportsPromptLifecycle } from './cliSubmitConfirmation'

/** A fake CLI: `accepts` decides which Enter (1-based) is taken as a submission. */
function cli(initial: CliActivity, accepts: (enter: number) => boolean, readyAfterMs = 0) {
  let state = initial, enters = 0, clock = 0
  const written: string[] = []
  return {
    written, enters: () => enters, clock: () => clock,
    write: async (data: string) => { written.push(data); if (data === '\r' && accepts(++enters)) state = 'working' },
    confirmation: {
      activity: () => state,
      wait: async (ms: number) => { clock += ms; if (state === 'unknown' && readyAfterMs && clock >= readyAfterMs) state = 'idle' },
    },
  }
}

describe.each(['claude', 'codex'] as const)('confirmed %s prompt submission', (engine) => {
  it('presses Enter once when the idle CLI accepts the prompt', async () => {
    const fake = cli('idle', () => true)
    await sendCliAttachmentPrompt(fake.write, 'olá', [], [], engine, fake.confirmation)
    expect(fake.written).toEqual(['olá', '\r'])
  })

  it('presses Enter again when the prompt stayed in the input box', async () => {
    const fake = cli('idle', (enter) => enter === 2)
    await sendCliAttachmentPrompt(fake.write, 'linha 1\nlinha 2', [], [], engine, fake.confirmation)
    expect(fake.written).toEqual(['\x1b[200~linha 1\nlinha 2\x1b[201~', '\r', '\r'])
  })

  it('stops after a bounded number of extra Enters', async () => {
    const fake = cli('idle', () => false)
    await sendCliAttachmentPrompt(fake.write, 'olá', [], [], engine, fake.confirmation)
    expect(fake.enters()).toBe(3)
  })

  it('waits for a starting CLI to become ready before typing', async () => {
    const fake = cli('unknown', () => true, 1200)
    await sendCliAttachmentPrompt(fake.write, 'olá', [], [], engine, fake.confirmation)
    expect(fake.clock()).toBeGreaterThanOrEqual(1200)
    expect(fake.written).toEqual(['olá', '\r'])
  })

  it('types at once into a CLI that reports no lifecycle', async () => {
    const fake = cli('unknown', () => false)
    await sendCliAttachmentPrompt(fake.write, 'olá', [], [], engine, { ...fake.confirmation, starting: () => false })
    expect(fake.clock()).toBe(0)
    expect(fake.written).toEqual(['olá', '\r'])
  })

  it('never repeats Enter when acceptance cannot be observed', async () => {
    for (const state of ['working', 'blocked', 'unknown'] as const) {
      const fake = cli(state, () => false)
      await sendCliAttachmentPrompt(fake.write, 'olá', [], [], engine, fake.confirmation)
      expect(fake.enters()).toBe(1)
    }
    const shortcut = cli('idle', () => false)
    await sendCliAttachmentPrompt(shortcut.write, '/model', [], [], engine, shortcut.confirmation)
    expect(shortcut.enters()).toBe(1)
  })
})

it('recognises CLI shortcuts that report no prompt lifecycle', () => {
  expect(['/clear', ' !ls', '#nota'].map(reportsPromptLifecycle)).toEqual([false, false, false])
  expect(reportsPromptLifecycle('corrige o bug #12')).toBe(true)
})
