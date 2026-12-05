import type * as Monaco from 'monaco-editor'

export function createModelAccess(runtime: () => typeof Monaco | undefined) {
  function uri(path: string, project = '') {
    const api = runtime()
    if (!api) throw new Error('Editor runtime is not loaded')
    const root = project.replace(/\\/g, '/').replace(/\/+$/, '')
    const relative = path.replace(/\\/g, '/').replace(/^\/+/, '')
    return api.Uri.from({ scheme: 'file', path: `/${root ? `${root}/${relative}` : relative}`.replace(/^\/+/, '/') })
  }
  function dispose(path: string, project = '') {
    const api = runtime()
    if (api) api.editor.getModel(uri(path, project))?.dispose()
  }
  return { uri, dispose }
}
