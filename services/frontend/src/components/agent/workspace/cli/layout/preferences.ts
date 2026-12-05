import { desktopWindowScope } from '../../../../../lib/project/context/projectBindings'
import { boundedPanelHeight } from './geometry'
const storageKey = (project: string) => `wharnex.cli-composer.width.v1:${desktopWindowScope()}:${project}`
const panelsKey = (project: string) => `wharnex.cli-composer.panels.v1:${desktopWindowScope()}:${project}`
export type ComposerPanels = { project: string; chatOpen: boolean; terminalOpen: boolean; opened: boolean; height: number; width: number; sessionId?: string }
export function loadComposerWidth(project: string) {
  try { const value = Number(localStorage.getItem(storageKey(project))); return value >= 20 && value <= 80 ? value : 50 }
  catch { return 50 }
}
export function saveComposerWidth(project: string, value: number) {
  try { localStorage.setItem(storageKey(project), String(value)) } catch { /* Keep layout usable without storage. */ }
}
const sessionKey = (project: string, sessionId?: string) => sessionId ? `${panelsKey(project)}:session:${sessionId}` : panelsKey(project)
export function loadComposerPanels(project: string, sessionId?: string): ComposerPanels {
  let saved: Partial<ComposerPanels> = {}
  try { saved = JSON.parse(localStorage.getItem(sessionKey(project, sessionId)) || localStorage.getItem(panelsKey(project)) || '{}') || {} } catch { /* Use the safe initial disclosure. */ }
  return { project, sessionId, chatOpen: saved.chatOpen !== false, terminalOpen: saved.terminalOpen === true, opened: saved.terminalOpen === true,
    height: boundedPanelHeight(Number.isFinite(saved.height) ? saved.height! : 208), width: loadComposerWidth(project) }
}
export function saveComposerPanels(value: ComposerPanels) {
  try { localStorage.setItem(sessionKey(value.project, value.sessionId), JSON.stringify({ chatOpen: value.chatOpen, terminalOpen: value.terminalOpen, height: value.height })) } catch { /* Disclosure remains usable. */ }
  saveComposerWidth(value.project, value.width)
}

/** Only a newly created CLI chat resets disclosure; saved chats keep their own layout. */
export function initializeCliComposerPanels(project: string, sessionId: string) {
  saveComposerPanels({ ...loadComposerPanels(project, sessionId), chatOpen: true, terminalOpen: true, opened: true })
}
