import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '../../lib/transport/http/api'
import type { WorkspaceChat } from '../../lib/chat'
import type { Session } from '../../types'
import * as hydration from './workspaceHydration'
import { resumableChat, resumeProjectSession } from './projectResume'

const chat = (id: string, sessionId: string) => ({ id, sessionId, title: id }) as WorkspaceChat
const remember = (active: WorkspaceChat[]) => vi.spyOn(hydration, 'hydrateWorkspaceMemory').mockResolvedValue({ active, saved: [], archived: [] })
const sessionAt = (id: string, project_path: string) => ({ id, project_path }) as Session

afterEach(() => vi.restoreAllMocks())

describe('project resume', () => {
  it('opens on the requested chat, otherwise the most recent', () => {
    const chats = [chat('a', 's1'), chat('b', 's2')]
    expect(resumableChat(chats)?.id).toBe('a')
    expect(resumableChat(chats, { kind: 'chat', chatId: 'b' })?.id).toBe('b')
    expect(resumableChat(chats, { kind: 'editor', chatId: 'b' })?.id).toBe('a')
    expect(resumableChat([])).toBeUndefined()
  })

  it('reuses the session of an existing chat without creating one', async () => {
    remember([chat('a', 's1')])
    const get = vi.spyOn(api, 'getSession').mockResolvedValue(sessionAt('s1', '/work/demo'))
    const create = vi.spyOn(api, 'createSession')
    const resumed = await resumeProjectSession('/work/demo')
    expect(resumed.session?.id).toBe('s1')
    expect(get).toHaveBeenCalledWith('s1')
    expect(create).not.toHaveBeenCalled()
  })

  it('leaves creation to the caller when nothing can be resumed', async () => {
    remember([])
    const get = vi.spyOn(api, 'getSession')
    expect((await resumeProjectSession('/work/demo')).session).toBeUndefined()
    expect(get).not.toHaveBeenCalled()

    remember([chat('a', 'gone')])
    get.mockRejectedValue(new Error('session not found'))
    expect((await resumeProjectSession('/work/demo')).session).toBeUndefined()

    get.mockResolvedValue(sessionAt('gone', '/work/other'))
    expect((await resumeProjectSession('/work/demo')).session).toBeUndefined()
  })
})
