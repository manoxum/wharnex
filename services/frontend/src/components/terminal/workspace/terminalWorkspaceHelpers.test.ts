import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { inDirectory } from './terminalWorkspaceHelpers'

const roots: string[] = []
afterEach(() => roots.splice(0).forEach(root => rmSync(root, { recursive: true, force: true })))
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'wharnex-run-'))
  roots.push(root)
  const project = join(root, "project's folder $(literal)")
  const frontend = join(project, 'services/frontend')
  const other = join(project, 'other')
  mkdirSync(frontend, { recursive: true }); mkdirSync(other)
  return { project, frontend, other }
}

it('runs in the package directory from the root, that same directory or an unrelated current directory', () => {
  const { project, frontend, other } = fixture()
  const command = inDirectory(project, 'services/frontend', 'pwd -P')
  for (const cwd of [project, frontend, other]) {
    expect(execFileSync('bash', ['--noprofile', '--norc', '-c', command], { cwd, encoding: 'utf8' }).trim()).toBe(frontend)
  }
})

it('anchors root-level actions too, including after manually changing directory', () => {
  const { project, frontend } = fixture()
  expect(execFileSync('bash', ['--noprofile', '--norc', '-c', inDirectory(project, '.', 'pwd -P')], { cwd: frontend, encoding: 'utf8' }).trim()).toBe(project)
})

it('does not execute the requested command if its directory no longer exists', () => {
  const { project } = fixture()
  const result = spawnSync('bash', ['--noprofile', '--norc', '-c', inDirectory(project, 'removed', 'printf should-not-run')], { cwd: project, encoding: 'utf8' })
  expect(result.status).not.toBe(0)
  expect(result.stdout).toBe('')
})
