/** Keep the same project color across the header, switcher and composer. */
export function stableProjectHue(projectPath: string) {
  let hash = 2166136261
  for (let index = 0; index < projectPath.length; index += 1) {
    hash = Math.imul(hash ^ projectPath.charCodeAt(index), 16777619)
  }
  return (hash >>> 0) % 360
}
