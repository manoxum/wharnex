import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const helper = fileURLToPath(new URL('../../../scripts/desktop-relaunch.sh', import.meta.url))

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('Desktop self-evolution relaunch waits for the old coordinator before start.sh', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'wharnex-desktop-relaunch-'))
  const home = await mkdtemp(path.join(tmpdir(), 'wharnex-relaunch-home-'))
  const scripts = path.join(root, 'scripts')
  const marker = path.join(root, 'started.txt')
  await mkdir(path.join(scripts, 'project-state'), { recursive: true })
  for (const file of ['location.sh', 'environment.sh', 'readiness.sh']) await copyFile(new URL(`../../../scripts/project-state/${file}`, import.meta.url), path.join(scripts, 'project-state', file))
  const start = path.join(scripts, 'start.sh')
  await writeFile(start, '#!/bin/sh\nprintf "started\\n" > "$WHARNESS_ROOT/started.txt"\n', { mode: 0o700 })
  await chmod(start, 0o700)

  const blocker = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' })
  const relaunch = spawn(helper, [root, String(blocker.pid)], { stdio: 'ignore', env: { ...process.env, HOME: home } })
  const exited = once(relaunch, 'exit')
  try {
    await delay(180)
    assert.equal(existsSync(marker), false, 'start.sh must not run while the old coordinator is alive')
    blocker.kill('SIGTERM')
    const [code] = await exited
    assert.equal(code, 0)
    assert.equal((await readFile(marker, 'utf8')).trim(), 'started')
  } finally {
    try { blocker.kill('SIGKILL') } catch { /* already exited */ }
    try { relaunch.kill('SIGKILL') } catch { /* already exited */ }
    await rm(root, { recursive: true, force: true })
    await rm(home, { recursive: true, force: true })
  }
})
