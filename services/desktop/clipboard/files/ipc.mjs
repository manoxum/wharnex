import { pathToFileURL } from 'node:url'
import { workspaceFilePaths } from './paths.mjs'

export function registerWorkspaceFileIPC({ ipcMain, trustedSender, clipboard, ClipboardItem, shell, platform = process.platform }) {
  ipcMain.handle('wharnex:workspace:copy-files', async (event, request) => {
    const owner = trustedSender(event)
    if (!['copy', 'cut'].includes(request?.operation)) throw new Error('Invalid clipboard operation')
    const paths = await workspaceFilePaths(owner, request)
    const urls = paths.map(file => pathToFileURL(file).href)
    const payload = { 'text/uri-list': urls.join('\r\n') + '\r\n' }
    if (platform === 'linux') {
      payload['electron application/osclipboard;format="x-special/gnome-copied-files"'] = request.operation + '\n' + urls.join('\n')
      payload['electron application/osclipboard;format="application/x-kde-cutselection"'] = request.operation === 'cut' ? '1' : '0'
    }
    if (platform === 'win32') payload['electron application/osclipboard;format="Preferred DropEffect"'] = new Blob([Uint8Array.from([request.operation === 'cut' ? 2 : 1, 0, 0, 0])])
    await clipboard.write([new ClipboardItem(payload)])
    return { ok: true, count: paths.length }
  })
  ipcMain.handle('wharnex:workspace:reveal-file', async (event, request) => {
    const paths = await workspaceFilePaths(trustedSender(event), request)
    if (paths.length !== 1) throw new Error('Select one item to reveal')
    shell.showItemInFolder(paths[0])
    return { ok: true }
  })
}
