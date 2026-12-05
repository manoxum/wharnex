import { lstat } from 'node:fs/promises'
import path from 'node:path'

/** This capability accepts only relative paths in a project owned by the sender. */
export async function workspaceFilePaths(owner, request) {
  const root = request?.projectPath
  const paths = request?.paths
  if (typeof root !== 'string' || !path.isAbsolute(root) || !owner?.projects?.has(root)) throw new Error('Project is not owned by this window')
  if (!Array.isArray(paths) || !paths.length || paths.length > 500) throw new Error('Select between 1 and 500 items')
  if ((await lstat(root)).isSymbolicLink()) throw new Error('Symbolic project roots are not supported')
  const resolved = []
  for (const relative of [...new Set(paths)]) {
    if (typeof relative !== 'string' || relative.length > 4096 || !relative || relative.includes('\0') || relative.includes('\\') || path.isAbsolute(relative) || relative.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('Invalid workspace path')
    let current = root
    const parts = relative.split('/')
    for (let i = 0; i < parts.length; i++) {
      current = path.join(current, parts[i])
      const info = await lstat(current)
      if (info.isSymbolicLink() || (!info.isDirectory() && (i < parts.length - 1 || !info.isFile()))) throw new Error('Only regular files and folders are supported')
    }
    resolved.push(current)
  }
  return resolved.filter(candidate => !resolved.some(parent => candidate !== parent && candidate.startsWith(parent + path.sep)))
}
