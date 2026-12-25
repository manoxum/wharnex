import { useCallback, useEffect, useState } from 'react'
import { loadRecentWorkspaces, removeRecent, saveRecentWorkspaces } from '../../chat/history/workspaceMemory'
import { request } from '../../transport/http/api'
import { openLiveEventStream, type LiveEventStream } from '../../transport/http/liveEventStream'
import { syncOpenedProjectHistory } from '../context/projectHistory'

// The backend owns the project list; local storage only paints it before the
// first snapshot arrives. Every window follows the same stream, so a project
// that enters or leaves shows up everywhere without reopening anything.
const EVENTS_URL = '/api/projects/history/events'
const IMPORTED_KEY = 'wharnex.workspace.recents-imported.v1'
const listeners = new Set<() => void>()
let stream: LiveEventStream | undefined

function announce() { for (const listener of [...listeners]) listener() }

function follow(event: { data: string }) {
  try {
    const { type, projects } = JSON.parse(event.data) as { type?: string; projects?: Array<{ project_path?: unknown }> }
    if (type !== 'projects.snapshot' || !Array.isArray(projects)) return
    saveRecentWorkspaces(projects.map((project) => project.project_path).filter((path): path is string => typeof path === 'string' && path !== ''))
    announce()
  } catch { /* the next snapshot carries the whole list again */ }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!stream) {
    importLocalProjects()
    stream = openLiveEventStream(EVENTS_URL)
    stream.onmessage = follow
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size) return
    stream?.close()
    stream = undefined
  }
}

// Lists kept only in this browser are handed to the backend once. Repeating it
// on every start would bring removed projects back.
function importLocalProjects() {
  try {
    if (localStorage.getItem(IMPORTED_KEY)) return
    localStorage.setItem(IMPORTED_KEY, '1')
  } catch { return }
  void syncOpenedProjectHistory(loadRecentWorkspaces())
}

/** The live list and a way to re-read it after a local change. An embedded project frame passes false: its shell already follows the list. */
export function useRecentProjects(live = true): [string[], () => void] {
  const [recent, setRecent] = useState<string[]>(loadRecentWorkspaces)
  const refresh = useCallback(() => setRecent(loadRecentWorkspaces()), [])
  useEffect(() => (live ? subscribe(refresh) : undefined), [live, refresh])
  return [recent, refresh]
}

/** Removes a project from the list in every window. The folder and its chats stay. */
export async function forgetProject(projectPath: string): Promise<void> {
  const previous = loadRecentWorkspaces()
  removeRecent(projectPath)
  announce()
  try {
    await request<void>(`/api/projects/history?project_path=${encodeURIComponent(projectPath)}`, { method: 'DELETE' })
  } catch (reason) {
    saveRecentWorkspaces(previous)
    announce()
    throw reason
  }
}
