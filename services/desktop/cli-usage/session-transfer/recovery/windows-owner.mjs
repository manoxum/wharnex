import { execFile } from 'node:child_process'
import path from 'node:path'

/** Windows has no /proc handle proof. Preserve every live native writer. */
export async function requireNoWindowsWriter({ env = process.env, run = execFile } = {}) {
  const tool = path.win32.join(env.SystemRoot || 'C:\\Windows','System32','tasklist.exe')
  const output = await new Promise((resolve,reject) => run(tool,['/FI','IMAGENAME eq codex.exe','/FO','CSV','/NH'],{
    windowsHide:true,timeout:5000,maxBuffer:128*1024,
  },(error,stdout) => error ? reject(new Error('Could not verify native CLI ownership on Windows. Reconnect the saved terminal or restart the native services.')) : resolve(String(stdout))))
  if (/^"codex\.exe",/im.test(output)) throw new Error('A Codex process is still active on Windows. Reconnect its saved terminal before resuming this conversation; its process and history were preserved.')
}
