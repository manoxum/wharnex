type Windows = Pick<WharnessDesktopBridge['windows'], 'projects' | 'focusProject' | 'open' | 'close'>
/** The chooser never owns a project: transfer to a workspace before closing it. */
export async function openProjectFromHome(projectPath: string, windows: Windows, decide?: (path: string) => Promise<boolean | undefined>) {
  const snapshot = await windows.projects()
  const owner = snapshot.items.find(item => item.projectPath === projectPath)
  const replaceCurrent = !owner && decide ? await decide(projectPath) : false
  if (replaceCurrent === undefined) return false
  const result = owner ? await windows.focusProject(projectPath) : await windows.open(replaceCurrent ? { projectPath, replaceCurrent } : { projectPath })
  if (!result.ok) throw new Error('Não foi possível abrir a janela do projeto.')
  await windows.close()
  return true
}
