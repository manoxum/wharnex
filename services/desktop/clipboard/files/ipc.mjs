import { pathToFileURL } from 'node:url'
import { workspaceFilePaths } from './paths.mjs'
import { fileClipboardPayload } from './payload.mjs'

export function registerWorkspaceFileIPC({ ipcMain, trustedSender, clipboard, ClipboardItem, shell, platform = process.platform }) {
  ipcMain.handle('wharnex:workspace:copy-files', async (event, request) => {
    const owner = trustedSender(event)
    if (!['copy', 'cut'].includes(request?.operation)) throw new Error('Invalid clipboard operation')
    const paths = await workspaceFilePaths(owner, request)
    const urls = paths.map(file => pathToFileURL(file).href)
    const payload = fileClipboardPayload(urls, request.operation, platform)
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
