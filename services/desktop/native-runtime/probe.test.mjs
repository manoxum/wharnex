import { test } from 'node:test'
import assert from 'node:assert/strict'
import { probeRuntime } from './probe.mjs'
import { decodeConfiguration } from './config.mjs'

test('Docker probe uses bounded read-only argv with the selected context and no inherited override', async () => {
 const calls=[]
 const config={...decodeConfiguration(''),dockerContext:'desktop-linux'}
 const status=await probeRuntime(config,{platform:'win32',env:{DOCKER_HOST:'tcp://wrong:2375',DOCKER_CONTEXT:'wrong'},find:async name => name==='docker'?'/docker':undefined,run:async(file,args,env)=>{
  calls.push({file,args,env})
  return {ok:true,output:args[0]==='version'?'27.1':'desktop-linux\ndefault\ninvalid value'}
 }})
 assert.equal(status.docker.available,true)
 assert.equal(status.terminal.backend,'ConPTY')
 assert.equal(status.terminal.available,false)
 assert.deepEqual(status.contexts,['desktop-linux','default'])
 assert.deepEqual(calls[0].args,['version','--format','{{.Server.Version}}'])
 assert.equal(calls[0].env.DOCKER_CONTEXT,'desktop-linux')
 assert.equal(calls[0].env.DOCKER_HOST,undefined)
})
test('disabled, missing or stopped Docker never appears available', async () => {
 for(const scenario of ['disabled','missing','stopped']) {
  const calls=[]
  const result=await probeRuntime({...decodeConfiguration(''),dockerEnabled:scenario!=='disabled'},{find:async name=>name==='docker'&&scenario!=='missing'?'/docker':undefined,run:async(_file,args)=>{calls.push(args[0]);return {ok:false,output:''}}})
  assert.equal(result.docker.available,false)
  if(scenario!=='stopped') assert.equal(calls.includes('version'),false)
 }
})
