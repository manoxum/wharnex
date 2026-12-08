import test from 'node:test'
import assert from 'node:assert/strict'
import { projectHomeWindowOptions } from './project-home.mjs'
test('project chooser geometry stays fixed independently of workspace placement', () => {
  assert.deepEqual(projectHomeWindowOptions({}), { width:720, height:520, minWidth:720, minHeight:520, maxWidth:720, maxHeight:520, resizable:false, maximizable:false, fullscreenable:false })
})
test('project workspaces and detached surfaces keep their own resizable geometry', () => {
  for (const value of [{ recovery: { projects:['/work/app'] } }, {restoringWorkspace:true}, {surface:{}}, {browserMonitor:true}]) assert.equal(projectHomeWindowOptions(value), undefined)
})

test('releasing the chooser window unlocks size, maximize and placement', async () => {
  const { releaseProjectHomeWindow } = await import('./project-home.mjs')
  const calls = []
  const win = new Proxy({ isDestroyed: () => false }, { get: (t, k) => t[k] || ((...a) => { calls.push([k, ...a]) }) })
  assert.equal(releaseProjectHomeWindow(win, { minSize: { width: 1100, height: 720 }, placement: { width: 1540, height: 960, maximized: true } }), true)
  const names = calls.map((c) => c[0])
  assert.ok(names.indexOf('setResizable') < names.indexOf('setSize'))
  for (const n of ['setMaximizable', 'setMaximumSize', 'setMinimumSize', 'center', 'maximize']) assert.ok(names.includes(n), n)
})
