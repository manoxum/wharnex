import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../../lib/transport/http/api'
import { setLocalePreference } from '../../../../lib/workspace/localization/locale'
import type { Session } from '../../../../types'
import { PanelOptions } from '../../../workspace/shell/panels/PanelOptions'
import { AgentProjectExplorer } from '../AgentProjectExplorer'
import { ExplorerVisibilityOptions } from './ExplorerVisibilityOptions'

const session = { id: 'visibility', project_path: '/work/visibility' } as Session

describe('Explorer generated-file options', () => {
  afterEach(() => { vi.restoreAllMocks(); localStorage.clear() })

  it('refreshes from the panel menu and persists the toggle only for its project', async () => {
    setLocalePreference('en')
    const list = vi.spyOn(api, 'listFiles').mockImplementation(async (_id, visible) => ({ files: visible?.includes('dist') ? [
      { path: 'dist', name: 'dist', kind: 'directory', size: 0 },
      { path: 'dist/index.js', name: 'index.js', kind: 'file', size: 10 },
    ] : [] }))
    vi.spyOn(api, 'gitOverview').mockRejectedValue(new Error('unavailable'))
    const onError = vi.fn()
    const view = render(<>
      <PanelOptions label="Project explorer" scale={1} onScale={vi.fn()}><ExplorerVisibilityOptions project={session.project_path}/></PanelOptions>
      <AgentProjectExplorer session={session} onOpen={vi.fn()} onError={onError} onClose={vi.fn()}/>
    </>)
    await waitFor(() => expect(list).toHaveBeenCalledWith(session.id, []))
    fireEvent.click(screen.getByRole('button', { name: /Panel actions/ }))
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show hidden files' }))
    expect(await screen.findByTitle('dist')).toBeTruthy()
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(session.id, ['dist', 'build', 'coverage', '.next', '.vite']))
    view.unmount()
    const options = render(<ExplorerVisibilityOptions project={session.project_path}/>)
    expect(screen.getByRole('checkbox', { name: 'Show hidden files', hidden: true }).hasAttribute('checked')).toBe(true)
    options.rerender(<ExplorerVisibilityOptions project="/other/project"/>)
    expect((screen.getByRole('checkbox', { name: 'Show hidden files', hidden: true }) as HTMLInputElement).checked).toBe(false)
    expect(onError).not.toHaveBeenCalled()
  })

  it('ignores invalid stored settings and localizes the single toggle', () => {
    localStorage.setItem(`wharnex.explorer.visibility:${session.project_path}`, '["dist",".git","secrets"]')
    setLocalePreference('pt')
    render(<ExplorerVisibilityOptions project={session.project_path}/>)
    expect(screen.getByText('Mostrar ficheiros ocultos')).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: '.git', hidden: true })).toBeNull()
    expect(screen.getAllByRole('checkbox', { hidden: true })).toHaveLength(1)
  })
})
