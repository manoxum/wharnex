import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { writePrivateFile } from './private-file.mjs'

test('Windows settings copy no secret bytes until the replacement file ACL is restricted',async t=>{
 const directory=await mkdtemp(path.join(os.tmpdir(),'wharnex-private-'))
 t.after(()=>rm(directory,{recursive:true,force:true}))
 const file=path.join(directory,'setup.tmp')
 await writePrivateFile(file,'secret-fixture',{platform:'win32',env:{SystemRoot:'C:\\Windows'},username:'Owner',run:async(tool,args)=>{
  assert.equal(tool,'C:\\Windows\\System32\\icacls.exe')
  assert.deepEqual(args,[file,'/inheritance:r','/grant:r','Owner:F'])
  assert.equal(await readFile(file,'utf8'),'')
 }})
 assert.equal(await readFile(file,'utf8'),'secret-fixture')
})
test('ACL failure leaves the replacement empty and refuses to save credentials',async t=>{
 const directory=await mkdtemp(path.join(os.tmpdir(),'wharnex-private-'))
 t.after(()=>rm(directory,{recursive:true,force:true}))
 const file=path.join(directory,'setup.tmp')
 await assert.rejects(writePrivateFile(file,'secret-fixture',{platform:'win32',run:async()=>{throw new Error('denied')}}),/Could not restrict/)
 assert.equal(await readFile(file,'utf8'),'')
})
