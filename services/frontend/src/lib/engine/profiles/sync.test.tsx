import { act, renderHook } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { forgetCliAccountName, loadCliDefaultAccount, setCliDefaultAccount, refreshCliAccountProfiles, saveCliAccountName, useCliAccountProfiles } from './sync'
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
it('keeps account labels usable when a new preload is running against an older main process', async () => {
  const missing = (channel: string) => new Error(`Error invoking remote method '${channel}': Error: No handler registered for '${channel}'`)
  const accountProfiles = vi.fn().mockRejectedValue(missing('wharnex:cli-accounts:profiles'))
  const saveAccountLabel = vi.fn().mockRejectedValue(missing('wharnex:cli-accounts:save-label'))
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accountProfiles, saveAccountLabel, accounts: vi.fn().mockResolvedValue([ID]) } } })
  await expect(refreshCliAccountProfiles('codex')).resolves.toHaveLength(2)
  await expect(saveCliAccountName('codex', 'Trabalho', ID)).resolves.toMatchObject({ id: ID })
  expect((await refreshCliAccountProfiles('codex'))[1].label).toBe('Trabalho')
})
it('keeps a forgotten disk profile removed in the browser compatibility path', async () => {
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accounts: vi.fn().mockResolvedValue([ID]) } } })
  await refreshCliAccountProfiles('codex')
  await forgetCliAccountName('codex', ID)
  expect((await refreshCliAccountProfiles('codex')).some(({ id }) => id === ID)).toBe(false)
})
it('persists the preferred account and resets it after removal without changing existing account identity', async () => {
  await saveCliAccountName('codex', 'Trabalho', ID)
  await setCliDefaultAccount('codex', ID)
  expect(loadCliDefaultAccount('codex')).toBe(ID)
  expect(loadCliDefaultAccount('claude')).toBe('default')
  await forgetCliAccountName('codex', ID)
  expect(loadCliDefaultAccount('codex')).toBe('default')
})
it('keeps a native removal hidden if an older main process is encountered later', async () => {
  const saveAccountLabel = vi.fn().mockResolvedValue([{ id: 'default', label: 'Predefinida' }])
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { saveAccountLabel } } })
  await forgetCliAccountName('codex', ID)
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { cliUsage: { accounts: vi.fn().mockResolvedValue([ID]) } } })
  expect((await refreshCliAccountProfiles('codex')).some(({ id }) => id === ID)).toBe(false)
})
