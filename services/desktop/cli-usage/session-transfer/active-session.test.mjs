import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile, symlink, rm } from 'node:fs/promises'
import path from 'node:path'
import { activeCodexRollouts } from './active-session.mjs'
import { readSessionMetadata } from './metadata.mjs'
import { fixture, rollout, database, thread, ID, OTHER } from './fixtures.mjs'

test('an open native rollout identifies a running Codex root without guessing newest history', async (t) => {
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const procRoot = path.join(f.home, 'proc')
  const first = await rollout(f.source, f.project), second = await rollout(f.source, f.project, { id: OTHER })
  const db = database(f.source); thread(db, ID, first, f.project); thread(db, OTHER, second, f.project, 99)
  db.exec("ALTER TABLE threads ADD COLUMN source TEXT DEFAULT 'cli'; ALTER TABLE threads ADD COLUMN name TEXT")
  db.prepare('UPDATE threads SET name=? WHERE id=?').run('Active native thread', ID); db.close()
  const process = async (pid, file) => {
    const directory = path.join(procRoot, String(pid)); await mkdir(path.join(directory, 'fd'), { recursive: true })
    await writeFile(path.join(directory, 'comm'), 'codex\n'); await symlink(f.project, path.join(directory, 'cwd')); await symlink(file, path.join(directory, 'fd/3'))
  }
  await process(1, first)
  assert.deepEqual(await activeCodexRollouts(f.source, f.project, procRoot), [ID])
  const query = { engine: 'codex', accountId: 'default', projectPath: f.project, discoverActive: true }
  assert.deepEqual(await readSessionMetadata(query, { ...f, procRoot }), { session_id: ID, title: 'Active native thread' })
  await process(2, second)
  assert.equal(await readSessionMetadata(query, { ...f, procRoot }), undefined, 'two active roots are ambiguous, even if one is newer')
  await rm(path.join(procRoot, '1'), { recursive: true }); await rm(path.join(procRoot, '2'), { recursive: true })
  assert.equal(await readSessionMetadata(query, { ...f, procRoot }), undefined, 'no process proof cannot become a project-recency guess')
})

test('a process that vanishes or hides its handles mid-sweep skips only itself', async (t) => {
  const { activeNativeSessionIds } = await import('./active-session.mjs')
  const f = await fixture(); t.after(() => rm(f.home, { recursive: true, force: true }))
  const procRoot = path.join(f.home, 'proc'), profile = path.join(f.home, 'claude-profile')
  const transcript = path.join(profile, 'projects', '-work', `${ID}.jsonl`)
  await mkdir(path.dirname(transcript), { recursive: true }); await writeFile(transcript, '{}\n')
  await mkdir(path.join(procRoot, '7'), { recursive: true }) // exited: no comm left
  await mkdir(path.join(procRoot, '8'), { recursive: true }); await writeFile(path.join(procRoot, '8', 'comm'), 'claude\n') // fd unreadable
  await mkdir(path.join(procRoot, '9', 'fd'), { recursive: true }); await writeFile(path.join(procRoot, '9', 'comm'), 'claude\n')
  await symlink(transcript, path.join(procRoot, '9', 'fd', '4')); await symlink('/dev/null', path.join(procRoot, '9', 'fd', '1'))
  await mkdir(path.join(procRoot, '10', 'fd'), { recursive: true }); await writeFile(path.join(procRoot, '10', 'comm'), 'codex\n')
  await symlink(path.join(profile, 'projects', '-work', `${OTHER}.jsonl`), path.join(procRoot, '10', 'fd', '4'))
  assert.deepEqual(await activeNativeSessionIds('claude', profile, undefined, procRoot), [ID])
  assert.deepEqual(await activeNativeSessionIds('claude', profile, undefined, path.join(f.home, 'missing')), [])
})
