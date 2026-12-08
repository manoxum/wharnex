import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import net from 'node:net'
import { recoverTerminalOwner } from './owner.mjs'

const id = '01a23af4-d922-7272-b09a-da4119aa4483'
async function fixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'wharnex-owner-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const profile = path.join(root, 'profile'), project = path.join(root, 'project'), procRoot = path.join(root, 'proc')
  await mkdir(path.join(procRoot, '42/fd'), { recursive: true }); await mkdir(path.join(procRoot, '42/fdinfo')); await mkdir(project)
  await writeFile(path.join(procRoot, '42/comm'), 'codex\n')
  await writeFile(path.join(procRoot, '42/status'), 'Name:\tcodex\nPPid:\t41\n')
  await symlink(project, path.join(procRoot, '42/cwd'))
  await symlink(path.join(profile, 'sessions/2026/12/03', `rollout-${id}.jsonl`), path.join(procRoot, '42/fd/3'))
  const lock = path.join(profile, 'thread-writer-locks', `${id}.lock`)
  await mkdir(path.dirname(lock), { recursive: true }); await writeFile(lock, '')
  await symlink(lock, path.join(procRoot, '42/fd/4'))
  await writeFile(path.join(procRoot, '42/fdinfo/4'), 'lock:\t1: FLOCK ADVISORY WRITE 42 103:02:100 0 EOF\n')
  return { profile, project, procRoot, socketPath: path.join(root, 'terminal.sock') }
}
async function daemon(t, f, reply) {
  const server = net.createServer((socket) => socket.once('data', (data) => {
    const query = JSON.parse(data)
    assert.deepEqual(query, { type: 'locate_cli_owner', root: f.project, pid: 41 })
    socket.end(JSON.stringify(reply) + '\n')
  }))
  await new Promise((resolve) => server.listen(f.socketPath, resolve))
  t.after(() => new Promise((resolve) => server.close(resolve)))
}
test('recovers the exact live native owner from its durable daemon without launching or killing it', async (t) => {
  const f = await fixture(t); await daemon(t, f, { type: 'cli_owner', id: 'pty_original' })
  assert.equal(await recoverTerminalOwner(f.profile, f.project, id, f), 'pty_original')
})

test('ignores a long unrelated process name while locating the exact live owner', async (t) => {
  const f = await fixture(t)
  const unrelated = path.join(f.procRoot, '43')
  await mkdir(unrelated)
  await writeFile(path.join(unrelated, 'comm'), 'codex worker with a long unrelated process name\n')
  await symlink(f.project, path.join(unrelated, 'cwd'))
  await daemon(t, f, { type: 'cli_owner', id: 'pty_original' })
  assert.equal(await recoverTerminalOwner(f.profile, f.project, id, f), 'pty_original')
})
test('a live writer outside this daemon never becomes a second resume', async (t) => {
  const f = await fixture(t); await daemon(t, f, { type: 'cli_owner' })
  await assert.rejects(recoverTerminalOwner(f.profile, f.project, id, f), /fora do terminal/)
})
test('an unavailable or old daemon preserves the live owner', async (t) => {
  const f = await fixture(t)
  await assert.rejects(recoverTerminalOwner(f.profile, f.project, id, f), /terminal original/)
  await daemon(t, f, { type: 'error', message: 'unsupported' })
  await assert.rejects(recoverTerminalOwner(f.profile, f.project, id, f), /terminal original/)
})
test('an exited writer allows ordinary exact-session resume', async (t) => {
  const f = await fixture(t); await rm(path.join(f.procRoot, '42'), { recursive: true })
  assert.equal(await recoverTerminalOwner(f.profile, f.project, id, f), undefined)
})
test('another profile, project or session cannot be adopted', async (t) => {
  const f = await fixture(t)
  for (const [profile, project, session] of [[f.profile + '-other', f.project, id], [f.profile, f.project + '-other', id], [f.profile, f.project, '01a23af4-d922-7272-b09a-da4119aa4484']]) {
    assert.equal(await recoverTerminalOwner(profile, project, session, f), undefined)
  }
})

test('an unrelated held flock cannot prove native writer ownership', async (t) => {
  const f = await fixture(t)
  await writeFile(path.join(f.procRoot, '42/fdinfo/4'), 'pos:\t0\n')
  await assert.rejects(recoverTerminalOwner(f.profile, f.project, id, f), /terminal original/)
})

test('oversized lock evidence still blocks recovery of a matching native writer', async (t) => {
  const f = await fixture(t)
  await writeFile(path.join(f.procRoot, '42/fdinfo/4'), ' '.repeat(8193))
  await assert.rejects(recoverTerminalOwner(f.profile, f.project, id, f), /terminal original/)
})
