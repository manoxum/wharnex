import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { decodeConfiguration, validateConfiguration, loadConfiguration, saveConfiguration } from './config.mjs'

test('native settings update only public runtime fields and preserve unrelated secrets', async t => {
 const data = await mkdtemp(path.join(os.tmpdir(),'wharnex-native-'))
 t.after(() => rm(data,{recursive:true,force:true}))
 await writeFile(path.join(data,'setup.env'),'OPENAI_API_KEY=test-secret\nWHARNEX_SETUP_COMPLETE=1\nWHARNEX_DOCKER_HOST=unix:///old\n')
 const config = {...await loadConfiguration(data),dockerHost:'',dockerContext:'desktop-linux',dockerEnabled:false}
 assert.equal(JSON.stringify(config).includes('test-secret'),false)
 await saveConfiguration(data,config)
 assert.deepEqual(await loadConfiguration(data),config)
 const content = await readFile(path.join(data,'setup.env'),'utf8')
 assert.ok(content.includes('OPENAI_API_KEY=test-secret\n'))
 assert.ok(content.includes('WHARNEX_SETUP_COMPLETE=1\n'))
 assert.equal((content.match(/WHARNEX_DOCKER_HOST=/g)||[]).length,1)
})
test('runtime configuration rejects injection, wrong Windows shell and ambiguous Docker selection', () => {
 const config=decodeConfiguration('')
 for (const patch of [{toolsDirectory:'relative'},{dockerHost:'tcp://example.org:2375'},{dockerHost:'unix:///tmp/docker.sock',dockerContext:'default'},{dockerContext:'default\nOPENAI_API_KEY=x'},{terminalShell:'C:\\Windows\\System32\\cmd.exe'},{extra:'secret'}]) {
  assert.throws(() => validateConfiguration({...config,...patch},'win32'))
 }
 assert.doesNotThrow(() => validateConfiguration({...config,terminalShell:'C:\\Program Files\\Git\\bin\\bash.exe',dockerHost:'npipe:////./pipe/docker_engine'},'win32'))
})
