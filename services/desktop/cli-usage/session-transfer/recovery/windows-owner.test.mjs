import { test } from 'node:test'
import assert from 'node:assert/strict'
import { requireNoWindowsWriter } from './windows-owner.mjs'

test('Windows recovery preserves any live Codex writer and uses only tasklist metadata', async () => {
 const run=(file,args,options,done)=>{
  assert.equal(file,'C:\\Windows\\System32\\tasklist.exe')
  assert.deepEqual(args,['/FI','IMAGENAME eq codex.exe','/FO','CSV','/NH'])
  assert.equal(options.timeout,5000)
  done(null,'"codex.exe","123","Console","1","50 K"\r\n')
 }
 await assert.rejects(requireNoWindowsWriter({env:{SystemRoot:'C:\\Windows'},run}),/still active/)
})
test('Windows recovery allows exact saved session resume only after proving no writer remains', async () => {
 await requireNoWindowsWriter({run:(_f,_a,_o,done)=>done(null,'INFO: No tasks are running.')})
 await assert.rejects(requireNoWindowsWriter({run:(_f,_a,_o,done)=>done(new Error('failed'))}),/Could not verify/)
})
