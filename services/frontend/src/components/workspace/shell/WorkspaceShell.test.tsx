import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../../lib/transport/http/api'
import { loadBoundProjects, saveBoundActiveProject, saveBoundProjects } from '../../../lib/project/context/projectBindings'
import { setLocalePreference } from '../../../lib/workspace/localization'
import { WorkspaceShell } from './WorkspaceShell'
describe('WorkspaceShell frame integration', () => {
  beforeEach(() => { localStorage.clear(); setLocalePreference('pt'); delete window.wharnessDesktop })
  afterEach(() => { vi.restoreAllMocks(); delete window.wharnessDesktop })
it('answers a loaded project readiness handshake with its current activation state', async () => {
    vi.spyOn(api, 'config').mockResolvedValue({ planner: 'manual', sandbox: 'docker', model: 'test', api_configured: false, chatgpt_web_embed: true })
    saveBoundProjects(['/tmp/active-project'])
    saveBoundActiveProject('/tmp/active-project')
    window.wharnessDesktop = {
      projects: { acquire: vi.fn().mockResolvedValue({ ok: true, path: '/tmp/active-project' }) },
    } as unknown as WharnessDesktopBridge
    expect(loadBoundProjects()).toEqual(['/tmp/active-project'])

    render(<WorkspaceShell />)
    const frame = await screen.findByTitle('Wharnex · active-project') as HTMLIFrameElement
    const postMessage = vi.spyOn(frame.contentWindow!, 'postMessage')
    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin,
      source: frame.contentWindow,
      data: { type: 'wharness:project-ready', projectPath: '/tmp/active-project' },
    }))

    await waitFor(() => expect(postMessage).toHaveBeenCalledWith(
      { type: 'wharness:project-active', active: true, projects: ['/tmp/active-project'] },
      window.location.origin,
    ))
  })


it('boots the active project before the others even while configuration is pending', async () => {
    vi.spyOn(api, 'config').mockReturnValue(new Promise(() => {}))
    const active = '/tmp/active-project'
    const background = '/tmp/background-project'
    saveBoundProjects([background, active])
    saveBoundActiveProject(active)
    window.wharnessDesktop = {
      projects: { acquire: vi.fn(async path => ({ ok: true, path })) },
    } as unknown as WharnessDesktopBridge

    render(<WorkspaceShell/>)
    const first = await screen.findByTitle('Wharnex · active-project') as HTMLIFrameElement
    expect(screen.queryByTitle('Wharnex · background-project')).toBeNull()
    act(() => window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin, source: first.contentWindow,
      data: { type: 'wharness:project-ready', projectPath: active },
    })))

    await screen.findByTitle('Wharnex · background-project')
    expect(screen.getByTitle('Wharnex · active-project')).toBe(first)
  })

it('asks the active embedded project to close its header overlay when another shell control opens', async () => {
    vi.spyOn(api, 'config').mockResolvedValue({ planner: 'manual', sandbox: 'docker', model: 'test', api_configured: false, chatgpt_web_embed: true })
    saveBoundProjects(['/tmp/active-project'])
    saveBoundActiveProject('/tmp/active-project')
    window.wharnessDesktop = { projects: { acquire: vi.fn().mockResolvedValue({ ok: true, path: '/tmp/active-project' }) } } as unknown as WharnessDesktopBridge

    render(<WorkspaceShell />)
    const frame = await screen.findByTitle('Wharnex · active-project') as HTMLIFrameElement
    const postMessage = vi.spyOn(frame.contentWindow!, 'postMessage')
    fireEvent.click(screen.getByRole('button', { name: 'Aparência rápida' }))

    await waitFor(() => expect(postMessage).toHaveBeenCalledWith(
      { type: 'wharness:close-header-overlays' },
      window.location.origin,
    ))
  })


it('binds the active embedded session to the shell Git badge', async () => {
    vi.spyOn(api, 'config').mockResolvedValue({ planner: 'manual', sandbox: 'docker', model: 'test', api_configured: false, chatgpt_web_embed: true })
    const gitOverview = vi.spyOn(api, 'gitOverview').mockResolvedValue({
      project_path: '/tmp/active-project', project_version: 'v3.1.0.0', available: true, commit_mode: 'auto', current_branch: 'main', detached: false,
      repository: '', repositories: [],
      has_identity: true, branches: [{ name: 'main', current: true, commit_sha: 'abc123', has_upstream: false, ahead: 0, behind: 0, gone: false }], remotes: [], tags: [], commits: [], pending: [],
      working: { clean: true, stageable_count: 0, files: [] },
    })
    saveBoundProjects(['/tmp/active-project'])
    saveBoundActiveProject('/tmp/active-project')
    window.wharnessDesktop = {
      projects: { acquire: vi.fn().mockResolvedValue({ ok: true, path: '/tmp/active-project' }) },
    } as unknown as WharnessDesktopBridge

    render(<WorkspaceShell />)
    const frame = await screen.findByTitle('Wharnex · active-project') as HTMLIFrameElement
    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin,
      source: frame.contentWindow,
      data: { type: 'wharness:project-session', projectPath: '/tmp/active-project', sessionId: 'ses_shell' },
    }))

    await waitFor(() => expect(gitOverview).toHaveBeenCalledWith('ses_shell', ''))
    expect(await screen.findByLabelText('Git: main, projeto v3.1.0.0')).toBeTruthy()
  })


it('accepts runtime identity only from the matching embedded project frame', async () => {
    vi.spyOn(api, 'config').mockResolvedValue({ planner: 'manual', sandbox: 'docker', model: 'test', api_configured: false, chatgpt_web_embed: true })
    saveBoundProjects(['/tmp/active-project'])
    saveBoundActiveProject('/tmp/active-project')
    window.wharnessDesktop = {
      projects: { acquire: vi.fn().mockResolvedValue({ ok: true, path: '/tmp/active-project' }) },
    } as unknown as WharnessDesktopBridge

    render(<WorkspaceShell />)
    const frame = await screen.findByTitle('Wharnex · active-project') as HTMLIFrameElement
    window.dispatchEvent(new MessageEvent('message', {
      origin: window.location.origin,
      source: frame.contentWindow,
      data: { type: 'wharness:project-runtime', projectPath: '/tmp/active-project', selfEvolution: true, instanceId: '' },
    }))

    const badge = await screen.findByRole('img', { name: 'Auto-evolução ativa' })
    expect(badge.closest('[data-window-titlebar]')).toBeTruthy()
  })


})
