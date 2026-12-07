import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { registerAttachmentClipboardIPC, clipboardFileName, MAX_ATTACHMENT_CLIPBOARD_BYTES } from './ipc.mjs'

async function setup() {
  const temp = await mkdtemp(path.join(tmpdir(), 'wharnex-attclip-'))
  const handlers = new Map(), writes = [], images = []
  registerAttachmentClipboardIPC({
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) }, trustedSender: () => ({}),
    clipboard: { write: async (items) => writes.push(items), writeImage: (image) => images.push(image) },
    ClipboardItem: class { constructor(items) { this.items = items } },
    nativeImage: { createFromBuffer: (buffer) => ({ buffer, isEmpty: () => buffer.length < 4 }) },
    app: { getPath: () => temp }, platform: 'linux',
  })
  return { temp, handlers, writes, images }
}

test('writes a decoded PNG or JPEG as a clipboard image and refuses anything else', async () => {
  const { temp, handlers, images } = await setup()
  try {
    const write = handlers.get('wharnex:clipboard:write-image')
    assert.deepEqual(await write({}, { mime: 'image/png', bytes: new Uint8Array([1, 2, 3, 4]) }), { ok: true })
    assert.equal(images.length, 1)
    await assert.rejects(write({}, { mime: 'image/webp', bytes: new Uint8Array([1, 2, 3, 4]) }), /PNG or JPEG/)
    await assert.rejects(write({}, { mime: 'image/png', bytes: new Uint8Array([1]) }), /decoded/)
    await assert.rejects(write({}, { mime: 'image/png', bytes: 'text' }), /bytes are required/)
    await assert.rejects(write({}, { mime: 'image/png', bytes: new Uint8Array(MAX_ATTACHMENT_CLIPBOARD_BYTES + 1) }), /32 MiB/)
  } finally { await rm(temp, { recursive: true, force: true }) }
})

test('places a private temporary copy on the clipboard as a file reference named safely', async () => {
  const { temp, handlers, writes } = await setup()
  try {
    const write = handlers.get('wharnex:clipboard:write-attachment-file')
    const result = await write({}, { name: '../../etc/pass:wd.png', bytes: new Uint8Array([9, 8, 7]) })
    assert.equal(result.name, 'pass_wd.png')
    const uri = writes[0][0].items['text/uri-list'].trim()
    const file = fileURLToPath(uri)
    assert.ok(file.startsWith(path.join(temp, 'wharnex-attachment-copies') + path.sep))
    assert.deepEqual([...await readFile(file)], [9, 8, 7])
    assert.match(writes[0][0].items['electron application/osclipboard;format="x-special/gnome-copied-files"'], /^copy\nfile:/)
    for (let index = 0; index < 10; index += 1) await write({}, { name: 'a.txt', bytes: new Uint8Array([1]) })
    assert.equal((await readdir(path.join(temp, 'wharnex-attachment-copies'))).length, 8)
    await assert.rejects(write({}, { name: 'x', bytes: new Uint8Array() }), /empty/)
  } finally { await rm(temp, { recursive: true, force: true }) }
})

test('clipboard file names are bare printable names', () => {
  assert.equal(clipboardFileName('C:\\dir\\a b.png'), 'a b.png')
  assert.equal(clipboardFileName('.hidden'), 'hidden')
  assert.equal(clipboardFileName(''), 'anexo')
})
