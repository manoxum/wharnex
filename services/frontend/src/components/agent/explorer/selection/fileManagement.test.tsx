import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { setLocalePreference } from '../../../../lib/workspace/localization'
import { AgentProjectExplorer } from '../AgentProjectExplorer'
import type { Session } from '../../../../types'

const session = { id: 'files', project_path: '/work' } as Session
const files = ['a.ts', 'b.ts', 'dest'].map(name => ({ path: name, name, kind: name === 'dest' ? 'directory' as const : 'file' as const, size: 0 }))
const copyFiles = vi.fn(async () => ({ ok: true, count: 2 })), revealFile = vi.fn(async () => ({ ok: true }))
beforeEach(() => {
  setLocalePreference('en'); copyFiles.mockClear(); revealFile.mockClear()
  vi.spyOn(api, 'listFiles').mockResolvedValue({ files })
  vi.spyOn(api, 'gitOverview').mockResolvedValue({ available: false } as never)
  Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: { clipboard: { copyFiles, revealFile } } })
})
afterEach(() => { vi.restoreAllMocks(); Object.defineProperty(window, 'wharnessDesktop', { configurable: true, value: undefined }) })
function mount() { return render(<AgentProjectExplorer session={session} onOpen={vi.fn()} onError={vi.fn()} onClose={vi.fn()}/>) }
async function row(name: string) { return screen.findByTitle(name === 'dest' ? name : `Open ${name}`) }

it('copies the selected files as files, reveals one in the OS, and never copies path text instead', async () => {
  const onOpen = vi.fn()
  render(<AgentProjectExplorer session={session} onOpen={onOpen} onError={vi.fn()} onClose={vi.fn()}/>)
  fireEvent.click(await row('a.ts'))
  fireEvent.click(await row('b.ts'), { ctrlKey: true })
  expect(onOpen).toHaveBeenCalledTimes(1)
  expect(document.querySelectorAll('[data-selected="true"]')).toHaveLength(2)
  fireEvent.contextMenu(await row('a.ts'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Copy' }))
  await waitFor(() => expect(copyFiles).toHaveBeenCalledWith({ projectPath: '/work', paths: ['a.ts', 'b.ts'], operation: 'copy' }))
  fireEvent.contextMenu(await row('b.ts'))
  fireEvent.click(screen.getByRole('menuitem', { name: 'Show in system file manager' }))
  await waitFor(() => expect(revealFile).toHaveBeenCalledWith({ projectPath: '/work', paths: ['b.ts'] }))
})

it('cuts only on paste and keeps the remaining files pending after a partial failure', async () => {
  const rename = vi.spyOn(api, 'renameWorkspacePath').mockResolvedValueOnce({} as never).mockRejectedValueOnce(new Error('Destination unavailable')).mockResolvedValue({} as never)
  mount()
  fireEvent.click(await row('a.ts')); fireEvent.click(await row('b.ts'), { ctrlKey: true })
  fireEvent.keyDown(await row('b.ts'), { key: 'x', ctrlKey: true })
  await waitFor(() => expect(copyFiles).toHaveBeenCalled())
  expect(rename).not.toHaveBeenCalled()
  fireEvent.contextMenu(await row('dest')); fireEvent.click(screen.getByRole('menuitem', { name: 'Paste here' }))
  await waitFor(() => expect(rename).toHaveBeenCalledTimes(2))
  expect(rename).toHaveBeenNthCalledWith(1, 'files', 'a.ts', 'dest/a.ts')
  fireEvent.contextMenu(await row('dest')); fireEvent.click(screen.getByRole('menuitem', { name: 'Paste here' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Move' }))
  await waitFor(() => expect(rename).toHaveBeenCalledTimes(3))
  expect(rename).toHaveBeenLastCalledWith('files', 'b.ts', 'dest/b.ts')
})

it('renames the keyboard-focused file and retains the dialog and entered name on failure', async () => {
  const rename = vi.spyOn(api, 'renameWorkspacePath').mockRejectedValueOnce(new Error('File already exists')).mockResolvedValue({} as never)
  mount()
  const a = await row('a.ts'), b = await row('b.ts')
  fireEvent.click(a); b.focus(); fireEvent.focus(b)
  fireEvent.keyDown(b, { key: 'F2' })
  const input = await screen.findByRole('textbox', { name: 'Name' })
  expect(input).toHaveProperty('value', 'b.ts')
  fireEvent.change(input, { target: { value: 'renamed.ts' } })
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'File already exists')
  expect(input).toHaveProperty('value', 'renamed.ts')
  fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(rename).toHaveBeenLastCalledWith('files', 'b.ts', 'renamed.ts')
})

it('confirms a folder rename without waiting for the Git status refresh', async () => {
  const rename = vi.spyOn(api, 'renameWorkspacePath').mockResolvedValue({ status: 'renamed', path: 'renamed' })
  mount()
  const folder = await row('dest')
  await waitFor(() => expect(api.gitOverview).toHaveBeenCalled())
  let finishGitRefresh!: () => void
  const gitRefresh = new Promise<Awaited<ReturnType<typeof api.gitOverview>>>(resolve => {
    finishGitRefresh = () => resolve({ available: false } as never)
  })
  vi.mocked(api.gitOverview).mockReturnValue(gitRefresh)
  vi.mocked(api.listFiles).mockResolvedValue({ files: files.map(file => file.path === 'dest' ? { ...file, path: 'renamed', name: 'renamed' } : file) })

  try {
    fireEvent.contextMenu(folder)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Name' }), { target: { value: 'renamed' } })
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(rename).toHaveBeenCalledExactlyOnceWith('files', 'dest', 'renamed')
    expect(await screen.findByTitle('renamed')).toBeTruthy()
  } finally {
    finishGitRefresh()
  }
})
