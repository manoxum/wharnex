/** Last path segment of a project path, as the operator recognises the project. */
export function projectDisplayName(projectPath: string) {
  return projectPath.replace(/\\/g, '/').split('/').filter(Boolean).at(-1) || projectPath
}
