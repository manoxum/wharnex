import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('the frontend image installs dependencies from the host build lockfile', () => {
  const dockerfile = readFileSync(new URL('../../services/frontend/Dockerfile', import.meta.url), 'utf8')
  const instructions = dockerfile.split('\n')
  const lockfile = instructions.findIndex(line => /^COPY\s.*\bpackage-lock\.json\b/.test(line))
  const install = instructions.findIndex(line => /^RUN\s.*\bnpm\s+(ci|install)\b/.test(line))

  assert.ok(lockfile >= 0 && install > lockfile, 'copy the lockfile before installing dependencies')
  assert.match(instructions[install], /\bnpm\s+ci\b/)
})
