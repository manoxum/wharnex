import { saveProjectOpeningPreference, type ProjectOpeningChoice } from '../../../../lib/workspace/preferences/projectOpening'

type Windows = Pick<WharnessDesktopBridge['windows'], 'projects' | 'focusProject' | 'open' | 'close'>
/** The chooser never owns a project: transfer to a workspace before closing it. */
export async function openProjectFromHome(projectPath: string, windows: Windows, decide?: (path: string) => Promise<ProjectOpeningChoice | undefined>) {
  const snapshot = await windows.projects()
  const owner = snapshot.items.find(item => item.projectPath === projectPath)
  const choice = !owner && decide ? await decide(projectPath) : { replaceCurrent: false, remember: false }
  if (!choice) return false
  const result = owner ? await windows.focusProject(projectPath) : await windows.open(choice.replaceCurrent ? { projectPath, replaceCurrent: true } : { projectPath })
  if (!result.ok) throw new Error('Não foi possível abrir a janela do projeto.')
  if (choice.remember) saveProjectOpeningPreference(choice.replaceCurrent ? 'replace' : 'new-window')
  await windows.close()
  return true
}
