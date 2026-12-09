import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { registerNativeRuntimeIPC } from './index.mjs'

test('native runtime IPC rejects untrusted senders before reads or process execution',async()=>{
 const handlers=new Map()
 registerNativeRuntimeIPC({ipcMain:{handle:(key,fn)=>handlers.set(key,fn)},trustedSender:()=>{throw new Error('untrusted')},env:{WHARNEX_DESK_DATA:'/unread'},probe:()=>{throw new Error('must not probe')}})
 for(const handler of handlers.values()) await assert.rejects(handler({}),/untrusted/)
})
test('browser and Compose Desktop cannot restart or write native configuration',async()=>{
 const handlers=new Map()
 registerNativeRuntimeIPC({ipcMain:{handle:(key,fn)=>handlers.set(key,fn)},trustedSender:()=>{},env:{}})
 assert.deepEqual(await handlers.get('wharnex:native-runtime:status')({}),{supported:false})
 await assert.rejects(handlers.get('wharnex:native-runtime:save')({},{}),/requires Wharnex Desk/)
 await assert.rejects(handlers.get('wharnex:native-runtime:restart')({}),/unavailable/)
})
test('parallel project windows share one read-only probe and one explicit native restart',async t=>{
 const data=await mkdtemp(path.join(os.tmpdir(),'wharnex-native-ipc-'))
 t.after(()=>rm(data,{recursive:true,force:true}))
 const handlers=new Map(),calls=[]
 let finish,probes=0
 registerNativeRuntimeIPC({ipcMain:{handle:(key,fn)=>handlers.set(key,fn)},trustedSender:()=>{},env:{WHARNEX_DESK_DATA:data,WHARNEX_DESK_LAUNCHER:'/trusted/launcher'},probe:async()=>{probes++;return {supported:true}},run:(file,args,options,done)=>{calls.push({file,args,options});finish=done}})
 const status=handlers.get('wharnex:native-runtime:status')
 await Promise.all([status({}),status({})])
 assert.equal(probes,1)
 const restart=handlers.get('wharnex:native-runtime:restart')
 const first=restart({}),second=restart({})
 assert.equal(calls.length,1)
 assert.deepEqual(calls[0].args,['--restart'])
 assert.equal(calls[0].file,'/trusted/launcher')
 finish(null)
 assert.deepEqual(await first,{ok:true})
 assert.deepEqual(await second,{ok:true})
})
