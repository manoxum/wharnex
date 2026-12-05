/** Reset presentation only; drafts, projects, accounts, themes and terminals are untouched. */
export function resetLegacyNavigation() {
  try {
    const remove: string[] = []
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (key?.startsWith('whx.workbench.layout.v1') || key?.startsWith('whx.workspace.drawer-width')) remove.push(key)
    }
    remove.forEach(key => localStorage.removeItem(key))
    localStorage.setItem('whx.navigation.collapsed', 'false')
    const raw = localStorage.getItem('kernl.ui.preferences.v1')
    if (raw) localStorage.setItem('kernl.ui.preferences.v1', JSON.stringify({ ...JSON.parse(raw), toolRailPlacement: 'sides' }))
    document.documentElement.dataset.toolRail = 'sides'
    window.dispatchEvent(new Event('wharnex:navigation-width'))
    window.dispatchEvent(new Event('wharness:ui-preferences'))
  } catch { /* storage restrictions must not prevent opening a workspace */ }
}
