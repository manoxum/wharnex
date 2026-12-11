import { mayProbeDocker } from './docker-state.mjs'
import { execFile } from 'node:child_process'
import { access, stat } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'

export async function findTool(name, { platform = process.platform, env = process.env, extra = '', statFile = stat, accessFile = access } = {}) {
  const windows = platform === 'win32'
  const paths = windows ? path.win32 : path.posix
  let directories = [extra, ...(env.PATH || env.Path || '').split(windows ? ';' : ':')]
  if (windows) {
    if (env.APPDATA) directories.push(paths.join(env.APPDATA, 'npm'))
    directories.push(paths.join(env.USERPROFILE || os.homedir(), '.local', 'bin'))
    if (name === 'bash') {
      // Windows also ships a bash.exe WSL shim; only Git Bash is compatible with this terminal contract.
      const git = await findTool('git',{platform,env,extra,statFile,accessFile})
      directories = [extra, git && paths.join(paths.dirname(git),'..','bin'),
        paths.join(env.ProgramFiles || 'C:\\Program Files','Git','bin'),
        env['ProgramFiles(x86)'] && paths.join(env['ProgramFiles(x86)'],'Git','bin'),
        env.LOCALAPPDATA && paths.join(env.LOCALAPPDATA,'Programs','Git','bin')]
    }
    if (name === 'docker') directories.push(paths.join(env.ProgramFiles || 'C:\\Program Files', 'Docker', 'Docker', 'resources', 'bin'))
  }
  const extensions = !windows ? [''] : ['bash','docker','git'].includes(name) ? ['.exe'] : ['.exe','.cmd','.bat']
  for (const directory of directories.filter(Boolean)) {
    for (const extension of extensions) {
      const file = paths.join(directory,name+extension)
      try { if ((await statFile(file)).isFile()) { await accessFile(file); return file } } catch { /* Try the next owned candidate. */ }
    }
  }
}
export function runTool(file,args,env) {
  return new Promise((resolve) => execFile(file,args,{env,windowsHide:true,timeout:5000,maxBuffer:128*1024},(error,stdout) => {
    resolve({ ok: !error, output: error ? '' : String(stdout).trim() })
  }))
}
export async function probeRuntime(configuration, { platform = process.platform, env = process.env, find = findTool, run = runTool } = {}) {
  const options = { platform,env,extra:configuration.toolsDirectory }
  const docker = await find('docker',options)
  const shell = configuration.terminalShell || (platform === 'win32' ? await find('bash',options) : env.SHELL || '/bin/bash')
  let shellAvailable = false
  if (shell) { try { shellAvailable = (await stat(shell)).isFile() } catch { /* Missing configured shell. */ } }
  const dockerEnv = { ...env }
  delete dockerEnv.DOCKER_CONTEXT
  delete dockerEnv.DOCKER_HOST
  if (configuration.dockerContext) dockerEnv.DOCKER_CONTEXT = configuration.dockerContext
  if (configuration.dockerHost) dockerEnv.DOCKER_HOST = configuration.dockerHost
  const enabled = docker && configuration.dockerEnabled && await mayProbeDocker(configuration,{platform,env,find,run})
  const result = enabled ? await run(docker,['version','--format','{{.Server.Version}}'],dockerEnv) : {ok:false}
  const inventory = docker ? await run(docker,['context','ls','--format','{{.Name}}'],dockerEnv) : {ok:false}
  const contexts = inventory.ok ? inventory.output.split(/\r?\n/).filter(name => /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(name)).slice(0,100) : []
  return {
    supported:true, platform, configuration, contexts,
    docker: { installed:Boolean(docker), available:Boolean(result.ok && result.output), version:result.ok ? result.output.slice(0,80) : '' },
    terminal: { available:shellAvailable, shell:shell || '', backend: platform === 'win32' ? 'ConPTY' : 'PTY' },
    codex: { installed:Boolean(await find('codex',options)) },
    claude: { installed:Boolean(await find('claude',options)) },
  }
}
