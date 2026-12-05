import { expect, it, vi } from 'vitest'
import { resolveNativeResume } from './recovery'
const SEED = '1ecb6779-9e60-4923-8d67-15615f384237'
const NATIVE = '123e4567-e89b-12d3-a456-426614174000'
it('resolves a legacy placeholder against native metadata before resuming after reboot', async () => {
  const read = vi.fn().mockResolvedValue({ session_id: NATIVE, title: 'Trabalho' })
  expect(await resolveNativeResume({ engine: 'codex', accountId: 'default', sessionId: SEED, projectPath: '/project', title: 'Trabalho', pinned: false }, read)).toBe(NATIVE)
  expect(read).toHaveBeenCalledWith({ engine: 'codex', accountId: 'default', sessionId: SEED, projectPath: '/project', sessionName: 'Trabalho' })
})
it('never submits an invented UUID, latest session or fresh launch when recovery cannot prove identity', async () => {
  await expect(resolveNativeResume({ engine: 'codex', accountId: 'default', sessionId: SEED, projectPath: '/project', title: 'Novo chat', pinned: false }, vi.fn().mockResolvedValue(undefined))).rejects.toThrow('identificar')
})
it('uses exact pinned identities without guessing by name and preserves Claude supplied IDs', async () => {
  const read = vi.fn().mockResolvedValue(undefined)
  await expect(resolveNativeResume({ engine: 'codex', accountId: 'default', sessionId: NATIVE, projectPath: '/project', title: 'Work', pinned: true }, read)).rejects.toThrow('encontrada')
  expect(read.mock.calls[0][0]).not.toHaveProperty('sessionName')
  expect(await resolveNativeResume({ engine: 'claude', accountId: 'default', sessionId: NATIVE, projectPath: '/project', pinned: true }, read)).toBe(NATIVE)
})

it('retries a new chat without a Desktop bridge, while refusing unidentified historical sessions', async () => {
  const query = { engine: 'codex' as const, accountId: 'default', projectPath: '/project', title: 'Novo chat', pinned: false }
  expect(await resolveNativeResume(query)).toBeUndefined()
  await expect(resolveNativeResume({ ...query, sessionId: SEED })).rejects.toThrow('Desktop')
  await expect(resolveNativeResume({ ...query, title: 'Conversa antiga' })).rejects.toThrow('Desktop')
})
