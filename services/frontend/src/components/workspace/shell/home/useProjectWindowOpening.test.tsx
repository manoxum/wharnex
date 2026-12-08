import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { loadProjectOpeningPreference } from '../../../../lib/workspace/preferences/projectOpening'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import { useProjectWindowOpening } from './useProjectWindowOpening'

function Fixture() {
  const opening = useProjectWindowOpening({
    activeProject: '/work/current', onActivate: vi.fn(), onBind: vi.fn(), onRemember: vi.fn(), onError: vi.fn(),
  })
  return <>
    <button onClick={() => void opening.open('/work/next')}>Choose project</button>
    {opening.dialog}
  </>
}

function show() {
  const open = vi.fn().mockResolvedValue({ ok: true })
  const focusProject = vi.fn().mockResolvedValue({ ok: true })
  const projects = vi.fn().mockResolvedValue({ currentWindowId: 'current', items: [] })
  window.wharnessDesktop = { windows: { open, focusProject, projects } } as unknown as WharnessDesktopBridge
  render(<Fixture/>)
  fireEvent.click(screen.getByRole('button', { name: 'Choose project' }))
  return { open, focusProject, projects }
}

beforeEach(() => { localStorage.clear(); setLocalePreference('pt') })
afterEach(() => { delete window.wharnessDesktop })

it.each([
  ['Substituir a janela atual', true],
  ['Abrir numa nova janela', false],
] as const)('asks before opening and sends the %s choice', async (label, replaceCurrent) => {
  const { open } = show()
  expect(await screen.findByRole('alertdialog', { name: 'Abrir projeto' })).toBeTruthy()
  expect(open).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: label }))
  await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith({ projectPath: '/work/next', replaceCurrent }))
})

it('allows canceling without opening another window', async () => {
  const { open } = show()
  fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(open).not.toHaveBeenCalled()
})

it.each([
  ['Substituir a janela atual', true, 'replace'],
  ['Abrir numa nova janela', false, 'new-window'],
] as const)('remembers %s and skips the prompt next time', async (label, replaceCurrent, preference) => {
  const { open } = show()
  await screen.findByRole('alertdialog', { name: 'Abrir projeto' })
  fireEvent.click(screen.getByRole('switch', { name: 'Usar esta opção como predefinição' }))
  fireEvent.click(screen.getByRole('button', { name: label }))
  await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith({ projectPath: '/work/next', replaceCurrent }))
  expect(loadProjectOpeningPreference()).toBe(preference)

  fireEvent.click(screen.getByRole('button', { name: 'Choose project' }))
  await waitFor(() => expect(open).toHaveBeenCalledTimes(2))
  expect(open).toHaveBeenLastCalledWith({ projectPath: '/work/next', replaceCurrent })
  expect(screen.queryByRole('alertdialog', { name: 'Abrir projeto' })).toBeNull()
})

it('does not save the preference when the dialog is canceled', async () => {
  const { open } = show()
  await screen.findByRole('alertdialog', { name: 'Abrir projeto' })
  fireEvent.click(screen.getByRole('switch', { name: 'Usar esta opção como predefinição' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(loadProjectOpeningPreference()).toBe('ask')
  expect(open).not.toHaveBeenCalled()
})
