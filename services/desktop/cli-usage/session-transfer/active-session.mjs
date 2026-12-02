import { open, readdir, readlink } from 'node:fs/promises'
import path from 'node:path'
import { historyRelative, UUID } from './paths.mjs'

/** Linux CLI-owned open rollout handles prove identity; never read process arguments/environment. */
export async function activeNativeSessionIds(engine, profile, project, procRoot = '/proc') {
  let processes
  try { processes = await readdir(procRoot) } catch { return [] }
  if (processes.length > 8192) return []
  const ids = new Set()
  for (const pid of processes.filter((name) => /^[0-9]+$/.test(name))) {
    const root = path.join(procRoot, pid)
    try {
      const handle = await open(path.join(root, 'comm'), 'r')
      let name
      try { const bytes = Buffer.alloc(32); const read = await handle.read(bytes, 0, bytes.length, 0); name = bytes.subarray(0, read.bytesRead).toString('utf8').trim() }
      finally { await handle.close() }
      if (name !== (engine === 'codex' ? 'codex' : 'claude') || (project && await readlink(path.join(root, 'cwd')) !== project)) continue
      const handles = await readdir(path.join(root, 'fd'))
      if (handles.length > 4096) return []
      for (const fd of handles.filter((value) => /^[0-9]+$/.test(value))) {
        const file = await readlink(path.join(root, 'fd', fd)).catch(() => '')
        const match = file.match(/([0-9a-f-]{36})\.jsonl(?:\.zst)?$/i)
        if (!match || !UUID.test(match[1])) continue
        try {
          if (engine === 'codex') historyRelative(profile, file)
          else if (!/^projects[/\\][^/\\]+[/\\][0-9a-f-]{36}\.jsonl$/i.test(path.relative(profile, file))) continue
          ids.add(match[1])
        } catch { /* Another CLI profile is not this account. */ }
        if (ids.size > 64) return []
      }
    } catch { /* Processes can exit or refuse metadata access during a poll. */ }
  }
  return [...ids]
}

export const activeCodexRollouts = (profile, project, procRoot) => activeNativeSessionIds('codex', profile, project, procRoot)
