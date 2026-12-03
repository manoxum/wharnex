import assert from 'node:assert/strict'
import test from 'node:test'
import { registerCliUsageIPC } from '../ipc.mjs'

test('a fresh Desktop registers both named account-profile handlers behind the trusted sender guard', () => {
  const handlers = new Map()
  registerCliUsageIPC({ ipcMain: { handle: (name, callback) => handlers.set(name, callback) }, trustedSender: () => { throw new Error('untrusted sender') } })
  for (const channel of ['wharnex:cli-accounts:profiles', 'wharnex:cli-accounts:save-label', 'wharnex:cli-accounts:set-default']) {
    const callback = handlers.get(channel)
    assert.equal(typeof callback, 'function')
    assert.throws(() => callback({}, { engine: 'codex' }), /untrusted sender/)
  }
})
