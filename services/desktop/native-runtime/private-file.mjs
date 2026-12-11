import { open } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import os from 'node:os'
import path from 'node:path'

/** Restrict the empty temporary file before copying configuration that may contain secrets. */
export async function writePrivateFile(file, content, { platform = process.platform, env = process.env, username = os.userInfo().username, run = promisify(execFile) } = {}) {
  const handle = await open(file,'wx',0o600)
  try {
    if (platform === 'win32') {
      const tool = path.win32.join(env.SystemRoot || 'C:\\Windows','System32','icacls.exe')
      try { await run(tool,[file,'/inheritance:r','/grant:r',`${username}:F`],{windowsHide:true,timeout:5000,maxBuffer:8192}) }
      catch { throw new Error('Could not restrict native configuration access to the current Windows user.') }
    }
    await handle.writeFile(content,'utf8')
  } finally { await handle.close() }
}
