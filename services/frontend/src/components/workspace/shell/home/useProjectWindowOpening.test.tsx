import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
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

afterEach(() => { delete window.wharnessDesktop; window.localStorage.clear() })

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

it('remembers the choice when "Não perguntar novamente" is ticked and stops asking', async () => {
  const { open } = show()
  await screen.findByRole('alertdialog', { name: 'Abrir projeto' })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Não perguntar novamente' }))
  fireEvent.click(screen.getByRole('button', { name: 'Abrir numa nova janela' }))
  await waitFor(() => expect(open).toHaveBeenCalledExactlyOnceWith({ projectPath: '/work/next', replaceCurrent: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Choose project' }))
  await waitFor(() => expect(open).toHaveBeenCalledTimes(2))
  expect(screen.queryByRole('alertdialog')).toBeNull()
})

it('does not remember anything when the dialog is canceled', async () => {
  show()
  await screen.findByRole('alertdialog', { name: 'Abrir projeto' })
  fireEvent.click(screen.getByRole('checkbox', { name: 'Não perguntar novamente' }))
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  expect(window.localStorage.getItem('whx.project-open.remembered-choice.v1')).toBeNull()
})
