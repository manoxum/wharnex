import { readFile, mkdir, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { writePrivateFile } from './private-file.mjs'
import { randomUUID } from 'node:crypto'

const keys = {
  dockerEnabled: 'WHARNEX_DOCKER_ENABLED', dockerHost: 'WHARNEX_DOCKER_HOST',
  dockerContext: 'WHARNEX_DOCKER_CONTEXT', terminalShell: 'WHARNEX_TERMINAL_SHELL',
  toolsDirectory: 'WHARNEX_TOOLS_DIR', runnerImage: 'HARNESS_RUNNER_IMAGE',
}
export function decodeConfiguration(text) {
  const entries = new Map(text.split(/\r?\n/).filter(line => line && !line.startsWith('#')).map(line => {
    const i = line.indexOf('=')
    return i > 0 ? [line.slice(0,i).trim(),line.slice(i+1).trim()] : ['', '']
  }))
  return {
    dockerEnabled: entries.get(keys.dockerEnabled) !== 'false',
    dockerHost: entries.get(keys.dockerHost) || '', dockerContext: entries.get(keys.dockerContext) || '',
    terminalShell: entries.get(keys.terminalShell) || '', toolsDirectory: entries.get(keys.toolsDirectory) || '',
    runnerImage: entries.get(keys.runnerImage) || 'kernl-runner:local',
  }
}
export function validateConfiguration(value, platform = process.platform) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !Object.hasOwn(keys,key))) throw new Error('Invalid native configuration.')
  if (typeof value.dockerEnabled !== 'boolean') throw new Error('Choose whether Docker is enabled.')
  for (const key of Object.keys(keys).filter(key => key !== 'dockerEnabled')) {
    if (typeof value[key] !== 'string' || value[key].length > 4096 || /[\p{Cc}]/u.test(value[key])) throw new Error('Invalid configuration value.')
  }
  if (value.dockerHost && !/^(unix:\/\/\/[^\s]+|npipe:\/\/[^\s]+|tcp:\/\/(127\.0\.0\.1|localhost|\[::1\]):\d{1,5})$/.test(value.dockerHost)) throw new Error('Use a local Docker socket, named pipe or loopback endpoint.')
  if (value.dockerContext && !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(value.dockerContext)) throw new Error('Invalid Docker context.')
  if (value.dockerHost && value.dockerContext) throw new Error('Choose a Docker context or an endpoint.')
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._/:@-]{0,199}$/.test(value.runnerImage)) throw new Error('Invalid runner image.')
  const paths = platform === 'win32' ? path.win32 : path.posix
  for (const key of ['terminalShell','toolsDirectory']) {
    if (value[key] && !paths.isAbsolute(value[key])) throw new Error('Choose an absolute path.')
  }
  if (platform === 'win32' && value.terminalShell && paths.basename(value.terminalShell).toLowerCase() !== 'bash.exe') throw new Error('Choose Git for Windows bash.exe.')
  return { ...value }
}
export async function loadConfiguration(data) {
  try { return decodeConfiguration(await readFile(path.join(data,'setup.env'),'utf8')) }
  catch (error) { if (error.code === 'ENOENT') return decodeConfiguration(''); throw error }
}
let pending = Promise.resolve()
export function saveConfiguration(data, input) {
  const value = validateConfiguration(input)
  const write = async () => {
    const filename = path.join(data,'setup.env')
    let content = ''
    try { content = await readFile(filename,'utf8') } catch (error) { if (error.code !== 'ENOENT') throw error }
    const owned = new Set(Object.values(keys))
    const lines = content.split(/\r?\n/).filter(line => !owned.has(line.split('=',1)[0].trim()))
    for (const [field,key] of Object.entries(keys)) lines.push(key+'='+String(value[field]))
    await mkdir(data,{recursive:true,mode:0o700})
    const temporary = filename+'.'+randomUUID()+'.tmp'
    try {
      await writePrivateFile(temporary,lines.join('\n')+'\n')
      await rename(temporary,filename)
    } finally { await rm(temporary,{force:true}) }
    return value
  }
  const result = pending.then(write)
  pending = result.catch(() => {})
  return result
}
