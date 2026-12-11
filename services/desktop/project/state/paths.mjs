import path from 'node:path'

/** Rebase only existing overrides that name the legacy runtime of this project. */
export function rebaseRuntimePath(project, state, value) {
  if (!value) return value
  const legacy = path.join(project, '.harness')
  const absolute = path.resolve(value)
  if (absolute === legacy || absolute.startsWith(legacy + path.sep)) return path.join(state, path.relative(legacy, absolute))
  return value
}
