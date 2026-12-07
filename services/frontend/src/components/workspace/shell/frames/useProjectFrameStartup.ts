import { useCallback, useEffect, useState } from 'react'

export const BACKGROUND_PROJECT_START_MS = 250
export const ACTIVE_PROJECT_START_GRACE_MS = 1_200

export function useProjectFrameStartup(projects: string[], readyProjects: string[]) {
  const [activeProject, setActiveProject] = useState('')
  const [started, setStarted] = useState<ReadonlySet<string>>(() => new Set())

  const start = useCallback((project: string) => {
    if (project) setStarted(previous => previous.has(project) ? previous : new Set([...previous, project]))
  }, [])

  const activate = useCallback((project: string) => {
    start(project)
    setActiveProject(project)
  }, [start])

  const forget = useCallback((project: string) => {
    setStarted(previous => {
      if (!previous.has(project)) return previous
      const next = new Set(previous)
      next.delete(project)
      return next
    })
  }, [])

  const next = projects.find(project => !started.has(project))
  const activeReady = readyProjects.includes(activeProject)
  useEffect(() => {
    if (!activeProject || !next) return
    const timer = window.setTimeout(() => start(next), activeReady ? BACKGROUND_PROJECT_START_MS : ACTIVE_PROJECT_START_GRACE_MS)
    return () => window.clearTimeout(timer)
  }, [activeProject, activeReady, next, start])

  return { activeProject, activate, started, forget }
}
