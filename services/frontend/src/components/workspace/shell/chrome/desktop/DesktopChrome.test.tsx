import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ShellChrome } from '../ShellChrome'
import { setLocalePreference } from '../../../../../lib/workspace/localization'
import { applyUIPreferences } from '../../../../../lib/workspace/preferences/uiPreferences'

beforeEach(() => { localStorage.clear(); setLocalePreference('pt'); delete window.wharnessDesktop })
afterEach(() => { vi.restoreAllMocks(); delete window.wharnessDesktop })
const props = () => ({ projects: ['/tmp/alpha', '/tmp/gamma'], recent: ['/tmp/recent'], activeProject: '/tmp/alpha', mode: 'agent' as const, busy: false, onActivate: vi.fn(), onMode: vi.fn(), onAttention: vi.fn(), onSettings: vi.fn(), onUnbind: vi.fn(), onOpenProject: vi.fn(), onLinkProject: vi.fn(), onForgetProject: vi.fn(), onBrowseLink: vi.fn(), onBrowseOpen: vi.fn(), onNewWindow: vi.fn() })

it('shares browser header geometry, reacts to frame storage changes and honors the current palette', () => {
  const view = render(<ShellChrome {...props()}/>)
  const header = view.container.querySelector('[data-window-titlebar]')!
  expect(header.classList.contains('workspace-topbar')).toBe(true)
  expect(header.className).toContain('!grid-cols-[224px_auto_minmax(0,1fr)_auto_auto]')
  expect(header.className).toContain('[-webkit-app-region:drag]')
  expect(view.container.querySelectorAll('[class*="-webkit-app-region:no-drag"]').length).toBeGreaterThan(2)
  localStorage.setItem('whx.navigation.collapsed', 'true')
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'whx.navigation.collapsed' })))
  expect(header.getAttribute('data-navigation-collapsed')).toBe('true')
  expect(header.className).toContain('!grid-cols-[48px_auto_minmax(0,1fr)_auto_auto]')
  expect(view.container.querySelector('[data-studio-brand]')?.className).toContain('!w-[48px]')
  applyUIPreferences({ theme: 'jetbrains-darcula' })
  expect(document.documentElement.dataset.uiTheme).toBe('jetbrains-darcula')
  expect(header.className).toContain('!bg-whx-surface')
})

it('keeps the primary bar quiet and preserves mode, folder, settings and window actions', () => {
  const p = props(), onCommands = vi.fn(); render(<ShellChrome {...p} onCommands={onCommands}/>)
  fireEvent.keyDown(window, { key: 'P', ctrlKey: true, shiftKey: true }); expect(onCommands).toHaveBeenCalledOnce()
  expect(screen.queryByRole('button', { name: 'Editor' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Ações de projeto' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  expect(screen.getByRole('button', { name: 'Agent' }).getAttribute('aria-pressed')).toBe('true')
  fireEvent.click(screen.getByRole('button', { name: 'Editor' }))
  expect(p.onMode).toHaveBeenCalledWith('editor')
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Project settings' }))
  expect(p.onSettings).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Open folder in new window' }))
  expect(p.onBrowseOpen).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'Link folder to this window' }))
  expect(p.onBrowseLink).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Workspace actions' }))
  fireEvent.click(screen.getByRole('button', { name: 'New / clone project' }))
  expect(p.onNewWindow).toHaveBeenCalledOnce()
  expect(screen.queryByRole('textbox', { name: 'Caminho completo do projeto' })).toBeNull()
})

it('preserves native minimize, maximize and close bridge callbacks', () => {
  const windows = { minimize: vi.fn(), toggleMaximize: vi.fn(), close: vi.fn() }
  window.wharnessDesktop = { platform: 'linux', windows } as unknown as WharnessDesktopBridge
  render(<ShellChrome {...props()}/>)
  expect(screen.getByRole('group', { name: 'Controlos da janela' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Minimizar janela' }))
  fireEvent.click(screen.getByRole('button', { name: 'Maximizar ou restaurar janela' }))
  fireEvent.click(screen.getByRole('button', { name: 'Fechar janela' }))
  expect(windows.minimize).toHaveBeenCalledOnce(); expect(windows.toggleMaximize).toHaveBeenCalledOnce(); expect(windows.close).toHaveBeenCalledOnce()
})

it('uses the native maximized state, including changes from the window manager', async () => {
  let notify: (maximized: boolean) => void = () => {}
  const unsubscribe = vi.fn()
  const windows = {
    info: vi.fn().mockResolvedValue({ maximized: true }),
    onMaximized: (listener: typeof notify) => { notify = listener; return unsubscribe },
    toggleMaximize: vi.fn().mockResolvedValue({ ok: true, maximized: true }),
  }
  window.wharnessDesktop = { platform: 'linux', windows } as unknown as WharnessDesktopBridge
  const view = render(<ShellChrome {...props()}/>)

  const restore = await screen.findByRole('button', { name: 'Restaurar janela' })
  expect(restore.querySelector('.lucide-copy')).toBeTruthy()
  await act(async () => { fireEvent.click(restore) })
  expect(windows.toggleMaximize).toHaveBeenCalledOnce()

  act(() => notify(false))
  expect(screen.getByRole('button', { name: 'Maximizar janela' }).querySelector('.lucide-square')).toBeTruthy()
  act(() => notify(true))
  expect(screen.getByRole('button', { name: 'Restaurar janela' })).toBeTruthy()
  view.unmount()
  expect(unsubscribe).toHaveBeenCalledOnce()
})

it('ignores an initial snapshot that arrives after a newer native event', async () => {
  let onMaximized: (maximized: boolean) => void = () => {}
  let resolveInfo: (info: { maximized: boolean }) => void = () => {}
  const info = new Promise<{ maximized: boolean }>(resolve => { resolveInfo = resolve })
  window.wharnessDesktop = {
    windows: { info: () => info, onMaximized: (listener: typeof onMaximized) => { onMaximized = listener; return () => {} } },
  } as unknown as WharnessDesktopBridge
  render(<ShellChrome {...props()}/>)
  act(() => onMaximized(true))
  await act(async () => { resolveInfo({ maximized: false }) })
  expect(screen.getByRole('button', { name: 'Restaurar janela' })).toBeTruthy()
})

it('keeps project notifications and runtime state in the common action strip', () => {
  const p = props()
  render(<ShellChrome {...p} activeRuntime={{ selfEvolution: true, instanceId: '' }} activeAttention={{ total: 4, urgent: 1, actionable: 2 }}/>)
  expect(screen.getByRole('img', { name: 'Auto-evolução ativa' }).closest('[data-window-titlebar]')).toBeTruthy()
  const attention = screen.getByRole('button', { name: /Centro de notificações, 4 alerta/ })
  expect(attention.textContent).toBe('4')
  fireEvent.click(attention)
  expect(p.onAttention).toHaveBeenCalledOnce()
  expect(screen.getByText('2 projetos no contexto')).toBeTruthy()
})

it('keeps the project chooser titlebar independent of workspace menus and navigation width', () => {
  const view = render(<ShellChrome {...props()} projects={[]} activeProject=""/>)
  expect(view.container.querySelector('[data-project-home-titlebar]')).toBeTruthy()
  expect(view.container.querySelector('.workspace-topbar')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Workspace actions' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Maximizar ou restaurar janela' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Fechar janela' })).toBeTruthy()
})
