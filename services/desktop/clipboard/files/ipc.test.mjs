import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, symlink, rm, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { registerWorkspaceFileIPC } from './index.mjs'
import { createOwnedBrowserShell } from '../../browser/index.mjs'

test('copies native file references, marks cuts without deleting, and reveals owned items', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wharnex-clipboard-'))
  try {
    await mkdir(path.join(root, 'folder'))
    await writeFile(path.join(root, 'folder', 'a file.txt'), 'untouched')
    await symlink(tmpdir(), path.join(root, 'escape'))
    const handlers = new Map(), writes = [], revealed = []
    const shell = createOwnedBrowserShell({ nativeShell: { showItemInFolder: file => revealed.push(file) } })
    registerWorkspaceFileIPC({ ipcMain: { handle: (name, handler) => handlers.set(name, handler) }, trustedSender: () => ({ projects: new Set([root]) }), clipboard: { write: async items => writes.push(items) }, ClipboardItem: class { constructor(items) { this.items = items } }, shell, platform: 'linux' })
    const copy = handlers.get('wharnex:workspace:copy-files')
    const request = { projectPath: root, paths: ['folder/a file.txt'], operation: 'copy' }
    assert.deepEqual(await copy({}, request), { ok: true, count: 1 })
    assert.equal(writes[0][0].items['text/uri-list'], pathToFileURL(path.join(root, 'folder/a file.txt')).href + '\r\n')
    await copy({}, { ...request, operation: 'cut' })
    assert.match(writes[1][0].items['electron application/osclipboard;format="x-special/gnome-copied-files"'], /^cut\nfile:/)
    assert.equal(await readFile(path.join(root, 'folder/a file.txt'), 'utf8'), 'untouched')
    const reveal = handlers.get('wharnex:workspace:reveal-file')
    assert.deepEqual(await reveal({}, request), { ok: true })
    await assert.rejects(reveal({}, { ...request, paths: ['escape/a'] }), /Only regular files and folders/)
    await assert.rejects(reveal({}, { ...request, projectPath: tmpdir() }), /not owned/)
    assert.deepEqual(revealed, [path.join(root, 'folder/a file.txt')])
    assert.deepEqual(await copy({}, { ...request, paths: ['folder', 'folder/a file.txt'] }), { ok: true, count: 1 })
    for (const paths of [['../outside'], ['/etc/passwd'], ['escape/a'], ['folder/../folder/a file.txt']]) await assert.rejects(copy({}, { ...request, paths }))
    await assert.rejects(copy({}, { ...request, projectPath: tmpdir() }), /not owned/)
    await assert.rejects(copy({}, { ...request, operation: 'delete' }), /Invalid/)
  } finally { await rm(root, { recursive: true, force: true }) }
})
