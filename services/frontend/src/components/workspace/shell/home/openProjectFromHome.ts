type Windows = Pick<WharnessDesktopBridge['windows'], 'projects' | 'focusProject' | 'open' | 'close'>
/** The chooser never owns a project: transfer to a workspace before closing it. */
export async function openProjectFromHome(projectPath: string, windows: Windows) {
  const snapshot = await windows.projects()
  const owner = snapshot.items.find(item => item.projectPath === projectPath)
  const result = owner ? await windows.focusProject(projectPath) : await windows.open({ projectPath })
  if (!result.ok) throw new Error('Não foi possível abrir a janela do projeto.')
  await windows.close()
}
