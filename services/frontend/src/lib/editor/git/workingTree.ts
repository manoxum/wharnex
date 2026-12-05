import { api } from '../../transport/http/api'
import type { GitWorkingFile } from '../../../types'
export type EditorGitFile = GitWorkingFile & { repository?: string; repositoryPath?: string }
export type EditorGitSnapshot = { files: EditorGitFile[]; unavailable: string[] }
export function loadEditorGitState(session: string): Promise<EditorGitSnapshot> { return load(session) }
async function load(session: string): Promise<EditorGitSnapshot> {
  const root = await api.gitOverview(session)
  const files: EditorGitFile[] = root.available ? root.working.files.map(file => ({ ...file, repository: '', repositoryPath: file.path })) : []
  const repositories = (root.repositories || []).filter(repo => !repo.root && repo.path && repo.initialized && repo.available)
  const unavailable = (root.repositories || []).filter(repo => !repo.root && (!repo.initialized || !repo.available)).map(repo => repo.path)
  let index = 0
  await Promise.all(Array.from({ length: Math.min(4, repositories.length) }, async () => {
    while (index < repositories.length) {
      const repo = repositories[index++]
      try {
        const overview = await api.gitOverview(session, repo.path)
        if (!overview.available) { unavailable.push(repo.path); continue }
        for (const file of overview.working.files) files.push({ ...file, path: `${repo.path}/${file.path}`, repository: repo.path, repositoryPath: file.path })
      } catch { unavailable.push(repo.path) }
    }
  }))
  // Deeper repositories own a path when an embedded repository is also listed
  // as an untracked path by its parent. Preserve one exact owner per file.
  const unique = new Map<string, EditorGitFile>()
  for (const file of files.sort((a,b) => (a.repository?.length || 0) - (b.repository?.length || 0))) unique.set(file.path, file)
  return { files: [...unique.values()].sort((a,b) => a.path.localeCompare(b.path)), unavailable }
}
export async function loadEditorGitDiff(session: string, file: EditorGitFile) {
  const diff = file.repository ? await api.gitFileDiff(session, file.repositoryPath || file.path.slice(file.repository.length + 1), file.repository) : await api.gitFileDiff(session, file.path)
  return { ...diff, path: file.path }
}
