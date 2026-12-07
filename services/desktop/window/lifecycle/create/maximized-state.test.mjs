import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { observeWindowMaximized } from './maximized-state.mjs'

test('publishes native maximize and restore only to the owning live window', () => {
  const window = new EventEmitter()
  const sent = []
  let maximized = false
  let destroyed = false
  window.isMaximized = () => maximized
  window.isDestroyed = () => destroyed
  window.webContents = { isDestroyed: () => false, send: (...args) => sent.push(args) }
  observeWindowMaximized(window)

  maximized = true
  window.emit('maximize')
  maximized = false
  window.emit('unmaximize')
  destroyed = true
  window.emit('maximize')

  assert.deepEqual(sent, [
    ['wharnex:windows:maximized', true],
    ['wharnex:windows:maximized', false],
  ])
})
