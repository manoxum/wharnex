import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/transport/http/api'
import type { GitOverview, GitWorkingFile, Session } from '../../../types'
import { AgentProjectExplorer } from './AgentProjectExplorer'

const session = { id: 'ses_project', project_path: '/work/harness' } as Session


function overview(files: GitWorkingFile[] = []): GitOverview {
  return {
    project_path: '/work/harness', available: true, commit_mode: 'manual', detached: false, has_identity: true,
    repository: '', repositories: [],
    current_branch: 'main', branches: [], remotes: [], tags: [], commits: [], pending: [],
    working: { clean: files.length === 0, stageable_count: files.length, files },
  }
}

describe('AgentProjectExplorer', () => {
  afterEach(() => vi.restoreAllMocks())

  it('keeps the Explorer toolbar actions and can collapse the expanded tree', async () => {
    vi.spyOn(api, 'listFiles').mockResolvedValue({ files: [
      { path: 'src', name: 'src', kind: 'directory', size: 0 },
      { path: 'src/lib', name: 'lib', kind: 'directory', size: 0 },
      { path: 'src/lib/index.ts', name: 'index.ts', kind: 'file', size: 12 },
    ] })
    vi.spyOn(api, 'gitOverview').mockResolvedValue(overview())

    const { container } = render(<AgentProjectExplorer session={session} onOpen={vi.fn()} onError={vi.fn()} onClose={vi.fn()} />)

    expect(await screen.findByText('harness')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Novo ficheiro' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Nova pasta' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Atualizar ficheiros' })).toBeTruthy()
    expect(screen.queryByPlaceholderText('Pesquisar no projeto')).toBeNull()
    expect(container.querySelector('.directory-glyph-source')).toBeTruthy()

    fireEvent.click(screen.getByTitle('src'))
    expect(container.querySelector('.agent-explorer-selection')).toBeNull()
    fireEvent.click(await screen.findByTitle('src/lib'))
    expect(await screen.findByRole('button', { name: 'Abrir src/lib/index.ts' })).toBeTruthy()

    const collapse = screen.getByRole('button', { name: 'Recolher todas as pastas' })
    await waitFor(() => expect(collapse.hasAttribute('disabled')).toBe(false))
    fireEvent.click(collapse)
    expect(screen.queryByRole('button', { name: 'Abrir src/lib/index.ts' })).toBeNull()
    expect(collapse.hasAttribute('disabled')).toBe(true)
  })

  it('surfaces added, modified and deleted Git paths with line deltas', async () => {
    vi.spyOn(api, 'listFiles').mockResolvedValue({ files: [
      { path: 'src', name: 'src', kind: 'directory', size: 0 },
      { path: 'src/app.ts', name: 'app.ts', kind: 'file', size: 12 },
      { path: 'src/new.ts', name: 'new.ts', kind: 'file', size: 8 },
    ] })
    vi.spyOn(api, 'gitOverview').mockResolvedValue(overview([
      { path: 'src/app.ts', kind: 'change', status: 'modified', additions: 4, deletions: 2 },
      { path: 'src/new.ts', kind: 'change', status: 'added', additions: 3, deletions: 0 },
      { path: 'src/removed.ts', kind: 'change', status: 'deleted', additions: 0, deletions: 7 },
    ]))

    const { container } = render(<AgentProjectExplorer session={session} onOpen={vi.fn()} onError={vi.fn()} onClose={vi.fn()} />)

    expect((await screen.findByLabelText('Resumo das alterações Git')).textContent).toContain('3 alterados')
    expect(screen.getByText('Fora da árvore')).toBeTruthy()
    expect(screen.getByText('src/removed.ts')).toBeTruthy()
    fireEvent.click(await screen.findByTitle('src'))

    const modified = screen.getByRole('button', { name: 'Abrir src/app.ts' })
    const added = screen.getByRole('button', { name: 'Abrir src/new.ts' })
    expect(modified.textContent).toContain('M')
    expect(modified.textContent).toContain('+4')
    expect(modified.textContent).toContain('−2')
    expect(added.textContent).toContain('A')
    expect(container.querySelector('.agent-tree-row.git-added')).toBeTruthy()
    expect(container.querySelector('.agent-tree-row.git-virtual')).toBeTruthy()
  })
  it('copies full folder paths and duplicates saved files through the name dialog', async () => {
    let copied = false
    const list = [{path:'src',name:'src',kind:'directory',size:0},{path:'src/app.ts',name:'app.ts',kind:'file',size:12}]
    vi.spyOn(api,'listFiles').mockImplementation(async () => ({files:copied ? [...list,{path:'src/app copy.ts',name:'app copy.ts',kind:'file',size:12}] : list}) as never)
    vi.spyOn(api,'gitOverview').mockResolvedValue(overview())
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText}})
    const fetchCopy = vi.spyOn(globalThis,'fetch').mockImplementation(async () => {copied=true;return new Response(JSON.stringify({path:'src/app copy.ts'}),{status:201})})
    render(<AgentProjectExplorer session={session} onOpen={vi.fn()} onError={vi.fn()} onClose={vi.fn()}/>)
    const folder = await screen.findByTitle('src')
    fireEvent.contextMenu(folder)
    fireEvent.click(screen.getByRole('menuitem',{name:'Copiar caminho completo'}))
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('/work/harness/src'))
    fireEvent.click(folder)
    fireEvent.contextMenu(await screen.findByRole('button',{name:'Abrir src/app.ts'}))
    fireEvent.click(screen.getByRole('menuitem',{name:'Duplicar'}))
    expect((screen.getByRole('textbox',{name:'Nome'}) as HTMLInputElement).value).toBe('app copy.ts')
    fireEvent.click(screen.getByRole('button',{name:'Duplicar'}))
    await waitFor(() => expect(fetchCopy).toHaveBeenCalledWith(expect.stringContaining('/files/copy'),expect.objectContaining({method:'POST',body:JSON.stringify({from:'src/app.ts',to:'src/app copy.ts'})})))
    expect(await screen.findByRole('button',{name:'Abrir src/app copy.ts'})).toBeTruthy()
  })
  it('filters exact submodule files, and requests their diffs in the owning repository', async () => {
    vi.spyOn(api,'listFiles').mockResolvedValue({files:[{path:'vendor',name:'vendor',kind:'directory',size:0},{path:'vendor/ui',name:'ui',kind:'directory',size:0},{path:'vendor/ui/button.ts',name:'button.ts',kind:'file',size:20}]})
    vi.spyOn(api,'gitOverview').mockImplementation(async (_id,repo) => repo ? {...overview([{path:'button.ts',kind:'change',status:'modified',additions:2}]),repository:'vendor/ui'} : {...overview(),repositories:[{path:'vendor/ui',label:'UI',depth:1,root:false,initialized:true,available:true,detached:false}]})
    vi.spyOn(api,'gitFileDiff').mockResolvedValue({path:'button.ts',diff:''} as never)
    render(<AgentProjectExplorer session={session} onOpen={vi.fn()} onError={vi.fn()} onClose={vi.fn()}/>)
    await waitFor(() => expect(screen.getByLabelText('Resumo das alterações Git').textContent).toContain('1 alterados'))
    fireEvent.click(screen.getByRole('button',{name:'Show changed files'}))
    const file = await screen.findByRole('button',{name:'Abrir vendor/ui/button.ts'})
    expect(file.textContent).toContain('+2')
    fireEvent.contextMenu(file)
    fireEvent.click(screen.getByRole('menuitem',{name:'Ver alterações Git'}))
    await waitFor(() => expect(api.gitFileDiff).toHaveBeenCalledWith('ses_project','button.ts','vendor/ui'))
  })

})

it('moves Explorer selection to the located file without reopening it or stealing later selections', async () => {
  const files = [
    { path: 'existing.ts', name: 'existing.ts', kind: 'file' as const, size: 1 },
    { path: 'src/nested/target.ts', name: 'target.ts', kind: 'file' as const, size: 1 },
  ]
  const list = vi.spyOn(api, 'listFiles').mockImplementation(async () => ({ files: [...files] }))
  vi.spyOn(api, 'gitOverview').mockResolvedValue(overview())
  const onOpen = vi.fn()
  const props = { session, onOpen, onError: vi.fn(), onClose: vi.fn() }
  const view = render(<AgentProjectExplorer {...props}/>)
  const existing = await screen.findByRole('button', { name: 'Abrir existing.ts' })
  fireEvent.click(existing)
  expect(existing.dataset.selected).toBe('true')
  onOpen.mockClear()

  view.rerender(<AgentProjectExplorer {...props} revealPath="src/nested/target.ts" revealNonce={1}/>)
  const target = await screen.findByRole('button', { name: 'Abrir src/nested/target.ts' })
  expect(target.dataset.selected).toBe('true')
  expect(existing.dataset.selected).toBe('false')
  await waitFor(() => expect(document.activeElement).toBe(target))
  expect(onOpen).not.toHaveBeenCalled()

  fireEvent.click(existing)
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar ficheiros' }))
  await waitFor(() => expect(list).toHaveBeenCalledTimes(2))
  expect(existing.dataset.selected).toBe('true')
  expect(target.dataset.selected).toBe('false')
})
