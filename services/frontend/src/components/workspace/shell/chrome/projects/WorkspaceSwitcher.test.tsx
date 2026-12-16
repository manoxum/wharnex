import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { LocaleRoot, setLocalePreference, translate as uiText, formatMessage } from '../../../../../lib/workspace/localization'
import { WorkspaceSwitcher } from './WorkspaceSwitcher'
beforeEach(() => { localStorage.clear(); setLocalePreference('pt') })
function setup() {
  const props = { projects: ['/work/one', '/work/two'], recent: ['/work/recent'], activeProject: '/work/one', otherWindows: [{ windowId: 'other', projectPath: '/work/remote', focused: false }], busy: false, anchor: { left: 9000, top: 9000, width: 100 }, panelRef: createRef<HTMLDivElement>(), onActivate: vi.fn(), onUnbind: vi.fn(), onFocus: vi.fn(), onOpen: vi.fn(), onForget: vi.fn(), onBrowse: vi.fn(), onClose: vi.fn() }
  const view = render(<LocaleRoot>{() => <WorkspaceSwitcher {...props}/>}</LocaleRoot>); return { ...props, ...view }
}
it('searches full paths, selects open projects with keyboard and clamps its window', () => {
  const view = setup()
  const input = screen.getByRole('textbox', { name: 'Pesquisar projetos' })
  expect(document.activeElement).toBe(input)
  const dialog = screen.getByRole('dialog')
  expect(Number.parseFloat(dialog.style.left)).toBeLessThan(window.innerWidth)
  fireEvent.change(input, { target: { value: '/work/two' } })
  expect(screen.queryByRole('button', { name: 'one · /work/one' })).toBeNull()
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(view.onActivate).toHaveBeenCalledWith('/work/two')
})
it('persists favorites and separates close, recent removal, opening and other-window focus', () => {
  const view = setup()
  fireEvent.click(screen.getByRole('button', { name: 'Project actions for two' }))
  fireEvent.click(screen.getByRole('button', { name: 'Fixar projeto two' }))
  fireEvent.click(screen.getByRole('button', { name: uiText('Back to projects') }))
  expect(JSON.parse(localStorage.getItem('wharnex.workspace.favorites.v1')!)).toEqual(['/work/two'])
  fireEvent.click(screen.getByRole('button', { name: 'Project actions for one' }))
  fireEvent.click(screen.getByRole('button', { name: 'Desvincular one pelo menu de projetos' }))
  expect(view.onUnbind).toHaveBeenCalledWith('/work/one')
  fireEvent.click(screen.getByRole('button', { name: 'Project actions for recent' }))
  fireEvent.click(screen.getByRole('button', { name: 'Remover recent dos recentes' }))
  expect(view.onForget).toHaveBeenCalledWith('/work/recent')
  fireEvent.click(screen.getByRole('button', { name: 'recent · /work/recent' })); expect(view.onOpen).toHaveBeenCalledWith('/work/recent')
  fireEvent.click(screen.getByRole('button', { name: /remote.*\/work\/remote/ })); expect(view.onFocus).toHaveBeenCalledWith(view.otherWindows[0])
  fireEvent.click(screen.getByRole('button', { name: 'Abrir outro projeto…' })); expect(view.onBrowse).toHaveBeenCalled()
})

it('preserves search and the focused project while the interface language changes', () => {
  setup()
  const search = screen.getByRole('textbox', { name: 'Pesquisar projetos' })
  fireEvent.change(search, { target: { value: '/work/two' } })
  const project = screen.getByRole('button', { name: 'two · /work/two' })
  project.focus()
  act(() => setLocalePreference('en'))
  expect(screen.getByRole('textbox', { name: 'Search projects' })).toBe(search)
  expect((search as HTMLInputElement).value).toBe('/work/two')
  expect(document.activeElement).toBe(project)
  expect(project.isConnected).toBe(true)
})

it('copies the original full path from project actions without opening or closing a project',async()=>{
  const old=navigator.clipboard;const writeText=vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})
  try{
    const view=setup()
    fireEvent.click(screen.getByRole('button',{name:'Project actions for one'}))
    expect(screen.getByText('/work/one',{selector:'code'})).toBeTruthy()
    fireEvent.click(screen.getByRole('button',{name:formatMessage('Copy path for {name}', {name:'one'})}))
    await waitFor(()=>expect(writeText).toHaveBeenCalledWith('/work/one'))
    expect(view.onOpen).not.toHaveBeenCalled();expect(view.onUnbind).not.toHaveBeenCalled()
  }finally{Object.defineProperty(navigator,'clipboard',{configurable:true,value:old})}
})
it('marks open projects and shows chat and terminal activity dots', () => {
  const props = { projects: ['/work/one', '/work/two'], recent: ['/work/recent'], activeProject: '/work/one', otherWindows: [{ windowId: 'other', projectPath: '/work/remote', focused: false }], busy: false, anchor: { left: 0, top: 0, width: 100 }, panelRef: createRef<HTMLDivElement>(), onActivate: vi.fn(), onUnbind: vi.fn(), onFocus: vi.fn(), onClose: vi.fn() }
  render(<LocaleRoot>{() => <WorkspaceSwitcher {...props} activity={{ '/work/one': { working: true }, '/work/two': { terminals: 2 } }}/>}</LocaleRoot>)
  const dots = (name: string) => [...document.querySelectorAll('[data-project-activity]')].filter((node) => node.closest('[data-project-select]')?.getAttribute('aria-label')?.includes(name)).map((node) => node.getAttribute('data-project-activity'))
  expect(dots('/work/one')).toEqual(['Open', 'Chat working'])
  expect(dots('/work/two')).toEqual(['Open', 'Terminal running (2)'])
  expect(dots('/work/remote')).toEqual(['Open'])
  expect(dots('/work/recent')).toEqual([])
})
