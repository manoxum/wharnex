import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { refreshCliAccountProfiles, saveCliAccountName, useCliAccountProfiles } from './sync'
const ID = 'account-123e4567-e89b-12d3-a456-426614174000'
afterEach(() => { delete window.wharnessDesktop; localStorage.clear() })
it('restores native names in both consumers and updates them together after rename', async () => {
  const accountProfiles = vi.fn().mockResolvedValue([{ id: 'default', label: 'Pessoal' }, { id: ID, label: 'Trabalho' }])
  const saveAccountLabel = vi.fn().mockResolvedValue([{ id: 'default', label: 'Pessoal' }, { id: ID, label: 'Empresa' }])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accountProfiles, saveAccountLabel } } })
  const one = renderHook(() => useCliAccountProfiles('codex'))
  const two = renderHook(() => useCliAccountProfiles('codex'))
  await act(async () => { await refreshCliAccountProfiles('codex') })
  expect(one.result.current[1].label).toBe('Trabalho')
  await act(async () => { await saveCliAccountName('codex', 'Empresa', ID) })
  expect(one.result.current).toEqual(two.result.current)
  expect(two.result.current[1].label).toBe('Empresa')
  expect(saveAccountLabel).toHaveBeenCalledWith('codex', { id: ID, label: 'Empresa' })
})
it('preserves the cache when native persistence fails', async () => {
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { saveAccountLabel: vi.fn().mockRejectedValue(new Error('disk full')) } } })
  await expect(saveCliAccountName('codex', 'Trabalho', ID)).rejects.toThrow('disk full')
  expect(localStorage.getItem('wharnex.codex.accounts.v1')).toBeNull()
})
it('does not let a delayed hydration overwrite a name saved in the meantime', async () => {
  let finish!: (value: Array<{ id: string; label: string }>) => void
  const accountProfiles = vi.fn().mockImplementation(() => new Promise((resolve) => { finish = resolve }))
  const saveAccountLabel = vi.fn().mockResolvedValue([{ id: 'default', label: 'Pessoal' }, { id: ID, label: 'Empresa' }])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accountProfiles, saveAccountLabel } } })
  const pending = refreshCliAccountProfiles('codex')
  await saveCliAccountName('codex', 'Empresa', ID)
  finish([{ id: 'default', label: 'Predefinida' }, { id: ID, label: 'Conta 123e4567' }])
  expect((await pending)[1].label).toBe('Empresa')
})
