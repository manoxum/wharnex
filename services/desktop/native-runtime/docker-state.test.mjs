import { test } from 'node:test'
import assert from 'node:assert/strict'
import { probeRuntime } from './probe.mjs'
import { decodeConfiguration } from './config.mjs'

test('passive native availability does not socket-activate a stopped Linux Docker daemon',async()=>{
 const calls=[]
 const result=await probeRuntime(decodeConfiguration(''),{platform:'linux',env:{},find:async name=>['docker','systemctl'].includes(name)?'/tools/'+name:undefined,run:async(file,args)=>{
  calls.push([file,...args])
  if(file==='/tools/systemctl') return {ok:args.at(-1)==='docker.socket',output:''}
  return {ok:true,output:'default'}
 }})
 assert.equal(result.docker.available,false)
 assert.equal(calls.some(([,command])=>command==='version'),false)
 assert.equal(calls.some(([,command])=>command==='start'),false)
 assert.deepEqual(calls.slice(0,2),[['/tools/systemctl','is-active','--quiet','docker.service'],['/tools/systemctl','is-active','--quiet','docker.socket']])
})
