import { useState } from 'react'
import { forgetProject } from '../../../../lib/project/catalog'
import { desktopBridge } from '../../../../lib/desktop/bridge/desktop'
import { confirmDialog, noticeDialog } from '../../../../lib/desktop/bridge/appDialog'
import { loadProjectLogo, savePendingProjectPrompt, saveProjectLogo } from '../../../../lib/chat/history/workspaceMemory'

export function useRecentProjectActions(recent: string[], onStart: (path: string) => Promise<void>) {
  const [, revise] = useState(0)
  async function open(projectPath: string) {
    try { await onStart(projectPath) }
    catch (reason) { await noticeDialog({ title: 'Could not open project', message: message(reason), tone: 'danger' }) }
  }

  async function forget(projectPath: string) {
    try { await forgetProject(projectPath) }
    catch (reason) { await noticeDialog({ title: 'Could not remove project from recents', message: message(reason), tone: 'danger' }) }
  }
  async function trash(projectPath: string) {
    if (!await confirmDialog({ title: `Delete ${projectName(projectPath)}?`, message: 'Move this project to the system trash and remove it from recent projects.', tone: 'danger', confirmLabel: 'Move to trash' })) return
    const bridge = desktopBridge()
    if (!bridge?.projects.trash) return
    try { await bridge.projects.trash(projectPath); await forget(projectPath); saveProjectLogo(projectPath, '') }
    catch (reason) { await noticeDialog({ title: 'Could not delete project', message: message(reason), tone: 'danger' }) }
  }
  async function logo(projectPath: string) {
    try {
      const picked = await desktopBridge()?.projects.pickImage?.({ title: `Logo for ${projectName(projectPath)}` })
      if (picked && !picked.cancelled && picked.dataURL) { saveProjectLogo(projectPath, picked.dataURL); revise(value => value + 1) }
    } catch (reason) { await noticeDialog({ title: 'Could not change logo', message: message(reason), tone: 'danger' }) }
  }
  async function askLogo(projectPath: string) {
    savePendingProjectPrompt(projectPath, `Crie uma proposta visual de logotipo para o projeto “${projectName(projectPath)}”. Gere pelo menos 16 opções realmente distintas, organizadas numa grelha 4x4, com estética moderna, limpa e profissional, silhuetas reconhecíveis em tamanho pequeno e sem aparência genérica de “IA”. Varie símbolo, geometria e composição, mantendo cada opção simples. Apresente a grelha para comparação e identifique cada conceito para eu poder escolher um deles como logotipo do projeto.`)
    await open(projectPath)
  }
  return { projects: recent.map(path => ({ path, name: projectName(path), shortPath: path, logo: loadProjectLogo(path) })), open, forget, trash, logo, askLogo }
}
function projectName(path: string) { return path.split(/[\\/]/).filter(Boolean).at(-1) || path }
function message(reason: unknown) { return reason instanceof Error ? reason.message : 'Unexpected error' }
