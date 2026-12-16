import { isLegacyRegistryPath, isRegistryPath, legacyRegistryPath } from './registryPath'
import type { CliTaskRegistry } from './registry'
import type { CliBaseline } from './baseline'
/** Persist only bounded Git reference/path metadata, never native transcript or summary bodies. */
export function loadBaseline(key: string): CliBaseline | undefined {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) || 'null')
    if (!saved || typeof saved !== 'object' || !('at' in saved) || typeof saved.at !== 'number' || !Number.isFinite(saved.at) || !('repositories' in saved) || !Array.isArray(saved.repositories)) return
    const repositories: CliBaseline['repositories'] = []
    for (const item of saved.repositories.slice(0, 32) as unknown[]) {
      if (!item || typeof item !== 'object' || !('path' in item) || typeof item.path !== 'string' || item.path.length > 4096 || !('label' in item) || typeof item.label !== 'string' || !('dirty' in item) || !Array.isArray(item.dirty)) continue
      const head = 'head' in item && typeof item.head === 'string' && /^[a-f0-9]{40,64}$/i.test(item.head) ? item.head : undefined
      repositories.push({ path: item.path, label: item.label.slice(0, 200), head,
        dirty: item.dirty.slice(0, 1000).flatMap((path: unknown) => typeof path === 'string' ? [path.slice(0, 4096)] : []) })
    }
    return { at: saved.at, repositories, ...('error' in saved && typeof saved.error === 'string' ? { error: saved.error.slice(0, 500) } : {}) }
  } catch { return }
}
export function saveBaseline(key: string, baseline?: CliBaseline) {
  try { if (baseline) localStorage.setItem(key, JSON.stringify(baseline)); else localStorage.removeItem(key) } catch { /* Keep the live in-memory baseline. */ }
}

export function loadRegistry(key: string, chatId: string): CliTaskRegistry | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null')
    if (!saved || saved.chatId !== chatId) return
    const { projectPath, fileName, cycleId } = saved
    if (typeof cycleId !== 'string' || !/^[0-9a-f-]{36}$/i.test(cycleId) ||
        typeof fileName !== 'string' || !/^\d{8}-\d{6}\.\d{3}-wharnex-tasks\.json$/.test(fileName) ||
        typeof projectPath !== 'string' || projectPath.length > 4096) return
    const filePath = saved.filePath ?? legacyRegistryPath(projectPath, chatId, fileName)
    if (typeof filePath !== 'string' || !isRegistryPath(filePath, chatId, fileName, projectPath)) return
    // A restart can migrate legacy state. Wait for Desktop to resolve the current generation.
    const needsResolution = isLegacyRegistryPath(filePath, projectPath, chatId, fileName)
    return { chatId, cycleId, fileName, projectPath, filePath, ...(needsResolution ? { needsResolution } : {}) }
  } catch { return }
}
export function saveRegistry(key: string, registry?: CliTaskRegistry) {
  try { if (registry) localStorage.setItem(key, JSON.stringify({ chatId: registry.chatId, cycleId: registry.cycleId, fileName: registry.fileName, projectPath: registry.projectPath, filePath: registry.filePath })); else localStorage.removeItem(key) } catch { /* The live registry remains usable. */ }
}
