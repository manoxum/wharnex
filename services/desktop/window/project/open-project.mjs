import { statSync } from 'node:fs'
import { canonicalProjectPath } from './project-window-registry.mjs'

export function projectWindowToReplace(current) {
  const source = current.projectHome ? current.projectOpener : current
  if (source?.projects.size && !source.transientSurface && !source.window.isDestroyed()) return source
}

export function createProjectWindowOpening({
  desktopWindows, createWindow, acquireProjectForWindow, releaseProjectForWindow, sendToWindowState,
  isProjectDirectory = (path) => statSync(path, { throwIfNoEntry: false })?.isDirectory(),
  schedule = (callback) => setTimeout(callback, 0),
}) {
  function show(state) {
    if (state.window.isMinimized()) state.window.restore()
    state.window.show()
    state.window.focus()
  }

  async function open(current, request) {
    const requestedProject = typeof request?.projectPath === 'string' && request.projectPath.trim() ? canonicalProjectPath(request.projectPath) : ''
    const source = projectWindowToReplace(current)

    if (!requestedProject) {
      // One chooser at a time: empty workspaces restored together share it.
      const openChooser = !source && [...desktopWindows.values()].find(state => state.projectHome && !state.window.isDestroyed())
      if (openChooser) {
        show(openChooser)
        return { ok: true, windowId: openChooser.id }
      }
      const chooser = createWindow(undefined, true, { projectOpener: source })
      show(chooser)
      return { ok: true, windowId: chooser.id }
    }

    const existing = [...desktopWindows.values()].find(state => !state.transientSurface && !state.window.isDestroyed() && state.projects.has(requestedProject))
    if (existing) {
      await existing.initialLoad
      sendToWindowState(existing, 'wharness:windows:activate-project', { projectPath: requestedProject })
      show(existing)
      return { ok: true, windowId: existing.id }
    }

    if (!isProjectDirectory(requestedProject)) throw new Error('A pasta do projeto não está disponível.')

    const replacing = request.replaceCurrent === true ? source : undefined
    const destination = createWindow(undefined, true, {
      placementFrom: replacing?.id,
      recovery: { projects: [requestedProject], activeProject: requestedProject, pending: false },
    })
    try {
      const lock = acquireProjectForWindow(destination, requestedProject)
      if (!lock.ok) throw new Error(lock.message || 'Não foi possível abrir a janela do projeto.')
      await destination.initialLoad
      if (destination.window.isDestroyed()) throw new Error('A janela do projeto foi fechada durante a abertura.')
      show(destination)
    } catch (error) {
      if (!destination.window.isDestroyed()) destination.window.destroy()
      throw error
    }

    if (replacing) {
      schedule(() => {
        if (!destination.window.isDestroyed() && !replacing.window.isDestroyed()) replacing.window.close()
      })
    }
    return { ok: true, windowId: destination.id }
  }

  async function release(current, projectPath) {
    const path = canonicalProjectPath(projectPath)
    const lastProject = !current.projectHome && !current.transientSurface && current.projects.size === 1 && current.projects.has(path)
    if (!lastProject) return releaseProjectForWindow(current, path)

    const chooser = createWindow(undefined, true, { hidden: true })
    let transferred = false
    try {
      await chooser.initialLoad
      if (chooser.window.isDestroyed()) throw new Error('A janela de projetos foi fechada durante a abertura.')
      if (current.window.isDestroyed()) return { ok: true, released: false, path }
      const result = releaseProjectForWindow(current, path)
      if (result.released && current.projects.size === 0) {
        show(chooser)
        transferred = true
        schedule(() => {
          if (!current.window.isDestroyed() && current.projects.size === 0) current.window.close()
        })
        return result
      }
      return result
    } finally {
      if (!transferred && !chooser.window.isDestroyed()) chooser.window.destroy()
    }
  }

  return { open, release }
}
