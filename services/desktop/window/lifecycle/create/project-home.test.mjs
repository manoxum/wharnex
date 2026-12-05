import test from 'node:test'
import assert from 'node:assert/strict'
import { projectHomeWindowOptions } from './project-home.mjs'
test('project chooser geometry stays fixed independently of workspace placement', () => {
  assert.deepEqual(projectHomeWindowOptions({}), { width:720, height:520, minWidth:720, minHeight:520, maxWidth:720, maxHeight:520, resizable:false, maximizable:false, fullscreenable:false })
})
test('project workspaces and detached surfaces keep their own resizable geometry', () => {
  for (const value of [{ recovery: { projects:['/work/app'] } }, {surface:{}}, {browserMonitor:true}]) assert.equal(projectHomeWindowOptions(value), undefined)
})
