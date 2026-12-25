import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ShellChrome } from '../ShellChrome'
import { setLocalePreference } from '../../../../../lib/workspace/localization'
beforeEach(() => { localStorage.clear(); setLocalePreference('pt'); delete window.wharnessDesktop })
afterEach(() => { vi.restoreAllMocks(); delete window.wharnessDesktop })
const props = () => ({ projects: ['/tmp/alpha', '/tmp/gamma'], recent: ['/tmp/recent'], activeProject: '/tmp/alpha', mode: 'agent' as const, busy: false, onActivate: vi.fn(), onMode: vi.fn(), onSettings: vi.fn(), onUnbind: vi.fn(), onOpenProject: vi.fn(), onLinkProject: vi.fn(), onForgetProject: vi.fn(), onBrowseLink: vi.fn(), onBrowseOpen: vi.fn(), onNewWindow: vi.fn() })
const open = () => fireEvent.click(screen.getByRole('button', { name: 'Switch project: alpha' }))
it('closes with Escape or an outside click and restores project-trigger focus', () => {
  render(<ShellChrome {...props()}/>); open()
  expect(screen.getByRole('dialog', { name: 'Projetos abertos' })).toBeTruthy()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Switch project: alpha' }))
  open(); fireEvent.pointerDown(document.body); expect(screen.queryByRole('dialog')).toBeNull()
})
it('separates project activation, guarded close, recent open, link and forget', () => {
  const p = props(); render(<ShellChrome {...p}/>); open()
  fireEvent.click(screen.getByRole('button', { name: 'gamma · /tmp/gamma' }))
  expect(p.onActivate).toHaveBeenCalledWith('/tmp/gamma')
  open(); fireEvent.click(screen.getByRole('button', { name: 'Project actions for gamma' }))
  fireEvent.click(screen.getByRole('button', { name: 'Desvincular gamma pelo menu de projetos' }))
  expect(p.onUnbind).toHaveBeenCalledWith('/tmp/gamma')
  expect(p.onActivate).toHaveBeenCalledTimes(1)
  open(); fireEvent.click(screen.getByRole('button', { name: 'recent · /tmp/recent' }))
  expect(p.onOpenProject).toHaveBeenCalledWith('/tmp/recent')
  open(); fireEvent.click(screen.getByRole('button', { name: 'Project actions for recent' }))
  fireEvent.click(screen.getByRole('button', { name: 'Vincular recent' }))
  expect(p.onLinkProject).toHaveBeenCalledWith('/tmp/recent')
  expect(p.onOpenProject).toHaveBeenCalledTimes(1)
  open(); fireEvent.click(screen.getByRole('button', { name: 'Project actions for recent' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remover recent dos recentes' }))
  expect(p.onForgetProject).toHaveBeenCalledWith('/tmp/recent')
})
it('focuses another project window without activating or acquiring it locally', async () => {
  const p = props(), focusProject = vi.fn().mockResolvedValue({})
  window.wharnessDesktop = { windows: { projects: vi.fn().mockResolvedValue({ currentWindowId: 'current', items: [{ windowId: 'other', projectPath: '/tmp/remote', focused: false }] }), focusProject } } as unknown as WharnessDesktopBridge
  render(<ShellChrome {...p}/>); open()
  fireEvent.click(await screen.findByRole('button', { name: 'remote · Bring window to front · /tmp/remote' }))
  await waitFor(() => expect(focusProject).toHaveBeenCalledWith('/tmp/remote'))
  expect(p.onActivate).not.toHaveBeenCalled()
})
it('keeps native folder selection and new-project callbacks available without accepting a text path', () => {
  const p = props(); render(<ShellChrome {...p}/>); open()
  fireEvent.click(screen.getByRole('button', { name: 'Open folder' })); expect(p.onBrowseOpen).toHaveBeenCalledOnce()
  open(); fireEvent.click(screen.getByRole('button', { name: 'Link folder' })); expect(p.onBrowseLink).toHaveBeenCalledOnce()
  open(); fireEvent.click(screen.getByRole('button', { name: 'New / clone project' })); expect(p.onNewWindow).toHaveBeenCalledOnce()
})

it('follows projects opened and closed in other windows while the list is on screen', async () => {
  vi.useFakeTimers()
  try {
    let items = [{ windowId: 'other', projectPath: '/tmp/first', focused: false }]
    window.wharnessDesktop = { windows: { projects: vi.fn(async () => ({ currentWindowId: 'current', items })) } } as unknown as WharnessDesktopBridge
    render(<ShellChrome {...props()}/>); open()
    await act(() => vi.advanceTimersByTimeAsync(0))
    expect(screen.getByRole('button', { name: 'first · Bring window to front · /tmp/first' })).toBeTruthy()
    items = [{ windowId: 'other', projectPath: '/tmp/second', focused: false }]
    await act(() => vi.advanceTimersByTimeAsync(1600))
    expect(screen.queryByRole('button', { name: 'first · Bring window to front · /tmp/first' })).toBeNull()
    expect(screen.getByRole('button', { name: 'second · Bring window to front · /tmp/second' })).toBeTruthy()
  } finally { vi.useRealTimers() }
})
