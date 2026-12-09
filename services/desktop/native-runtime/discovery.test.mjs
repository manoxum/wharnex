import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findTool } from './probe.mjs'

function filesystem(files) {
 return {statFile:async file=>{if(!files.includes(file)) throw new Error('missing');return {isFile:()=>true}},accessFile:async()=>{}}
}
test('Windows diagnostics discover Git Bash beside git.exe and refuse the WSL bash shim',async()=>{
 const options={platform:'win32',env:{Path:'C:\\Windows\\System32;D:\\Git\\cmd'},...filesystem(['C:\\Windows\\System32\\bash.exe','D:\\Git\\cmd\\git.exe','D:\\Git\\bin\\bash.exe'])}
 assert.equal(await findTool('bash',options),'D:\\Git\\bin\\bash.exe')
 assert.equal(await findTool('bash',{...options,...filesystem(['C:\\Windows\\System32\\bash.exe'])}),undefined)
 assert.equal(await findTool('bash',{...options,extra:'D:\\Tools',...filesystem(['D:\\Tools\\bash.cmd'])}),undefined)
})
test('Windows diagnostics find a per-user npm CLI or an explicitly selected tools directory',async()=>{
 const options={platform:'win32',env:{APPDATA:'C:\\Users\\Owner\\AppData\\Roaming'},...filesystem(['C:\\Users\\Owner\\AppData\\Roaming\\npm\\codex.cmd','D:\\Tools\\codex.exe'])}
 assert.equal(await findTool('codex',options),'C:\\Users\\Owner\\AppData\\Roaming\\npm\\codex.cmd')
 assert.equal(await findTool('codex',{...options,extra:'D:\\Tools'}),'D:\\Tools\\codex.exe')
})
